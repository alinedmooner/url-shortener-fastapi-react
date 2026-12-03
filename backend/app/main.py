"""Application entry point.

Implements the **Application Factory** pattern: :func:`create_app` builds a
fully wired FastAPI instance, so tests can create isolated apps with their own
settings and dependency overrides.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.errors import register_exception_handlers
from app.api.routers import health, links, redirect
from app.core.config import Settings, get_settings
from app.db.session import build_sessionmaker
from app.services.codes import SqidsCodeGenerator


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build and configure the FastAPI application.

    :param settings: configuration to use; defaults to the process singleton.
    :returns: the configured application.
    """
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        """Acquire shared resources on startup and release them on shutdown.

        :param app: the application whose state holds the resources.
        :returns: an async iterator that yields once the app is ready.
        """
        app.state.settings = settings
        app.state.sessionmaker = build_sessionmaker(settings)
        app.state.code_generator = SqidsCodeGenerator(
            alphabet=settings.sqids_alphabet, min_length=settings.code_min_length
        )
        try:
            yield
        finally:
            await app.state.sessionmaker.kw["bind"].dispose()

    app = FastAPI(title="URL shortener", version="0.1.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["Content-Type"],
    )
    register_exception_handlers(app)
    app.include_router(health.router, prefix="/api")
    app.include_router(links.router, prefix="/api")
    app.include_router(redirect.router)  # must stay last: /{code} matches any segment
    return app


app = create_app()
