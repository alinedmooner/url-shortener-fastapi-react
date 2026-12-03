"""Tests for engine and session factory wiring."""

from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from app.core.config import Settings
from app.db.session import build_sessionmaker


def test_build_sessionmaker_uses_configured_url() -> None:
    """The engine targets ``DATABASE_URL`` and sessions keep objects after commit."""
    settings = Settings(
        _env_file=None, database_url="postgresql+asyncpg://u:p@db.internal:5432/shortener"
    )

    factory = build_sessionmaker(settings)

    assert isinstance(factory, async_sessionmaker)
    engine = factory.kw["bind"]
    assert isinstance(engine, AsyncEngine)
    assert engine.url.host == "db.internal"
    assert factory.kw["expire_on_commit"] is False
