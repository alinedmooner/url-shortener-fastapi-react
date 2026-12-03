"""Persistence of :class:`~app.models.Link` rows."""

from collections.abc import Sequence

from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import CodeConflictError
from app.models import Click, Link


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

    async def list_with_click_counts(
        self, *, limit: int, offset: int
    ) -> Sequence[tuple[Link, int]]:
        """Return a page of links, newest first, each with its click total.

        One grouped ``LEFT JOIN`` avoids an N+1 query per link.

        :param limit: page size.
        :param offset: rows to skip.
        :returns: ``(link, click_count)`` rows.
        """
        clicks = func.count(Click.id).label("click_count")
        stmt = (
            select(Link, clicks)
            .outerjoin(Click, Click.link_id == Link.id)
            .group_by(Link.id)
            .order_by(Link.created_at.desc(), Link.id.desc())
            .limit(limit)
            .offset(offset)
        )
        return (await self._session.execute(stmt)).all()

    async def count(self) -> int:
        """Count every link.

        :returns: the number of links.
        """
        return int(await self._session.scalar(select(func.count()).select_from(Link)) or 0)

    async def delete_by_code(self, code: str) -> bool:
        """Delete a link; its clicks go with it (``ON DELETE CASCADE``).

        :param code: case-sensitive short code.
        :returns: ``True`` if a link was deleted.
        """
        deleted = await self._session.scalar(
            delete(Link).where(Link.code == code).returning(Link.id)
        )
        await self._session.commit()
        return deleted is not None
