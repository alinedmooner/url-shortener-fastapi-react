"""Redirect caching (cache-aside in Redis) and rate limiting."""

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from redis.asyncio import Redis
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.models import Link
from tests.integration.conftest import ApiFactory

pytestmark = [pytest.mark.integration, pytest.mark.anyio]


async def test_first_redirect_fills_the_cache(api: AsyncClient, redis: Redis) -> None:
    """A miss reads PostgreSQL and stores the target under ``link:{code}``."""
    code = (await api.post("/api/links", json={"target_url": "https://e.com/"})).json()["code"]
    assert await redis.exists(f"link:{code}") == 0

    await api.get(f"/{code}")

    assert await redis.exists(f"link:{code}") == 1
    assert 0 < await redis.ttl(f"link:{code}") <= 3600


async def test_cached_redirects_skip_the_database(api: AsyncClient, engine: AsyncEngine) -> None:
    """Once cached, a code resolves without reading the row again."""
    code = (await api.post("/api/links", json={"target_url": "https://old.example/"})).json()[
        "code"
    ]
    await api.get(f"/{code}")
    async with AsyncSession(engine) as session:
        await session.execute(
            update(Link).where(Link.code == code).values(target_url="https://new.example/")
        )
        await session.commit()

    response = await api.get(f"/{code}")

    assert response.headers["location"] == "https://old.example/"


async def test_cached_redirects_still_count_clicks(api: AsyncClient) -> None:
    """Cache hits record clicks like misses do."""
    await api.post("/api/links", json={"target_url": "https://e.com/", "custom_code": "hot-link"})
    for _ in range(3):
        await api.get("/hot-link")

    assert (await api.get("/api/links/hot-link")).json()["click_count"] == 3


async def test_cache_ttl_never_outlives_expiry(api: AsyncClient, redis: Redis) -> None:
    """A link expiring in a minute is cached for at most a minute."""
    expires = (datetime.now(UTC) + timedelta(seconds=60)).isoformat()
    code = (
        await api.post("/api/links", json={"target_url": "https://e.com/", "expires_at": expires})
    ).json()["code"]

    await api.get(f"/{code}")

    assert 0 < await redis.ttl(f"link:{code}") <= 60


async def test_delete_invalidates_the_cache(api: AsyncClient, redis: Redis) -> None:
    """A deleted link stops redirecting immediately, even if it was cached."""
    await api.post("/api/links", json={"target_url": "https://e.com/", "custom_code": "cached"})
    await api.get("/cached")

    await api.delete("/api/links/cached")

    assert await redis.exists("link:cached") == 0
    assert (await api.get("/cached")).status_code == 404


async def test_link_creation_is_rate_limited(api_factory: ApiFactory) -> None:
    """Past the limit, creation answers ``429`` with ``Retry-After``."""
    async with api_factory(rate_limit_enabled=True, rate_limit_create="2/minute") as api:
        payload = {"target_url": "https://e.com/"}
        assert (await api.post("/api/links", json=payload)).status_code == 201
        assert (await api.post("/api/links", json=payload)).status_code == 201

        response = await api.post("/api/links", json=payload)

    assert response.status_code == 429
    assert 0 < int(response.headers["retry-after"]) <= 60
    assert response.json() == {"detail": "Too many requests. Try again in a minute."}


async def test_redirects_are_not_rate_limited(api_factory: ApiFactory) -> None:
    """The creation limit does not apply to visitors following links."""
    async with api_factory(rate_limit_enabled=True, rate_limit_create="1/minute") as api:
        await api.post("/api/links", json={"target_url": "https://e.com/", "custom_code": "busy"})
        statuses = {(await api.get("/busy")).status_code for _ in range(5)}

    assert statuses == {302}
