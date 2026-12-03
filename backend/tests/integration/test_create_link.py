"""``POST /api/links``: creating short links through the HTTP API."""

import pytest
from httpx import AsyncClient

pytestmark = [pytest.mark.integration, pytest.mark.anyio]


async def test_creates_a_link_with_a_generated_code(api: AsyncClient) -> None:
    """A valid URL gets a 6+ character code and a full short URL."""
    response = await api.post("/api/links", json={"target_url": "https://example.com/a"})

    assert response.status_code == 201
    body = response.json()
    assert len(body["code"]) >= 6
    assert body["short_url"] == f"http://sho.rt/{body['code']}"
    assert body["target_url"] == "https://example.com/a"
    assert body["is_custom"] is False
    assert body["click_count"] == 0


async def test_generated_codes_differ_between_links(api: AsyncClient) -> None:
    """Two links to the same URL are distinct links with distinct codes."""
    first = await api.post("/api/links", json={"target_url": "https://example.com/"})
    second = await api.post("/api/links", json={"target_url": "https://example.com/"})

    assert first.json()["code"] != second.json()["code"]


async def test_creates_a_link_with_a_custom_alias(api: AsyncClient) -> None:
    """A free, well-formed alias becomes the code."""
    response = await api.post(
        "/api/links", json={"target_url": "https://example.com/", "custom_code": "launch-2026"}
    )

    assert response.status_code == 201
    assert response.json()["code"] == "launch-2026"
    assert response.json()["is_custom"] is True


async def test_duplicate_alias_conflicts(api: AsyncClient) -> None:
    """The second claim on an alias gets ``409 Conflict``."""
    payload = {"target_url": "https://example.com/", "custom_code": "taken"}
    await api.post("/api/links", json=payload)

    response = await api.post("/api/links", json=payload)

    assert response.status_code == 409
    assert response.json() == {"detail": "That alias is already taken."}


async def test_reserved_alias_is_unprocessable(api: AsyncClient) -> None:
    """Aliases that clash with routes are refused with ``422``."""
    response = await api.post(
        "/api/links", json={"target_url": "https://example.com/", "custom_code": "docs"}
    )

    assert response.status_code == 422
    assert "reserved" in response.json()["detail"]


async def test_links_to_the_shortener_itself_are_refused(api: AsyncClient) -> None:
    """Shortening a short link would create redirect chains or loops."""
    response = await api.post("/api/links", json={"target_url": "http://sho.rt/abc123"})

    assert response.status_code == 422
    assert response.json() == {"detail": "Links to this shortener cannot be shortened."}


async def test_invalid_url_is_unprocessable(api: AsyncClient) -> None:
    """Pydantic validation errors surface as FastAPI's standard ``422``."""
    response = await api.post("/api/links", json={"target_url": "javascript:alert(1)"})

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "target_url"]
