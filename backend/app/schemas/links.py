"""Request and response bodies for ``/api/links``."""

from datetime import UTC, datetime
from typing import Self

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, HttpUrl, model_validator


class LinkCreate(BaseModel):
    """Body of ``POST /api/links``.

    ``HttpUrl`` already limits schemes to ``http``/``https`` and length to 2083
    characters; the validators below add the rules it does not cover.

    :ivar target_url: destination to redirect to.
    :ivar custom_code: optional alias; its rules live in :class:`~app.services.codes.AliasPolicy`.
    :ivar expires_at: optional timezone-aware expiry instant in the future.
    """

    model_config = ConfigDict(str_strip_whitespace=True)

    target_url: HttpUrl
    custom_code: str | None = Field(default=None, max_length=64)
    expires_at: AwareDatetime | None = None

    @model_validator(mode="after")
    def _check(self) -> Self:
        """Apply cross-field and security rules.

        :returns: the validated model.
        :raises ValueError: if the URL embeds credentials or the expiry is past.
        """
        if self.target_url.username or self.target_url.password:
            msg = "URLs with embedded credentials are not allowed"
            raise ValueError(msg)
        if self.expires_at is not None and self.expires_at <= datetime.now(UTC):
            msg = "expires_at must be in the future"
            raise ValueError(msg)
        if self.custom_code == "":
            self.custom_code = None
        return self

    @property
    def target_url_str(self) -> str:
        """Return the normalised destination as stored in the database.

        :returns: the URL as a string (Pydantic adds a trailing ``/`` to bare hosts).
        """
        return str(self.target_url)


class LinkOut(BaseModel):
    """Public representation of a link.

    :ivar code: the short code.
    :ivar short_url: absolute short URL, ready to share.
    :ivar target_url: destination.
    :ivar is_custom: whether the code is a user-chosen alias.
    :ivar is_active: whether the redirect is enabled.
    :ivar expires_at: expiry instant, if any.
    :ivar created_at: creation instant.
    :ivar click_count: total visits, derived from the ``clicks`` table.
    """

    code: str
    short_url: str
    target_url: str
    is_custom: bool
    is_active: bool
    expires_at: datetime | None
    created_at: datetime
    click_count: int
