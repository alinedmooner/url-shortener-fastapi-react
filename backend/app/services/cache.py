"""Redirect cache (**Ports and Adapters**).

:class:`LinkCache` is the port the service depends on. :class:`RedisLinkCache`
is the production adapter; :class:`InMemoryLinkCache` serves unit tests and
single-process tooling. The service applies the **cache-aside** pattern: read
the cache, fall back to PostgreSQL on a miss, then populate the cache.
"""

import json
import time
from collections.abc import Callable
from datetime import datetime
from typing import Protocol

from redis.asyncio import Redis

from app.services.values import ResolvedLink

#: Key prefix of cached links in Redis.
KEY_PREFIX = "link:"


class LinkCache(Protocol):
    """Port: storage for resolved links keyed by code."""

    async def get(self, code: str) -> ResolvedLink | None:
        """Read a cached link.

        :param code: short code.
        :returns: the cached link, or ``None`` on a miss.
        """
        ...

    async def set(self, code: str, link: ResolvedLink, *, ttl: int) -> None:
        """Cache a link.

        :param code: short code.
        :param link: value to cache.
        :param ttl: lifetime in seconds, at least 1.
        """
        ...

    async def delete(self, code: str) -> None:
        """Invalidate a cached link.

        :param code: short code.
        """
        ...


def _dump(link: ResolvedLink) -> str:
    """Serialise a link to JSON.

    :param link: the link.
    :returns: compact JSON text.
    """
    expires = link.expires_at.isoformat() if link.expires_at else None
    return json.dumps({"id": link.link_id, "url": link.target_url, "exp": expires})


def _load(raw: str | bytes) -> ResolvedLink:
    """Deserialise a link produced by :func:`_dump`.

    :param raw: JSON text (``bytes`` if the client does not decode responses).
    :returns: the link.
    """
    data = json.loads(raw)
    expires = datetime.fromisoformat(data["exp"]) if data["exp"] else None
    return ResolvedLink(link_id=data["id"], target_url=data["url"], expires_at=expires)


class RedisLinkCache:
    """Adapter: :class:`LinkCache` on Redis, with native key expiry."""

    def __init__(self, redis: Redis) -> None:
        """Wrap a Redis client.

        :param redis: client created with ``decode_responses=True``.
        """
        self._redis = redis

    async def get(self, code: str) -> ResolvedLink | None:
        """Read a cached link.

        :param code: short code.
        :returns: the cached link, or ``None`` on a miss.
        """
        raw = await self._redis.get(KEY_PREFIX + code)
        return _load(raw) if raw is not None else None

    async def set(self, code: str, link: ResolvedLink, *, ttl: int) -> None:
        """Cache a link with ``SET … EX``.

        :param code: short code.
        :param link: value to cache.
        :param ttl: lifetime in seconds, at least 1.
        """
        await self._redis.set(KEY_PREFIX + code, _dump(link), ex=ttl)

    async def delete(self, code: str) -> None:
        """Invalidate a cached link.

        :param code: short code.
        """
        await self._redis.delete(KEY_PREFIX + code)


class InMemoryLinkCache:
    """Adapter: :class:`LinkCache` in a process-local dictionary."""

    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        """Create an empty cache.

        :param clock: monotonic time source in seconds, injectable for tests.
        """
        self._clock = clock
        self._entries: dict[str, tuple[float, ResolvedLink]] = {}

    async def get(self, code: str) -> ResolvedLink | None:
        """Read a cached link, evicting it if expired.

        :param code: short code.
        :returns: the cached link, or ``None`` on a miss.
        """
        entry = self._entries.get(code)
        if entry is None:
            return None
        deadline, link = entry
        if self._clock() >= deadline:
            del self._entries[code]
            return None
        return link

    async def set(self, code: str, link: ResolvedLink, *, ttl: int) -> None:
        """Cache a link until ``now + ttl``.

        :param code: short code.
        :param link: value to cache.
        :param ttl: lifetime in seconds, at least 1.
        """
        self._entries[code] = (self._clock() + ttl, link)

    async def delete(self, code: str) -> None:
        """Invalidate a cached link.

        :param code: short code.
        """
        self._entries.pop(code, None)
