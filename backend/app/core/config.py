"""Application settings loaded from the environment.

Implements the **Singleton** pattern through :func:`get_settings`, which caches
one :class:`Settings` instance per process so every component reads the same
configuration.
"""

from functools import lru_cache
from typing import Self

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

#: Shuffled base62 alphabet used when ``SQIDS_ALPHABET`` is not set.
#: Development only: production must provide its own secret alphabet.
DEFAULT_ALPHABET = "kV3TqZ8mXjB0cR5yHn2LwPfA7sGd1eKuQ9tNrOiC4hUaYzE6MvJlSoxbgDFWpI"


class Settings(BaseSettings):
    """Typed configuration for the whole API.

    Every field maps to an upper-case environment variable of the same name
    (``DATABASE_URL``, ``REDIS_URL``...). A ``.env`` file is read when present.

    :ivar database_url: SQLAlchemy URL; must use the ``asyncpg`` driver.
    :ivar redis_url: Redis URL for the link cache and rate limiting.
    :ivar short_base_url: public origin prepended to codes to build short URLs.
    :ivar cors_origins: browser origins allowed to call the API.
    :ivar sqids_alphabet: shuffled alphabet that makes codes look random.
    :ivar code_min_length: minimum length of generated codes.
    :ivar redirect_status: HTTP status used for redirects (302 keeps analytics accurate).
    :ivar link_cache_ttl: seconds a resolved link stays in the cache.
    :ivar ip_hash_salt: secret salt used to hash visitor IPs before storing them.
    :ivar rate_limit_create: link creation limit per client IP, e.g. ``20/minute``.
    :ivar rate_limit_enabled: toggle used by tests and local tooling.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", env_ignore_empty=True)

    database_url: str = "postgresql+asyncpg://shortener:shortener@localhost:5433/shortener"
    redis_url: str = "redis://localhost:6380/0"
    short_base_url: str = "http://localhost:8000"
    cors_origins: list[str] = ["http://localhost:5173"]
    sqids_alphabet: str = DEFAULT_ALPHABET
    code_min_length: int = 6
    redirect_status: int = 302
    link_cache_ttl: int = 3600
    ip_hash_salt: str = "dev-only-salt"
    rate_limit_create: str = "20/minute"
    rate_limit_enabled: bool = True

    @model_validator(mode="after")
    def _validate(self) -> Self:
        """Fail fast on configuration that would only break at runtime.

        :returns: the validated settings.
        :raises ValueError: if the database driver is not asyncpg or the
            alphabet repeats characters.
        """
        if not self.database_url.startswith("postgresql+asyncpg://"):
            msg = "DATABASE_URL must use the asyncpg driver (postgresql+asyncpg://)"
            raise ValueError(msg)
        if len(set(self.sqids_alphabet)) != len(self.sqids_alphabet):
            msg = "SQIDS_ALPHABET must contain unique characters"
            raise ValueError(msg)
        return self


@lru_cache
def get_settings() -> Settings:
    """Return the process-wide settings instance.

    :returns: the cached :class:`Settings`.
    """
    return Settings()
