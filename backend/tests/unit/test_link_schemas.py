"""Tests for request validation of new links."""

from datetime import UTC, datetime, timedelta

import pytest
from pydantic import ValidationError

from app.schemas.links import LinkCreate


def test_accepts_http_and_https_urls() -> None:
    """Plain web URLs are valid and normalised to a string."""
    assert LinkCreate(target_url="https://example.com").target_url_str == "https://example.com/"
    assert LinkCreate(target_url="http://example.com/a?b=c").target_url_str == (
        "http://example.com/a?b=c"
    )


@pytest.mark.parametrize(
    "url",
    [
        "javascript:alert(1)",
        "data:text/html,hi",
        "ftp://example.com/file",
        "not a url",
        "https://" + "a" * 2100 + ".com",
    ],
)
def test_rejects_unsafe_or_invalid_urls(url: str) -> None:
    """Only http(s) URLs up to 2083 characters are accepted."""
    with pytest.raises(ValidationError):
        LinkCreate(target_url=url)


def test_rejects_embedded_credentials() -> None:
    """``user:pass@`` URLs are a phishing vector and are refused."""
    with pytest.raises(ValidationError, match="credentials"):
        LinkCreate(target_url="https://user:secret@example.com/")


def test_rejects_expiry_in_the_past() -> None:
    """An expiry must be in the future."""
    with pytest.raises(ValidationError, match="future"):
        LinkCreate(target_url="https://example.com", expires_at=datetime.now(UTC) - timedelta(1))


def test_rejects_naive_expiry() -> None:
    """Expiry instants must carry a timezone."""
    with pytest.raises(ValidationError):
        LinkCreate(target_url="https://example.com", expires_at=datetime(2099, 1, 1))


def test_blank_custom_code_means_none() -> None:
    """An empty alias field from a form is treated as "no alias"."""
    assert LinkCreate(target_url="https://example.com", custom_code="  ").custom_code is None
