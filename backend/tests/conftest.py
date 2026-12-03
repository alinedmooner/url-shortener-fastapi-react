"""Shared pytest fixtures.

Fixtures that need Docker live in ``tests/integration/conftest.py`` so the
unit suite stays fast and dependency-free.
"""

from collections.abc import AsyncIterator

import pytest
from asgi_lifespan import LifespanManager
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.main import create_app


@pytest.fixture
def anyio_backend() -> str:
    """Run every ``@pytest.mark.anyio`` test on asyncio only.

    :returns: the anyio backend name.
    """
    return "asyncio"


@pytest.fixture
def app() -> FastAPI:
    """Build a fresh application instance per test.

    :returns: a new FastAPI application from the factory.
    """
    return create_app()


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    """Yield an HTTP client bound to the app, with lifespan events running.

    ``ASGITransport`` does not follow redirects, which lets tests assert on
    ``302`` responses and their ``Location`` header directly.

    :param app: the application under test.
    :returns: an async iterator yielding the client.
    """
    async with (
        LifespanManager(app) as manager,
        AsyncClient(transport=ASGITransport(app=manager.app), base_url="http://test") as c,
    ):
        yield c
