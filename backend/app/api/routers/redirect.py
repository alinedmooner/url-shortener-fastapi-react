"""``GET /{code}``: the public redirect.

Registered **last** in :func:`app.main.create_app`: ``/{code}`` matches any
single path segment, so every other route must be declared before it.
"""

from fastapi import APIRouter, BackgroundTasks, Request
from fastapi.responses import RedirectResponse

from app.api.deps import ClickRecorderDep, LinkServiceDep, SettingsDep
from app.services.clicks import Visit

router = APIRouter(tags=["redirect"])


@router.get("/{code}", include_in_schema=False)
async def follow(
    code: str,
    request: Request,
    background: BackgroundTasks,
    service: LinkServiceDep,
    recorder: ClickRecorderDep,
    settings: SettingsDep,
) -> RedirectResponse:
    """Redirect a visitor and record the click after responding.

    A temporary redirect (``302`` by default) with ``Cache-Control: private,
    max-age=0`` makes every visit reach the server, so clicks are counted and
    destinations can expire.

    :param code: the short code from the path.
    :param request: current request, for visitor metadata.
    :param background: tasks that run after the response is sent.
    :param service: link use cases.
    :param recorder: click persistence.
    :param settings: application settings.
    :returns: the redirect response.
    :raises LinkNotFoundError: if the code does not exist (``404``).
    :raises LinkGoneError: if the link expired or was disabled (``410``).
    """
    link = await service.resolve(code)
    visit = Visit(
        referrer=request.headers.get("referer"),
        user_agent=request.headers.get("user-agent"),
        ip=request.client.host if request.client else None,
    )
    background.add_task(recorder.record, link.link_id, visit)
    return RedirectResponse(
        link.target_url,
        status_code=settings.redirect_status,
        headers={"Cache-Control": "private, max-age=0"},
    )
