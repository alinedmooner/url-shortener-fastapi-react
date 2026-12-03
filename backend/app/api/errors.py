"""Translate domain exceptions into HTTP responses.

Every error body has the shape ``{"detail": "..."}``, the same as FastAPI's own
``HTTPException``, so clients parse one format.
"""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

from app.core.errors import (
    CodeConflictError,
    DomainError,
    InvalidAliasError,
    InvalidTargetError,
    LinkGoneError,
    LinkNotFoundError,
)

#: HTTP status for each domain error; subclasses inherit their parent's entry.
STATUS_BY_ERROR: dict[type[DomainError], int] = {
    InvalidAliasError: status.HTTP_422_UNPROCESSABLE_CONTENT,
    InvalidTargetError: status.HTTP_422_UNPROCESSABLE_CONTENT,
    CodeConflictError: status.HTTP_409_CONFLICT,
    LinkNotFoundError: status.HTTP_404_NOT_FOUND,
    LinkGoneError: status.HTTP_410_GONE,
}


def status_for(error: DomainError) -> int:
    """Resolve the status code for an error, walking its class hierarchy.

    :param error: the raised domain error.
    :returns: the mapped status, or ``400`` for unmapped domain errors.
    """
    for cls in type(error).__mro__:
        if cls in STATUS_BY_ERROR:
            return STATUS_BY_ERROR[cls]
    return status.HTTP_400_BAD_REQUEST


async def handle_domain_error(_request: Request, exc: Exception) -> JSONResponse:
    """Render a domain error as JSON.

    :param _request: the failing request (unused).
    :param exc: the raised exception, always a :class:`DomainError`.
    :returns: a JSON response with the mapped status and message.
    """
    assert isinstance(exc, DomainError)  # noqa: S101 - guaranteed by registration
    return JSONResponse({"detail": exc.message}, status_code=status_for(exc))


def register_exception_handlers(app: FastAPI) -> None:
    """Install the domain error handler on an application.

    :param app: the application to configure.
    """
    app.add_exception_handler(DomainError, handle_domain_error)
