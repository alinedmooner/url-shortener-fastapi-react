"""Fixed-window rate limiting on Redis, as a FastAPI dependency.

Each client IP gets a counter per limited action. The first request of a window
creates the key with a TTL equal to the window; requests past the limit get
``429 Too Many Requests`` with a ``Retry-After`` header. Redis keeps the count
shared across every API worker and replica.
"""

import re

from fastapi import HTTPException, Request, status
from redis.asyncio import Redis

_PERIODS = {"second": 1, "minute": 60, "hour": 3600, "day": 86400}
_ARTICLES = {1: "a second", 60: "a minute", 3600: "an hour", 86400: "a day"}
_SPEC = re.compile(r"(\d+)/(second|minute|hour|day)")


def parse_rate(spec: str) -> tuple[int, int]:
    """Parse a limit such as ``"20/minute"``.

    :param spec: ``<count>/<second|minute|hour|day>``.
    :returns: ``(max_requests, window_seconds)``.
    :raises ValueError: if the spec is malformed or the count is not positive.
    """
    match = _SPEC.fullmatch(spec)
    if match is None or int(match.group(1)) < 1:
        msg = f"Invalid rate limit {spec!r}; expected e.g. '20/minute'"
        raise ValueError(msg)
    return int(match.group(1)), _PERIODS[match.group(2)]


class RateLimiter:
    """Callable dependency that enforces one limit for one action."""

    def __init__(self, action: str, spec: str, *, enabled: bool = True) -> None:
        """Configure the limit.

        :param action: name used in the Redis key, e.g. ``"create"``.
        :param spec: limit such as ``"20/minute"``, validated immediately.
        :param enabled: ``False`` turns the limiter into a no-op.
        """
        self.action = action
        self.limit, self.window = parse_rate(spec)
        self.enabled = enabled

    async def __call__(self, request: Request) -> None:
        """Count the request and reject it if the client is over the limit.

        :param request: current request; the client IP is the limit key.
        :raises HTTPException: ``429`` with ``Retry-After`` when over the limit.
        """
        if not self.enabled:
            return
        redis: Redis = request.app.state.redis
        client = request.client.host if request.client else "unknown"
        key = f"ratelimit:{self.action}:{client}"

        async with redis.pipeline(transaction=True) as pipe:
            pipe.incr(key)
            pipe.expire(key, self.window, nx=True)
            pipe.ttl(key)
            count, _, ttl = await pipe.execute()

        if int(count) > self.limit:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many requests. Try again in {_ARTICLES[self.window]}.",
                headers={"Retry-After": str(max(1, int(ttl)))},
            )
