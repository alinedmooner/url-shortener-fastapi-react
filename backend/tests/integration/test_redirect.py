"""``GET /{code}``: following short links."""

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.models import Click, Link

pytestmark = [pytest.mark.integration, pytest.mark.anyio]


async def _create(api: AsyncClient, url: str = "https://example.com/landing") -> str:
    """Create a link through the API.

    :param api: client for the app under test.
    :param url: destination URL.
    :returns: the new code.
    """
    response = await api.post("/api/links", json={"target_url": url})
    code: str = response.json()["code"]
    return code


async def test_redirects_with_302_and_no_caching(api: AsyncClient) -> None:
    """Each visit reaches the server: temporary redirect, private no-cache."""
    code = await _create(api)

    response = await api.get(f"/{code}")

    assert response.status_code == 302
    assert response.headers["location"] == "https://example.com/landing"
    assert response.headers["cache-control"] == "private, max-age=0"


async def test_unknown_code_is_not_found(api: AsyncClient) -> None:
    """Codes that were never issued answer ``404``."""
    response = await api.get("/nope404")

    assert response.status_code == 404
    assert response.json() == {"detail": "That link does not exist."}


async def test_codes_are_case_sensitive(api: AsyncClient) -> None:
    """``aB3`` and ``ab3`` are different codes."""
    await api.post("/api/links", json={"target_url": "https://e.com/", "custom_code": "CaseTest"})

    assert (await api.get("/CaseTest")).status_code == 302
    assert (await api.get("/casetest")).status_code == 404


async def test_expired_link_is_gone(api: AsyncClient, engine: AsyncEngine) -> None:
    """Past their expiry, links answer ``410 Gone``."""
    code = await _create(api)
    async with AsyncSession(engine) as session:
        past = datetime.now(UTC) - timedelta(seconds=1)
        await session.execute(update(Link).where(Link.code == code).values(expires_at=past))
        await session.commit()

    response = await api.get(f"/{code}")

    assert response.status_code == 410
    assert response.json() == {"detail": "That link has expired or was disabled."}


async def test_disabled_link_is_gone(api: AsyncClient, engine: AsyncEngine) -> None:
    """Disabled links answer ``410`` and keep their history."""
    code = await _create(api)
    async with AsyncSession(engine) as session:
        await session.execute(update(Link).where(Link.code == code).values(is_active=False))
        await session.commit()

    assert (await api.get(f"/{code}")).status_code == 410


async def test_each_visit_records_a_pseudonymous_click(
    api: AsyncClient, engine: AsyncEngine
) -> None:
    """A click row stores referrer, user agent and a hashed IP, never the IP."""
    code = await _create(api)

    await api.get(f"/{code}", headers={"referer": "https://news.example/", "user-agent": "UA/1"})
    await api.get(f"/{code}")

    async with AsyncSession(engine) as session:
        clicks = (await session.scalars(select(Click).order_by(Click.id))).all()
    assert len(clicks) == 2
    assert clicks[0].referrer == "https://news.example/"
    assert clicks[0].user_agent == "UA/1"
    assert clicks[0].ip_hash is not None
    assert len(clicks[0].ip_hash) == 32


async def test_api_routes_are_not_shadowed(api: AsyncClient) -> None:
    """The catch-all redirect is registered last, after ``/api``."""
    assert (await api.get("/api/health")).status_code == 200
