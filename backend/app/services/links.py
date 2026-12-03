"""Link use cases (**Service Layer** pattern).

Routers translate HTTP into calls on :class:`LinkService`; the service applies
business rules and talks to storage only through repositories.
"""

from urllib.parse import urlsplit

from app.core.errors import InvalidTargetError
from app.models import Link
from app.repositories.links import LinkRepository
from app.schemas.links import LinkCreate
from app.services.codes import AliasPolicy, CodeGenerator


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
