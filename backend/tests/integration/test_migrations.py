"""Migration history tests: reversible, and in sync with the ORM models."""

import asyncio

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import inspect
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

pytestmark = pytest.mark.integration


def _table_names(url: str) -> set[str]:
    """Read the public table names of a database.

    :param url: async database URL.
    :returns: the set of table names, Alembic's own table excluded.
    """

    async def _read() -> set[str]:
        engine = create_async_engine(url, poolclass=NullPool)
        async with engine.connect() as conn:
            names = await conn.run_sync(lambda c: inspect(c).get_table_names())
        await engine.dispose()
        return set(names) - {"alembic_version"}

    return asyncio.run(_read())


def test_upgrade_downgrade_round_trip(alembic_config: Config, postgres_url: str) -> None:
    """Every migration can be applied, fully reverted and applied again."""
    command.upgrade(alembic_config, "head")
    assert _table_names(postgres_url) == {"links", "clicks"}

    command.downgrade(alembic_config, "base")
    assert _table_names(postgres_url) == set()

    command.upgrade(alembic_config, "head")
    assert _table_names(postgres_url) == {"links", "clicks"}


def test_models_match_migrations(alembic_config: Config, migrated_url: str) -> None:
    """Autogenerate finds no difference between the models and the schema."""
    assert migrated_url
    command.check(alembic_config)
