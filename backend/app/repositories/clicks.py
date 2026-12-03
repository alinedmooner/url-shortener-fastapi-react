"""Persistence of :class:`~app.models.Click` rows."""

from dataclasses import dataclass
from datetime import date, datetime

from sqlalchemy import Date, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Click


@dataclass(frozen=True, slots=True)
class ClickTotals:
    """Aggregate counts for one link.

    :ivar clicks: all recorded visits.
    :ivar unique_visitors: distinct pseudonymised IPs.
    """

    clicks: int
    unique_visitors: int


class ClickRepository:
    """Append-only access to the click log."""

    def __init__(self, session: AsyncSession) -> None:
        """Bind the repository to a unit of work.

        :param session: an open database session.
        """
        self._session = session

    async def add(
        self,
        link_id: int,
        *,
        referrer: str | None,
        user_agent: str | None,
        ip_hash: bytes | None,
    ) -> None:
        """Record one visit and commit.

        :param link_id: the followed link.
        :param referrer: ``Referer`` header, if any.
        :param user_agent: ``User-Agent`` header, if any.
        :param ip_hash: pseudonymised client IP, if known.
        """
        self._session.add(
            Click(link_id=link_id, referrer=referrer, user_agent=user_agent, ip_hash=ip_hash)
        )
        await self._session.commit()

    async def totals(self, link_id: int) -> ClickTotals:
        """Count visits and distinct visitors of a link.

        :param link_id: the link.
        :returns: the aggregate counts.
        """
        row = (
            await self._session.execute(
                select(func.count(Click.id), func.count(func.distinct(Click.ip_hash))).where(
                    Click.link_id == link_id
                )
            )
        ).one()
        return ClickTotals(clicks=int(row[0]), unique_visitors=int(row[1]))

    async def daily_counts(self, link_id: int, *, since: datetime) -> dict[date, int]:
        """Count visits per UTC day.

        Served by the ``(link_id, clicked_at)`` index.

        :param link_id: the link.
        :param since: lower bound (inclusive) of the window.
        :returns: clicks keyed by UTC day; days without clicks are absent.
        """
        day = cast(func.timezone("UTC", Click.clicked_at), Date).label("day")
        stmt = (
            select(day, func.count(Click.id))
            .where(Click.link_id == link_id, Click.clicked_at >= since)
            .group_by(day)
        )
        rows = (await self._session.execute(stmt)).all()
        return {d: int(n) for d, n in rows}
