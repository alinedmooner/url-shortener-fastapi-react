"""Tests for visitor IP pseudonymisation."""

from app.services.clicks import hash_ip


def test_hash_is_deterministic_for_the_same_salt() -> None:
    """The same visitor maps to the same hash, so unique visitors can be counted."""
    assert hash_ip("203.0.113.7", salt="s1") == hash_ip("203.0.113.7", salt="s1")


def test_hash_depends_on_the_salt() -> None:
    """Without the secret salt, hashes cannot be matched against known IPs."""
    assert hash_ip("203.0.113.7", salt="s1") != hash_ip("203.0.113.7", salt="s2")


def test_hash_never_contains_the_ip() -> None:
    """The stored value is a 32-byte digest, not the address."""
    digest = hash_ip("203.0.113.7", salt="s1")

    assert len(digest) == 32
    assert b"203.0.113.7" not in digest
