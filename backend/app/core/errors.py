"""Domain exceptions.

Services raise these to describe *what* went wrong in business terms; the HTTP
layer (:mod:`app.api.errors`) decides *how* each one is presented. The domain
never imports FastAPI.
"""


class DomainError(Exception):
    """Base class for expected, user-facing failures.

    :ivar message: human-readable explanation, safe to show to clients.
    """

    def __init__(self, message: str) -> None:
        """Store the client-facing message.

        :param message: explanation in sentence case, ending with a full stop.
        """
        super().__init__(message)
        self.message = message


class InvalidAliasError(DomainError):
    """A custom alias is malformed or reserved."""


class InvalidTargetError(DomainError):
    """A destination URL is valid syntax but not allowed (for example a loop)."""


class CodeConflictError(DomainError):
    """The requested code already belongs to another link."""


class LinkNotFoundError(DomainError):
    """No link has the requested code."""


class LinkGoneError(DomainError):
    """The link exists but is disabled or expired."""
