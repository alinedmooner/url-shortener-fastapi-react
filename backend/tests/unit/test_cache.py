"""Tests for the in-memory link cache adapter."""

import pytest

from app.services.cache import InMemoryLinkCache
from app.services.links import ResolvedLink

pytestmark = pytest.mark.anyio

LINK = ResolvedLink(link_id=7, target_url="https://example.com/", expires_at=None)


class FakeClock:
    """Controllable monotonic clock."""

    def __init__(self) -> None:
        """Start at zero seconds."""
        self.now = 0.0

    def __call__(self) -> float:
        """Return the current fake time.

        :returns: seconds since the fake epoch.
        """
        return self.now


async def test_miss_then_hit() -> None:
    """Values are returned until removed."""
    cache = InMemoryLinkCache()

    assert await cache.get("abc") is None
    await cache.set("abc", LINK, ttl=60)
    assert await cache.get("abc") == LINK


async def test_entries_expire_after_their_ttl() -> None:
    """Entries disappear once their TTL elapses."""
    clock = FakeClock()
    cache = InMemoryLinkCache(clock=clock)
    await cache.set("abc", LINK, ttl=10)

    clock.now = 9.9
    assert await cache.get("abc") == LINK
    clock.now = 10.0
    assert await cache.get("abc") is None


async def test_delete_invalidates() -> None:
    """Deleting an entry forces the next read to miss."""
    cache = InMemoryLinkCache()
    await cache.set("abc", LINK, ttl=60)

    await cache.delete("abc")

    assert await cache.get("abc") is None
