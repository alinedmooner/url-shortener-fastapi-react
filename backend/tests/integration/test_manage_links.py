"""Listing, inspecting and deleting links through ``/api/links``."""

from datetime import UTC, datetime

import pytest
from httpx import AsyncClient

pytestmark = [pytest.mark.integration, pytest.mark.anyio]


async def _create(api: AsyncClient, alias: str) -> str:
    """Create a link with a fixed alias.

    :param api: client for the app under test.
    :param alias: the alias to request.
    :returns: the code (equal to the alias).
    """
    response = await api.post(
        "/api/links", json={"target_url": f"https://example.com/{alias}", "custom_code": alias}
    )
    assert response.status_code == 201
    return alias


async def test_empty_list(api: AsyncClient) -> None:
    """With no links the page is empty."""
    response = await api.get("/api/links")

    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0, "limit": 20, "offset": 0}


async def test_list_is_newest_first_with_click_counts(api: AsyncClient) -> None:
    """Each item carries its derived click total."""
    await _create(api, "first")
    await _create(api, "second")
    await api.get("/first")
    await api.get("/first")

    body = (await api.get("/api/links")).json()

    assert body["total"] == 2
    assert [(i["code"], i["click_count"]) for i in body["items"]] == [("second", 0), ("first", 2)]


async def test_list_is_paginated(api: AsyncClient) -> None:
    """``limit`` and ``offset`` select a window; ``total`` counts everything."""
    for alias in ("page1", "page2", "page3"):
        await _create(api, alias)

    body = (await api.get("/api/links", params={"limit": 1, "offset": 1})).json()

    assert [i["code"] for i in body["items"]] == ["page2"]
    assert body["total"] == 3


@pytest.mark.parametrize("params", [{"limit": 0}, {"limit": 101}, {"offset": -1}])
async def test_list_rejects_out_of_range_paging(api: AsyncClient, params: dict[str, int]) -> None:
    """Page size is 1-100 and offset is non-negative."""
    assert (await api.get("/api/links", params=params)).status_code == 422


async def test_stats_report_totals_visitors_and_daily_series(api: AsyncClient) -> None:
    """Stats include total clicks, unique visitors and a 30-day series."""
    await _create(api, "stats-link")
    await api.get("/stats-link")
    await api.get("/stats-link")

    response = await api.get("/api/links/stats-link")

    assert response.status_code == 200
    body = response.json()
    assert body["code"] == "stats-link"
    assert body["click_count"] == 2
    assert body["unique_visitors"] == 1
    assert len(body["clicks_by_day"]) == 30
    assert body["clicks_by_day"][-1] == {"day": datetime.now(UTC).date().isoformat(), "clicks": 2}
    assert sum(d["clicks"] for d in body["clicks_by_day"]) == 2


async def test_stats_for_unknown_code_is_not_found(api: AsyncClient) -> None:
    """Unknown codes answer ``404``."""
    assert (await api.get("/api/links/missing")).status_code == 404


async def test_delete_removes_the_link_and_its_redirect(api: AsyncClient) -> None:
    """After ``204`` the code neither redirects nor reports stats."""
    await _create(api, "gone-soon")

    response = await api.delete("/api/links/gone-soon")

    assert response.status_code == 204
    assert (await api.get("/gone-soon")).status_code == 404
    assert (await api.get("/api/links/gone-soon")).status_code == 404


async def test_delete_unknown_code_is_not_found(api: AsyncClient) -> None:
    """Deleting twice is reported, not silently ignored."""
    assert (await api.delete("/api/links/never-was")).status_code == 404
