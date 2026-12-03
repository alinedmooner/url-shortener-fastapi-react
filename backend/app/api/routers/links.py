"""``/api/links``: create and manage short links."""

from fastapi import APIRouter, status

from app.api.deps import LinkServiceDep, SettingsDep
from app.api.presenters import link_out
from app.schemas.links import LinkCreate, LinkOut

router = APIRouter(prefix="/links", tags=["links"])

_ERRORS = {
    409: {"description": "The alias is already taken."},
    422: {"description": "Invalid URL, alias or expiry."},
}


@router.post("", status_code=status.HTTP_201_CREATED, responses=_ERRORS)  # type: ignore[arg-type]
async def create_link(data: LinkCreate, service: LinkServiceDep, settings: SettingsDep) -> LinkOut:
    """Shorten a URL.

    :param data: destination, optional alias and optional expiry.
    :param service: link use cases.
    :param settings: application settings.
    :returns: the new link with its short URL.
    """
    link = await service.create(data)
    return link_out(link, base_url=settings.short_base_url)
