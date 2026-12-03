"""Request-scoped dependencies (**Dependency Injection**).

Routers declare what they need (a session, a service) and FastAPI builds it per
request from the resources created in the lifespan. Tests replace any link of
the chain with ``app.dependency_overrides``.
"""

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.ratelimit import RateLimiter
from app.core.config import Settings
from app.repositories.clicks import ClickRepository
from app.repositories.links import LinkRepository
from app.services.clicks import ClickRecorder
from app.services.codes import AliasPolicy, CodeGenerator
from app.services.links import LinkService


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    """Open one database session for the duration of a request.

    :param request: current request, used to reach ``app.state``.
    :returns: an async iterator yielding the session; it is closed afterwards.
    """
    async with request.app.state.sessionmaker() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]


def get_settings_dep(request: Request) -> Settings:
    """Return the settings the application was created with.

    :param request: current request.
    :returns: the application's :class:`Settings`.
    """
    settings: Settings = request.app.state.settings
    return settings


SettingsDep = Annotated[Settings, Depends(get_settings_dep)]


def get_link_service(request: Request, session: SessionDep, settings: SettingsDep) -> LinkService:
    """Assemble a :class:`LinkService` for one request.

    The code generator and the cache are shared, built once in the lifespan;
    the repositories are bound to the request's session.

    :param request: current request, used to reach shared resources.
    :param session: the request's database session.
    :param settings: application settings.
    :returns: a ready-to-use service.
    """
    generator: CodeGenerator = request.app.state.code_generator
    return LinkService(
        links=LinkRepository(session),
        clicks=ClickRepository(session),
        generator=generator,
        aliases=AliasPolicy(generator),
        cache=request.app.state.link_cache,
        short_base_url=settings.short_base_url,
        cache_ttl=settings.link_cache_ttl,
    )


LinkServiceDep = Annotated[LinkService, Depends(get_link_service)]


def get_click_recorder(request: Request, settings: SettingsDep) -> ClickRecorder:
    """Build the click recorder from the application's session factory.

    :param request: current request.
    :param settings: application settings, for the IP salt.
    :returns: a recorder that opens its own sessions.
    """
    return ClickRecorder(request.app.state.sessionmaker, ip_salt=settings.ip_hash_salt)


ClickRecorderDep = Annotated[ClickRecorder, Depends(get_click_recorder)]


async def rate_limit_create(request: Request) -> None:
    """Apply the link-creation limit configured on the application.

    :param request: current request.
    :raises HTTPException: ``429`` when the client exceeds the limit.
    """
    limiter: RateLimiter = request.app.state.create_limiter
    await limiter(request)
