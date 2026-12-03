"""Map domain objects to response DTOs."""

from app.models import Link
from app.schemas.links import LinkOut


def link_out(link: Link, *, base_url: str, click_count: int = 0) -> LinkOut:
    """Build the public view of a link.

    :param link: the stored link.
    :param base_url: public origin of short links.
    :param click_count: total clicks, computed by the caller.
    :returns: the response model.
    """
    return LinkOut(
        code=link.code,
        short_url=f"{base_url.rstrip('/')}/{link.code}",
        target_url=link.target_url,
        is_custom=link.is_custom,
        is_active=link.is_active,
        expires_at=link.expires_at,
        created_at=link.created_at,
        click_count=click_count,
    )
