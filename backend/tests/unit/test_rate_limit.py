"""Tests for rate limit configuration parsing."""

import pytest

from app.api.ratelimit import parse_rate


@pytest.mark.parametrize(
    ("spec", "expected"),
    [
        ("20/minute", (20, 60)),
        ("5/second", (5, 1)),
        ("100/hour", (100, 3600)),
        ("1/day", (1, 86400)),
    ],
)
def test_parses_count_per_period(spec: str, expected: tuple[int, int]) -> None:
    """``N/period`` becomes ``(N, seconds)``."""
    assert parse_rate(spec) == expected


@pytest.mark.parametrize("spec", ["", "20", "x/minute", "0/minute", "20/fortnight", "-1/second"])
def test_rejects_malformed_specs(spec: str) -> None:
    """Invalid specs fail loudly at startup."""
    with pytest.raises(ValueError, match="rate"):
        parse_rate(spec)
