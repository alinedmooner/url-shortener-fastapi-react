"""Persistence of :class:`~app.models.Click` rows."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Click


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
