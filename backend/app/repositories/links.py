"""Persistence of :class:`~app.models.Link` rows."""

from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import CodeConflictError
from app.models import Link


class LinkRepository:
    """Collection-like access to links, hiding SQLAlchemy from the services."""

    def __init__(self, session: AsyncSession) -> None:
        """Bind the repository to a unit of work.

        :param session: the request's database session.
        """
        self._session = session

    async def next_id(self) -> int:
        """Reserve the next link id from the identity sequence.

        Reserving the id first lets the service derive the code before the
        ``INSERT``, so the row is written once and complete.

        :returns: a fresh id, never handed out again.
        """
        value = await self._session.scalar(
            text("SELECT nextval(pg_get_serial_sequence('links', 'id'))")
        )
        return int(value)

    async def add(self, link: Link) -> Link:
        """Insert a link and commit.

        Uniqueness is enforced by the ``uq_links_code`` constraint, not by a
        prior ``SELECT``, which would race with concurrent requests.

        :param link: the new, transient link.
        :returns: the persisted link with server defaults loaded.
        :raises CodeConflictError: if the code is already taken.
        """
        self._session.add(link)
        try:
            await self._session.commit()
        except IntegrityError as exc:
            await self._session.rollback()
            if "uq_links_code" in str(exc.orig):
                msg = "That alias is already taken."
                raise CodeConflictError(msg) from exc
            raise
        await self._session.refresh(link)
        return link

    async def get_by_code(self, code: str) -> Link | None:
        """Find a link by its code.

        :param code: case-sensitive short code.
        :returns: the link, or ``None``.
        """
        result: Link | None = await self._session.scalar(select(Link).where(Link.code == code))
        return result
