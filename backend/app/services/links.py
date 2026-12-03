"""Link use cases (**Service Layer** pattern).

Routers translate HTTP into calls on :class:`LinkService`; the service applies
business rules and talks to storage only through repositories.
"""

from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from urllib.parse import urlsplit

from app.core.errors import InvalidTargetError, LinkGoneError, LinkNotFoundError
from app.models import Link
from app.repositories.clicks import ClickRepository, ClickTotals
from app.repositories.links import LinkRepository
from app.schemas.links import LinkCreate
from app.services.cache import LinkCache
from app.services.codes import AliasPolicy, CodeGenerator
from app.services.values import ResolvedLink

_NOT_FOUND = "That link does not exist."

#: Days covered by the stats series, today included.
STATS_WINDOW_DAYS = 30


@dataclass(frozen=True, slots=True)
class LinkWithClicks:
    """A link and its click total.

    :ivar link: the stored link.
    :ivar click_count: total visits.
    """

    link: Link
    click_count: int


@dataclass(frozen=True, slots=True)
class LinkAnalytics:
    """A link with its analytics.

    :ivar link: the stored link.
    :ivar totals: click and unique visitor counts.
    :ivar clicks_by_day: ``(day, clicks)`` pairs, oldest first, zero-filled.
    """

    link: Link
    totals: ClickTotals
    clicks_by_day: list[tuple[date, int]]


class LinkService:
    """Create and manage short links."""

    def __init__(
        self,
        links: LinkRepository,
        clicks: ClickRepository,
        generator: CodeGenerator,
        aliases: AliasPolicy,
        cache: LinkCache,
        short_base_url: str,
        cache_ttl: int = 3600,
    ) -> None:
        """Wire the collaborators.

        :param links: link storage.
        :param clicks: click log.
        :param generator: strategy that turns ids into codes.
        :param aliases: rules for user-chosen codes.
        :param cache: redirect cache (cache-aside).
        :param short_base_url: public origin of short links, used to refuse loops.
        :param cache_ttl: maximum seconds a resolved link stays cached.
        """
        self._links = links
        self._clicks = clicks
        self._generator = generator
        self._aliases = aliases
        self._cache = cache
        self._cache_ttl = cache_ttl
        self._short_host = urlsplit(short_base_url).netloc.lower()

    async def create(self, data: LinkCreate) -> Link:
        """Create a link with a generated code or the requested alias.

        :param data: validated request body.
        :returns: the stored link.
        :raises InvalidTargetError: if the URL points back at the shortener.
        :raises InvalidAliasError: if the alias breaks :class:`AliasPolicy`.
        :raises CodeConflictError: if the alias is taken.
        """
        if urlsplit(data.target_url_str).netloc.lower() == self._short_host:
            msg = "Links to this shortener cannot be shortened."
            raise InvalidTargetError(msg)

        if data.custom_code is not None:
            self._aliases.validate(data.custom_code)
            link = Link(code=data.custom_code, is_custom=True)
        else:
            link_id = await self._links.next_id()
            link = Link(id=link_id, code=self._generator.code_for(link_id), is_custom=False)

        link.target_url = data.target_url_str
        link.expires_at = data.expires_at
        return await self._links.add(link)

    async def resolve(self, code: str) -> ResolvedLink:
        """Find where a code redirects to, through the cache.

        On a miss the link is read from PostgreSQL and cached. The cache entry
        never outlives the link's expiry, so expired links cannot be served.

        :param code: case-sensitive short code.
        :returns: the redirect target.
        :raises LinkNotFoundError: if no link has this code.
        :raises LinkGoneError: if the link is disabled or expired.
        """
        cached = await self._cache.get(code)
        if cached is not None:
            return cached

        link = await self._get(code)
        now = datetime.now(UTC)
        if not link.is_active or (link.expires_at is not None and link.expires_at <= now):
            msg = "That link has expired or was disabled."
            raise LinkGoneError(msg)

        resolved = ResolvedLink(link.id, link.target_url, link.expires_at)
        ttl = self._cache_ttl
        if link.expires_at is not None:
            ttl = max(1, min(ttl, int((link.expires_at - now).total_seconds())))
        await self._cache.set(code, resolved, ttl=ttl)
        return resolved

    async def list_links(self, *, limit: int, offset: int) -> tuple[list[LinkWithClicks], int]:
        """Return a page of links with click totals.

        :param limit: page size.
        :param offset: rows to skip.
        :returns: the page and the overall number of links.
        """
        rows = await self._links.list_with_click_counts(limit=limit, offset=offset)
        return [LinkWithClicks(link, count) for link, count in rows], await self._links.count()

    async def analytics(self, code: str) -> LinkAnalytics:
        """Compute analytics for one link over the last :data:`STATS_WINDOW_DAYS` days.

        :param code: case-sensitive short code.
        :returns: the link, its totals and a zero-filled daily series.
        :raises LinkNotFoundError: if no link has this code.
        """
        link = await self._get(code)
        today = datetime.now(UTC).date()
        first_day = today - timedelta(days=STATS_WINDOW_DAYS - 1)
        since = datetime(first_day.year, first_day.month, first_day.day, tzinfo=UTC)
        counts = await self._clicks.daily_counts(link.id, since=since)
        series = [
            (day, counts.get(day, 0))
            for day in (first_day + timedelta(days=i) for i in range(STATS_WINDOW_DAYS))
        ]
        return LinkAnalytics(link, await self._clicks.totals(link.id), series)

    async def delete(self, code: str) -> None:
        """Delete a link and its click history, and invalidate its cache entry.

        :param code: case-sensitive short code.
        :raises LinkNotFoundError: if no link has this code.
        """
        if not await self._links.delete_by_code(code):
            raise LinkNotFoundError(_NOT_FOUND)
        await self._cache.delete(code)

    async def _get(self, code: str) -> Link:
        """Fetch a link or fail.

        :param code: case-sensitive short code.
        :returns: the link.
        :raises LinkNotFoundError: if no link has this code.
        """
        link = await self._links.get_by_code(code)
        if link is None:
            raise LinkNotFoundError(_NOT_FOUND)
        return link
