"""Fixtures backed by real PostgreSQL and Redis containers (Testcontainers).

The PostgreSQL container is started once per test session and migrated to the
latest Alembic revision, so integration tests exercise the exact schema that
production runs. Each test gets a clean database through ``TRUNCATE``.
"""

from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from asgi_lifespan import LifespanManager
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from sqlalchemy.pool import NullPool
from testcontainers.community.postgres import PostgresContainer

from app.core.config import Settings
from app.main import create_app

BACKEND_DIR = Path(__file__).resolve().parents[2]

pytestmark = pytest.mark.integration


@pytest.fixture(scope="session")
def postgres_url() -> Iterator[str]:
    """Start a disposable PostgreSQL 18 server for the whole session.

    :returns: an iterator yielding a ``postgresql+asyncpg://`` URL.
    """
    with PostgresContainer("postgres:18-alpine", driver="asyncpg") as pg:
        yield pg.get_connection_url()


@pytest.fixture(scope="session")
def alembic_config(postgres_url: str) -> Config:
    """Build an Alembic configuration pointing at the test database.

    :param postgres_url: URL of the session database.
    :returns: the Alembic configuration.
    """
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    config.set_main_option("sqlalchemy.url", postgres_url)
    return config


@pytest.fixture(scope="session")
def migrated_url(postgres_url: str, alembic_config: Config) -> str:
    """Upgrade the session database to the latest revision once.

    :param postgres_url: URL of the session database.
    :param alembic_config: configuration used to run the upgrade.
    :returns: the URL of the migrated database.
    """
    command.upgrade(alembic_config, "head")
    return postgres_url


@pytest.fixture
async def engine(migrated_url: str) -> AsyncIterator[AsyncEngine]:
    """Yield an engine on the migrated database and wipe all rows afterwards.

    ``NullPool`` avoids sharing asyncpg connections across event loops, since
    anyio creates a new loop for every test.

    :param migrated_url: URL of the migrated database.
    :returns: an async iterator yielding the engine.
    """
    eng = create_async_engine(migrated_url, poolclass=NullPool)
    try:
        yield eng
    finally:
        async with eng.begin() as conn:
            await conn.execute(text("TRUNCATE links, clicks RESTART IDENTITY CASCADE"))
        await eng.dispose()


@pytest.fixture
async def api(engine: AsyncEngine, migrated_url: str) -> AsyncIterator[AsyncClient]:
    """Yield an HTTP client for an app wired to the migrated test database.

    Depends on ``engine`` so every row the test creates is truncated afterwards.

    :param engine: cleanup fixture for the test database.
    :param migrated_url: URL of the migrated database.
    :returns: an async iterator yielding the client.
    """
    settings = Settings(
        _env_file=None,
        database_url=migrated_url,
        short_base_url="http://sho.rt",
        rate_limit_enabled=False,
    )
    app = create_app(settings)
    async with (
        LifespanManager(app) as manager,
        AsyncClient(transport=ASGITransport(app=manager.app), base_url="http://test") as client,
    ):
        yield client
