"""Fixtures backed by real PostgreSQL and Redis containers (Testcontainers).

The PostgreSQL container is started once per test session and migrated to the
latest Alembic revision, so integration tests exercise the exact schema that
production runs. Each test gets a clean database through ``TRUNCATE``.
"""

from collections.abc import AsyncIterator, Callable, Iterator
from contextlib import AbstractAsyncContextManager, asynccontextmanager
from pathlib import Path
from typing import Any

import pytest
from alembic import command
from alembic.config import Config
from asgi_lifespan import LifespanManager
from httpx import ASGITransport, AsyncClient
from redis.asyncio import Redis
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from sqlalchemy.pool import NullPool
from testcontainers.community.postgres import PostgresContainer
from testcontainers.community.redis import RedisContainer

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
def redis_url() -> Iterator[str]:
    """Start a disposable Redis 8 server for the whole session.

    :returns: an iterator yielding a ``redis://`` URL.
    """
    with RedisContainer("redis:8-alpine") as container:
        host = container.get_container_host_ip()
        port = container.get_exposed_port(6379)
        yield f"redis://{host}:{port}/0"


@pytest.fixture
async def redis(redis_url: str) -> AsyncIterator[Redis]:
    """Yield a Redis client and empty the database after the test.

    :param redis_url: URL of the session Redis server.
    :returns: an async iterator yielding the client.
    """
    client = Redis.from_url(redis_url, decode_responses=True)
    try:
        yield client
    finally:
        await client.flushdb()
        await client.aclose()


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


ApiFactory = Callable[..., AbstractAsyncContextManager[AsyncClient]]


@pytest.fixture
def api_factory(engine: AsyncEngine, redis: Redis, migrated_url: str, redis_url: str) -> ApiFactory:
    """Return a factory of HTTP clients for apps with custom settings.

    Depends on ``engine`` and ``redis`` so rows and keys are wiped afterwards.

    :param engine: cleanup fixture for the test database.
    :param redis: cleanup fixture for the test Redis database.
    :param migrated_url: URL of the migrated database.
    :param redis_url: URL of the Redis server.
    :returns: ``factory(**overrides)``, an async context manager yielding a client.
    """

    @asynccontextmanager
    async def factory(**overrides: Any) -> AsyncIterator[AsyncClient]:
        """Build an app with test defaults plus ``overrides`` and yield a client.

        :param overrides: :class:`Settings` fields to change.
        :returns: an async iterator yielding the client.
        """
        values: dict[str, Any] = {
            "database_url": migrated_url,
            "redis_url": redis_url,
            "short_base_url": "http://sho.rt",
            "rate_limit_enabled": False,
        }
        values.update(overrides)
        app = create_app(Settings(_env_file=None, **values))
        async with (
            LifespanManager(app) as manager,
            AsyncClient(transport=ASGITransport(app=manager.app), base_url="http://test") as c,
        ):
            yield c

    return factory


@pytest.fixture
async def api(api_factory: ApiFactory) -> AsyncIterator[AsyncClient]:
    """Yield an HTTP client for an app with the default test settings.

    :param api_factory: client factory.
    :returns: an async iterator yielding the client.
    """
    async with api_factory() as client:
        yield client
