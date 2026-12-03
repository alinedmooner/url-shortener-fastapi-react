"""The ``links`` table: one row per short code."""

from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, Identity, String, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base

#: Longest destination URL accepted, matching Pydantic's ``HttpUrl`` limit.
MAX_URL_LENGTH = 2083
#: Longest code, custom aliases included.
MAX_CODE_LENGTH = 32


class Link(Base):
    """A short code and the destination it redirects to.

    The schema is in third normal form: every column depends only on the key.
    Click totals are **not** stored here; they are derived from ``clicks``
    (see ADR 0002).

    :ivar id: surrogate key. ``BY DEFAULT`` identity lets the service reserve
        the next value with ``nextval`` and derive the code from it.
    :ivar code: public short code, unique and case-sensitive.
    :ivar target_url: absolute ``http``/``https`` destination.
    :ivar is_custom: ``True`` when the code was chosen by the user.
    :ivar is_active: ``False`` disables the redirect without deleting history.
    :ivar expires_at: optional instant after which the link answers ``410``.
    :ivar created_at: creation instant, set by the database.
    """

    __tablename__ = "links"
    __table_args__ = (
        CheckConstraint(
            f"char_length(target_url) <= {MAX_URL_LENGTH}", name="target_url_max_length"
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=False), primary_key=True)
    code: Mapped[str] = mapped_column(String(MAX_CODE_LENGTH), unique=True)
    target_url: Mapped[str] = mapped_column(Text)
    is_custom: Mapped[bool] = mapped_column(server_default=text("false"))
    is_active: Mapped[bool] = mapped_column(server_default=text("true"))
    expires_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    def __repr__(self) -> str:
        """Return a debugging representation without the full URL.

        :returns: e.g. ``<Link id=1 code='aB3xK9'>``.
        """
        return f"<Link id={self.id} code={self.code!r}>"
