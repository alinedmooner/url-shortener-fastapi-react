# 0003 · Redirect cache and rate limiting on Redis

**Status:** accepted

## Context

A shortener reads far more than it writes. Every redirect would otherwise hit PostgreSQL, and anonymous link creation is an abuse target. Both concerns need state shared by every API worker and replica.

## Decision

- **Cache-aside** for redirects behind a `LinkCache` port (`app/services/cache.py`). `RedisLinkCache` is the production adapter and `InMemoryLinkCache` serves unit tests. Keys are `link:{code}` and values are small JSON documents (`id`, `url`, `exp`).
- The cache TTL is `min(LINK_CACHE_TTL, seconds until expires_at)`, so an expired link is never served from the cache. Deleting a link invalidates its key.
- Cache hits still record clicks: the cached value carries the link id.
- **Rate limiting** is a small fixed-window limiter (`app/api/ratelimit.py`): `INCR` plus `EXPIRE NX` in one `MULTI`, keyed by action and client IP, answering `429` with `Retry-After`. It is a FastAPI dependency configured per application instance.
- slowapi, suggested by the reference guide, was **not** adopted: its decorator binds to a global limiter created at import time, which conflicts with the application factory (each test app has its own settings and storage). The replacement is about 40 lines and fully tested.

## Consequences

- Redis is a runtime dependency; integration tests run a real Redis 8 container.
- Changing a destination in the database directly (outside the API) is not visible until the cache entry expires. Any future "edit link" endpoint must invalidate the key.
- Fixed windows allow short bursts at window boundaries; a sliding window can replace the limiter without touching callers.
