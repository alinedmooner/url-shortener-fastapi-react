"""Async engine and session factory.

The factory is built once per application in the lifespan handler and stored
on ``app.state``; request handlers and background tasks receive sessions from
it through dependency injection instead of importing a global engine.
"""

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import Settings


def build_sessionmaker(settings: Settings) -> async_sessionmaker[AsyncSession]:
    """Create the engine and a session factory bound to it.

    ``expire_on_commit=False`` is required in async code: after a commit, reading
    an expired attribute would trigger an implicit reload, which fails outside
    the greenlet context with ``MissingGreenlet``.

    :param settings: configuration providing ``database_url``.
    :returns: a session factory; dispose its engine via ``factory.kw["bind"]``.
    """
    engine = create_async_engine(
        settings.database_url,
        pool_size=10,
        max_overflow=10,
        pool_pre_ping=True,
    )
    return async_sessionmaker(engine, expire_on_commit=False)
