"""Tests for environment-driven settings."""

import pytest

from app.core.config import DEFAULT_ALPHABET, Settings


def test_defaults_target_local_development() -> None:
    """Defaults point to the docker-compose services on localhost."""
    settings = Settings(_env_file=None)

    assert settings.database_url.startswith("postgresql+asyncpg://")
    assert settings.redirect_status == 302
    assert settings.code_min_length == 6


def test_environment_overrides_defaults(monkeypatch: pytest.MonkeyPatch) -> None:
    """Values from the environment win over defaults."""
    monkeypatch.setenv("SHORT_BASE_URL", "https://s.example.com")

    assert Settings(_env_file=None).short_base_url == "https://s.example.com"


def test_rejects_non_asyncpg_database_url() -> None:
    """A URL without the asyncpg driver fails fast instead of at first query."""
    with pytest.raises(ValueError, match="asyncpg"):
        Settings(_env_file=None, database_url="postgresql://u:p@localhost/db")


def test_rejects_alphabet_with_duplicate_characters() -> None:
    """Sqids needs unique characters; duplicates are a configuration error."""
    with pytest.raises(ValueError, match="unique"):
        Settings(_env_file=None, sqids_alphabet="aabcdef")


def test_empty_environment_variables_fall_back_to_defaults(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """``VAR=`` (as docker compose passes unset variables) means "use the default"."""
    monkeypatch.setenv("SQIDS_ALPHABET", "")

    assert Settings(_env_file=None).sqids_alphabet == DEFAULT_ALPHABET
