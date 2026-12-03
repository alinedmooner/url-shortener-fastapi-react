"""Tests for resources managed by the application lifespan."""

import pytest
from asgi_lifespan import LifespanManager
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import async_sessionmaker


@pytest.mark.anyio
async def test_lifespan_exposes_a_session_factory(app: FastAPI) -> None:
    """Startup stores the session factory on ``app.state`` for dependencies."""
    async with LifespanManager(app):
        assert isinstance(app.state.sessionmaker, async_sessionmaker)
