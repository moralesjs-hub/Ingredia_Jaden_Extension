"""Adapters from HTTP requests to Ingredia's existing Python logic."""

from __future__ import annotations

import io
from functools import lru_cache
from pathlib import Path
from typing import Any

from PIL import Image, UnidentifiedImageError

from src.cloud_vision import CloudVisionService
from src.detector import FoodDetector
from src.nutrition import estimate_nutrition
from src.recipe_engine import RecipeMatcher
from src.utils import normalize_ingredients

ROOT = Path(__file__).resolve().parents[1]
RECIPE_PATH = ROOT / "data" / "processed" / "recipes.csv"
SUPPORTED_IMAGE_FORMATS = {"JPEG", "PNG"}


@lru_cache(maxsize=1)
def get_detector() -> FoodDetector:
    return FoodDetector()


@lru_cache(maxsize=1)
def get_cloud_vision() -> CloudVisionService:
    return CloudVisionService()


@lru_cache(maxsize=4)
def _cached_recipe_matcher(file_mtime: float) -> RecipeMatcher:
    del file_mtime
    return RecipeMatcher(RECIPE_PATH)


def get_recipe_matcher() -> RecipeMatcher:
    """Reload the catalog cache when its file is replaced or updated."""
    mtime = RECIPE_PATH.stat().st_mtime if RECIPE_PATH.is_file() else 0.0
    return _cached_recipe_matcher(mtime)


def _decode_image(image_bytes: bytes) -> Image.Image:
    try:
        with Image.open(io.BytesIO(image_bytes)) as image:
            if image.format not in SUPPORTED_IMAGE_FORMATS:
                raise ValueError("Upload a JPG or PNG image.")
            return image.convert("RGB")
    except (
        OSError,
        UnidentifiedImageError,
        Image.DecompressionBombError,
    ) as exc:
        raise ValueError("This image could not be opened. Try a valid JPG or PNG.") from exc


def detect_image(
    image_bytes: bytes,
    confidence_threshold: float,
) -> dict[str, Any]:
    """Prefer cloud detection when configured, then fall back to local models."""
    image = _decode_image(image_bytes)
    cloud = get_cloud_vision()

    if cloud.api_key:
        cloud_result = cloud.detect_ingredients(
            image,
            confidence_threshold=confidence_threshold,
            annotate=False,
        )
        if cloud_result.success:
            detections = [
                {
                    "ingredient": entity.normalized_name,
                    "confidence": entity.confidence,
                    "source": "cloud_vision",
                    "category": entity.category,
                    "box": (
                        entity.box.model_dump()
                        if entity.box is not None
                        else None
                    ),
                }
                for entity in cloud_result.entities
            ]
            return {
                "provider": "cloud",
                "ingredients": normalize_ingredients(
                    [item["ingredient"] for item in detections]
                ),
                "detections": detections,
            }

    local_result = get_detector().detect(
        image,
        confidence_threshold=confidence_threshold,
        annotate=False,
        scan_shelves=True,
    )
    if local_result.error and not local_result.entities:
        raise RuntimeError(local_result.error)

    detections = [entity.to_dict() for entity in local_result.entities]
    return {
        "provider": "local",
        "ingredients": local_result.unique_ingredients,
        "detections": detections,
    }


def nutrition_values(recipe: dict[str, Any], servings: int = 1) -> dict[str, float | None]:
    """Return nutrition values in the API's stable field names."""
    scaled = estimate_nutrition(recipe, servings)
    return {
        "calories_kcal": scaled["calories_per_serving"],
        "protein_g": scaled["protein_g"],
        "carbs_g": scaled["carbs_g"],
        "fat_g": scaled["fat_g"],
    }


def recipe_catalog_item(recipe: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": recipe["id"],
        "name": recipe["name"],
        "category": recipe["category"],
        "ingredients": recipe["ingredients"],
        "prep_time_minutes": recipe["prep_time"],
        "nutrition_per_serving": nutrition_values(recipe),
    }


def recipe_detail(recipe: dict[str, Any]) -> dict[str, Any]:
    return {
        **recipe_catalog_item(recipe),
        "instructions": recipe["instructions"],
    }


def recipe_match(recipe: dict[str, Any], servings: int) -> dict[str, Any]:
    return {
        **recipe_detail(recipe),
        "match_score": recipe["match_score"],
        "matched_ingredients": recipe["matched_ingredients"],
        "missing_ingredients": recipe["missing_ingredients"],
        "substitutions_used": recipe["substitutions_used"],
        "servings": servings,
        "nutrition": {
            "per_serving": nutrition_values(recipe),
            "total": nutrition_values(recipe, servings),
        },
    }


def filter_catalog(
    recipes: list[dict[str, Any]],
    *,
    search: str | None,
    category: str | None,
    max_prep_time: float | None,
    min_protein_g: float | None,
    max_calories_per_serving: float | None,
) -> list[dict[str, Any]]:
    """Apply the catalog's search and filter controls to recipe records."""
    filtered = recipes
    query = search.strip().casefold() if search else ""
    if query:
        filtered = [
            recipe
            for recipe in filtered
            if query in recipe["name"].casefold()
            or query in recipe["category"].casefold()
            or any(query in item.casefold() for item in recipe["ingredients"])
        ]

    if category and category.casefold() != "all":
        wanted = category.casefold()
        if wanted == "quick meals":
            filtered = [
                recipe
                for recipe in filtered
                if recipe["category"].casefold() == wanted
                or (
                    recipe["prep_time"] is not None
                    and recipe["prep_time"] <= 20
                )
            ]
        elif wanted == "high protein":
            filtered = [
                recipe
                for recipe in filtered
                if (recipe["protein_g"] or 0) >= 25
            ]
        elif wanted == "low calorie":
            filtered = [
                recipe
                for recipe in filtered
                if recipe["calories_per_serving"] is not None
                and recipe["calories_per_serving"] <= 350
            ]
        else:
            filtered = [
                recipe
                for recipe in filtered
                if recipe["category"].casefold() == wanted
            ]

    if max_prep_time is not None:
        filtered = [
            recipe
            for recipe in filtered
            if recipe["prep_time"] is not None
            and recipe["prep_time"] <= max_prep_time
        ]
    if min_protein_g is not None:
        filtered = [
            recipe
            for recipe in filtered
            if (recipe["protein_g"] or 0) >= min_protein_g
        ]
    if max_calories_per_serving is not None:
        filtered = [
            recipe
            for recipe in filtered
            if recipe["calories_per_serving"] is not None
            and recipe["calories_per_serving"] <= max_calories_per_serving
        ]

    return sorted(filtered, key=lambda recipe: recipe["name"].casefold())
