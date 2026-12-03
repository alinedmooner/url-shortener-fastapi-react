"""Liveness probe used by containers and load balancers."""

from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict[str, str]:
    """Report that the process is up.

    :returns: a constant ``{"status": "ok"}`` payload.
    """
    return {"status": "ok"}
