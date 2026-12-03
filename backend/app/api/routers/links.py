"""``/api/links``: create and manage short links."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.deps import LinkServiceDep, SettingsDep, rate_limit_create
from app.api.presenters import link_out
from app.schemas.links import DailyClicks, LinkCreate, LinkOut, LinkPage, LinkStats

router = APIRouter(prefix="/links", tags=["links"])

_ERRORS = {
    409: {"description": "The alias is already taken."},
    422: {"description": "Invalid URL, alias or expiry."},
    429: {"description": "Too many links created from this address."},
}


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    responses=_ERRORS,  # type: ignore[arg-type]
    dependencies=[Depends(rate_limit_create)],
)
async def create_link(data: LinkCreate, service: LinkServiceDep, settings: SettingsDep) -> LinkOut:
    """Shorten a URL.

    :param data: destination, optional alias and optional expiry.
    :param service: link use cases.
    :param settings: application settings.
    :returns: the new link with its short URL.
    """
    link = await service.create(data)
    return link_out(link, base_url=settings.short_base_url)


@router.get("")
async def list_links(
    service: LinkServiceDep,
    settings: SettingsDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> LinkPage:
    """List links, newest first, with click totals.

    :param service: link use cases.
    :param settings: application settings.
    :param limit: page size, 1 to 100.
    :param offset: links to skip.
    :returns: the requested page.
    """
    items, total = await service.list_links(limit=limit, offset=offset)
    return LinkPage(
        items=[
            link_out(i.link, base_url=settings.short_base_url, click_count=i.click_count)
            for i in items
        ],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{code}", responses={404: {"description": "Unknown code."}})
async def get_link_stats(code: str, service: LinkServiceDep, settings: SettingsDep) -> LinkStats:
    """Return a link with its analytics for the last 30 days.

    :param code: the short code.
    :param service: link use cases.
    :param settings: application settings.
    :returns: the link, totals and daily series.
    """
    data = await service.analytics(code)
    base = link_out(data.link, base_url=settings.short_base_url, click_count=data.totals.clicks)
    return LinkStats(
        **base.model_dump(),
        unique_visitors=data.totals.unique_visitors,
        clicks_by_day=[DailyClicks(day=d, clicks=n) for d, n in data.clicks_by_day],
    )


@router.delete(
    "/{code}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"description": "Unknown code."}},
)
async def delete_link(code: str, service: LinkServiceDep) -> Response:
    """Delete a link and its click history.

    :param code: the short code.
    :param service: link use cases.
    :returns: an empty ``204`` response.
    """
    await service.delete(code)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
