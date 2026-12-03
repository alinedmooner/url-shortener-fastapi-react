"""Tests for the domain-error to HTTP-status mapping."""

from app.api.errors import status_for
from app.core.errors import CodeConflictError, DomainError, LinkGoneError


class _AliasClashError(CodeConflictError):
    """A subclass the mapping does not list explicitly."""


def test_mapped_errors_use_their_status() -> None:
    """Listed errors map to their semantic status code."""
    assert status_for(LinkGoneError("gone")) == 410


def test_subclasses_inherit_the_parent_status() -> None:
    """Specialised errors fall back to the nearest mapped ancestor."""
    assert status_for(_AliasClashError("taken")) == 409


def test_unmapped_errors_are_bad_requests() -> None:
    """Domain errors without a mapping are client errors, never 500."""
    assert status_for(DomainError("nope")) == 400
