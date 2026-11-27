"""Focused tests for cloud detection filtering and ingredient vocabulary."""

from __future__ import annotations

import hashlib
from pathlib import Path

from PIL import Image

from src.cloud_vision import (
    BoundingBox,
    CloudVisionService,
    DetectedEntity,
    RawDetection,
)
from src.recipe_engine import RecipeMatcher
from src.utils import RECIPE_INGREDIENTS, ingredient_from_label

ROOT = Path(__file__).resolve().parents[1]
RECIPES_CSV = ROOT / "data" / "processed" / "recipes.csv"


def test_recipe_ingredient_allowlist_matches_catalog() -> None:
    matcher = RecipeMatcher(RECIPES_CSV)
    catalog_ingredients = {
        ingredient
        for recipe in matcher.recipes
        for ingredient in recipe["ingredients"]
    }

    assert RECIPE_INGREDIENTS == catalog_ingredients


def test_cloud_response_schema_enumerates_recipe_ingredients() -> None:
    schema = RawDetection.model_json_schema()

    assert set(schema["properties"]["name"]["enum"]) == RECIPE_INGREDIENTS


def test_cloud_retry_policy_only_retries_transient_failures() -> None:
    class ApiFailure(Exception):
        def __init__(self, code: int) -> None:
            super().__init__("request failed")
            self.code = code

    assert CloudVisionService._is_retryable(ApiFailure(429))
    assert CloudVisionService._is_retryable(ApiFailure(503))
    assert not CloudVisionService._is_retryable(ApiFailure(400))
    assert not CloudVisionService._is_retryable(TimeoutError("request timed out"))


def test_cloud_detections_are_vocabulary_limited_and_deduplicated() -> None:
    raw = [
        RawDetection(
            name="Roma tomato",
            confidence=0.72,
            category="produce",
            box_2d=[100, 100, 500, 500],
        ),
        RawDetection(
            name="tomato",
            confidence=0.94,
            category="produce",
            box_2d=[110, 110, 510, 510],
        ),
        RawDetection(
            name="milk carton",
            confidence=0.99,
            category="dairy",
            box_2d=[100, 100, 500, 500],
        ),
        RawDetection(
            name="paper towel",
            confidence=0.99,
            category="other",
            box_2d=[100, 100, 500, 500],
        ),
    ]

    entities = CloudVisionService._process_raw_detections(raw, confidence_threshold=0.2)

    assert len(entities) == 1
    assert entities[0].normalized_name == "tomato"
    assert entities[0].confidence == 0.94


def test_cloud_cache_respects_threshold_and_annotation_option() -> None:
    service = CloudVisionService(api_key="not-used")
    image = Image.new("RGB", (20, 20), color=(100, 120, 80))
    _, compressed = service.preprocess_image(image)
    digest = hashlib.sha256(compressed).hexdigest()
    service._cache[digest] = (
        "gemini-3.5-flash-lite",
        [
            DetectedEntity(
                name="tomato",
                normalized_name="tomato",
                confidence=0.9,
                category="produce",
                box=BoundingBox(ymin=0.1, xmin=0.1, ymax=0.8, xmax=0.8),
            ),
            DetectedEntity(
                name="broccoli",
                normalized_name="broccoli",
                confidence=0.3,
                category="produce",
                box=None,
            ),
        ],
    )

    result = service.detect_ingredients(image, confidence_threshold=0.5, annotate=True)

    assert result.success
    assert result.unique_ingredients == ["tomato"]
    assert result.annotated_image is not None


def test_preprocess_image_downscales_and_compresses() -> None:
    image = Image.new("RGB", (2400, 1200), color=(100, 120, 80))

    processed, payload = CloudVisionService.preprocess_image(image)

    assert processed.size == (1280, 640)
    assert payload.startswith(b"\xff\xd8")
    assert len(payload) < 100_000


def test_image_net_food_mapping_does_not_infer_ingredients_from_dishes() -> None:
    assert ingredient_from_label("pizza") is None
    assert ingredient_from_label("cheeseburger") is None
    assert ingredient_from_label("broccoli") == "broccoli"
