"""Request-scoped dependencies (**Dependency Injection**).

Routers declare what they need (a session, a service) and FastAPI builds it per
request from the resources created in the lifespan. Tests replace any link of
the chain with ``app.dependency_overrides``.
"""

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    """Open one database session for the duration of a request.

    :param request: current request, used to reach ``app.state``.
    :returns: an async iterator yielding the session; it is closed afterwards.
    """
    async with request.app.state.sessionmaker() as session:
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]
