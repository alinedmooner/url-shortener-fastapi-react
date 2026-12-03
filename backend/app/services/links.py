"""Link use cases (**Service Layer** pattern).

Routers translate HTTP into calls on :class:`LinkService`; the service applies
business rules and talks to storage only through repositories.
"""

from dataclasses import dataclass
from datetime import UTC, datetime
from urllib.parse import urlsplit

from app.core.errors import InvalidTargetError, LinkGoneError, LinkNotFoundError
from app.models import Link
from app.repositories.links import LinkRepository
from app.schemas.links import LinkCreate
from app.services.codes import AliasPolicy, CodeGenerator


@dataclass(frozen=True, slots=True)
class ResolvedLink:
    """The minimum needed to redirect and record a click.

    :ivar link_id: id of the link, for click tracking.
    :ivar target_url: where to send the visitor.
    :ivar expires_at: expiry instant, if any (bounds cache lifetimes).
    """

    link_id: int
    target_url: str
    expires_at: datetime | None


class LinkService:
    """Create and manage short links."""

    def __init__(
        self,
        links: LinkRepository,
        generator: CodeGenerator,
        aliases: AliasPolicy,
        short_base_url: str,
    ) -> None:
        """Wire the collaborators.

        :param links: link storage.
        :param generator: strategy that turns ids into codes.
        :param aliases: rules for user-chosen codes.
        :param short_base_url: public origin of short links, used to refuse loops.
        """
        self._links = links
        self._generator = generator
        self._aliases = aliases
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
        """Find where a code redirects to.

        :param code: case-sensitive short code.
        :returns: the redirect target.
        :raises LinkNotFoundError: if no link has this code.
        :raises LinkGoneError: if the link is disabled or expired.
        """
        link = await self._links.get_by_code(code)
        if link is None:
            msg = "That link does not exist."
            raise LinkNotFoundError(msg)
        if not link.is_active or (
            link.expires_at is not None and link.expires_at <= datetime.now(UTC)
        ):
            msg = "That link has expired or was disabled."
            raise LinkGoneError(msg)
        return ResolvedLink(link.id, link.target_url, link.expires_at)
