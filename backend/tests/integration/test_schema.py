"""Database-level guarantees: the schema enforces integrity on its own."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.models import Click, Link

pytestmark = [pytest.mark.integration, pytest.mark.anyio]


async def test_link_defaults_are_set_by_the_database(engine: AsyncEngine) -> None:
    """Flags and the creation timestamp come from server defaults."""
    async with AsyncSession(engine, expire_on_commit=False) as session:
        link = Link(code="abc123", target_url="https://example.com/")
        session.add(link)
        await session.commit()
        await session.refresh(link)

    assert link.id >= 1
    assert link.is_active is True
    assert link.is_custom is False
    assert link.expires_at is None
    assert datetime.now(UTC) - link.created_at < timedelta(minutes=1)


async def test_code_is_unique(engine: AsyncEngine) -> None:
    """Two links can never share a code, whatever the application does."""
    async with AsyncSession(engine) as session:
        session.add_all(
            [
                Link(code="dup123", target_url="https://a.example/"),
                Link(code="dup123", target_url="https://b.example/"),
            ]
        )
        with pytest.raises(IntegrityError, match="uq_links_code"):
            await session.commit()


async def test_target_url_length_is_capped(engine: AsyncEngine) -> None:
    """URLs longer than 2083 characters are rejected by a CHECK constraint."""
    async with AsyncSession(engine) as session:
        session.add(Link(code="long12", target_url="https://e.x/" + "a" * 2100))
        with pytest.raises(IntegrityError, match="ck_links_target_url_max_length"):
            await session.commit()


async def test_deleting_a_link_deletes_its_clicks(engine: AsyncEngine) -> None:
    """Clicks belong to their link: ``ON DELETE CASCADE`` removes them."""
    async with AsyncSession(engine, expire_on_commit=False) as session:
        link = Link(code="casc12", target_url="https://example.com/")
        session.add(link)
        await session.flush()
        session.add_all([Click(link_id=link.id), Click(link_id=link.id, referrer="https://r/")])
        await session.commit()

        await session.delete(link)
        await session.commit()

        assert await session.scalar(select(func.count()).select_from(Click)) == 0


async def test_click_requires_an_existing_link(engine: AsyncEngine) -> None:
    """A click cannot point at a link that does not exist."""
    async with AsyncSession(engine) as session:
        session.add(Click(link_id=999_999))
        with pytest.raises(IntegrityError, match="fk_clicks_link_id_links"):
            await session.commit()
