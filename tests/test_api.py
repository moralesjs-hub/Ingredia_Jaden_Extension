"""Focused tests for the mobile HTTP API contract."""

from __future__ import annotations

import io
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from api.auth import AuthenticatedUser, require_user
from api import main

ROOT = Path(__file__).resolve().parents[1]
TEST_ACCESS_TOKEN = "test-access-token"
TEST_USER_ID = "00000000-0000-0000-0000-000000000001"


@pytest.fixture
def client():
    previous_override = main.app.dependency_overrides.get(require_user)
    main.app.dependency_overrides[require_user] = lambda: AuthenticatedUser(
        id=TEST_USER_ID
    )
    with TestClient(
        main.app,
        headers={"Authorization": f"Bearer {TEST_ACCESS_TOKEN}"},
    ) as test_client:
        yield test_client
    if previous_override is None:
        main.app.dependency_overrides.pop(require_user, None)
    else:
        main.app.dependency_overrides[require_user] = previous_override


def _png_bytes() -> bytes:
    image = Image.new("RGB", (4, 4), color=(100, 150, 100))
    payload = io.BytesIO()
    image.save(payload, format="PNG")
    return payload.getvalue()


def test_detect_returns_typed_detection_records(client, monkeypatch) -> None:
    expected = {
        "provider": "local",
        "ingredients": ["tomato"],
        "detections": [
            {
                "ingredient": "tomato",
                "confidence": 0.91,
                "source": "coco_detector",
                "category": "produce",
                "box": {
                    "ymin": 0.1,
                    "xmin": 0.2,
                    "ymax": 0.8,
                    "xmax": 0.9,
                },
            }
        ],
    }
    monkeypatch.setattr(main, "detect_image", lambda *_args: expected)

    response = client.post(
        "/detect",
        files={"file": ("fridge.png", _png_bytes(), "image/png")},
    )

    assert response.status_code == 200
    assert response.json() == expected


def test_detect_rejects_empty_and_oversized_uploads(client) -> None:
    empty = client.post(
        "/detect",
        files={"file": ("empty.png", b"", "image/png")},
    )
    oversized = client.post(
        "/detect",
        files={
            "file": (
                "large.png",
                b"x" * (main.MAX_IMAGE_BYTES + 1),
                "image/png",
            )
        },
    )

    assert empty.status_code == 400
    assert oversized.status_code == 413


def test_detect_rejects_unreadable_image(client) -> None:
    response = client.post(
        "/detect",
        files={"file": ("not-an-image.png", b"not an image", "image/png")},
    )

    assert response.status_code == 400
    assert "could not be opened" in response.json()["detail"]


def test_recipe_matching_returns_rank_and_scaled_nutrition(client) -> None:
    response = client.post(
        "/recipes",
        json={
            "ingredients": ["eggs", "spinach", "tomato", "cheddar cheese"],
            "servings": 2,
            "assume_staples": False,
            "min_match": 1.0,
            "limit": 5,
        },
    )

    assert response.status_code == 200
    payload = response.json()
    omelet = next(item for item in payload["items"] if item["id"] == "R001")
    assert payload["total"] >= 1
    assert omelet["match_score"] == 1.0
    assert omelet["missing_ingredients"] == []
    assert omelet["nutrition"]["total"]["calories_kcal"] == (
        omelet["nutrition"]["per_serving"]["calories_kcal"] * 2
    )


def test_catalog_search_filters_and_paginates(client) -> None:
    response = client.get(
        "/recipes",
        params={"search": "tomato", "limit": 2, "offset": 0},
    )

    assert response.status_code == 200
    payload = response.json()
    assert len(payload["items"]) <= 2
    assert payload["total"] >= len(payload["items"])
    assert all(
        "tomato" in recipe["name"].casefold()
        or any("tomato" in ingredient.casefold() for ingredient in recipe["ingredients"])
        for recipe in payload["items"]
    )


def test_recipe_detail_returns_404_for_unknown_identifier(client) -> None:
    response = client.get("/recipes/not-a-recipe")

    assert response.status_code == 404
    assert response.json()["detail"] == "Recipe not found."
