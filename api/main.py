"""FastAPI application exposing Ingredia detection and recipe endpoints."""

from __future__ import annotations

import math
import os
import threading
import time
from typing import Annotated

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from api.auth import AuthenticatedUser, require_user
from api.schemas import (
    DetectResponse,
    RecipeCatalogResponse,
    RecipeDetail,
    RecipeMatchListResponse,
    RecipeRequest,
)
from api.services import (
    detect_image,
    filter_catalog,
    get_recipe_matcher,
    recipe_catalog_item,
    recipe_detail,
    recipe_match,
)
from src.recipe_engine import RecipeDataError
from src.utils import normalize_ingredients

MAX_IMAGE_BYTES = 10 * 1024 * 1024
DETECT_RATE_LIMIT = 10
DETECT_RATE_WINDOW_SECONDS = 60.0
_detect_rate_lock = threading.Lock()
_detect_rate_buckets: dict[str, tuple[float, int]] = {}
DEFAULT_CORS_ORIGINS = (
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "http://localhost:8082",
    "http://127.0.0.1:8082",
)


def _cors_origins() -> list[str]:
    configured = os.getenv("CORS_ORIGINS")
    if configured is None:
        return list(DEFAULT_CORS_ORIGINS)
    return [origin.strip() for origin in configured.split(",") if origin.strip()]


app = FastAPI(
    title="Ingredia API",
    description="Ingredient detection and recipe matching for Ingredia clients.",
    version="1.0.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


def _enforce_detect_rate_limit(user_id: str) -> None:
    now = time.monotonic()
    with _detect_rate_lock:
        expired = [
            key
            for key, (started_at, _count) in _detect_rate_buckets.items()
            if now - started_at >= DETECT_RATE_WINDOW_SECONDS
        ]
        for key in expired:
            del _detect_rate_buckets[key]

        started_at, count = _detect_rate_buckets.get(user_id, (now, 0))
        if count >= DETECT_RATE_LIMIT:
            retry_after = max(
                1,
                math.ceil(DETECT_RATE_WINDOW_SECONDS - (now - started_at)),
            )
            raise HTTPException(
                status_code=429,
                detail="Too many detection requests. Please try again shortly.",
                headers={"Retry-After": str(retry_after)},
            )
        _detect_rate_buckets[user_id] = (started_at, count + 1)


@app.post("/detect", response_model=DetectResponse)
def detect(
    file: Annotated[UploadFile, File(description="A JPG or PNG fridge or food photo")],
    confidence_threshold: Annotated[
        float, Form(gt=0.0, le=1.0)
    ] = 0.15,
    user: AuthenticatedUser = Depends(require_user),
) -> dict:
    _enforce_detect_rate_limit(user.id)
    image_bytes = file.file.read(MAX_IMAGE_BYTES + 1)
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image must be 10 MB or smaller.")
    if not image_bytes:
        raise HTTPException(status_code=400, detail="The uploaded image is empty.")

    try:
        return detect_image(image_bytes, confidence_threshold)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/recipes", response_model=RecipeMatchListResponse)
def match_recipes(
    request: RecipeRequest,
    _user: AuthenticatedUser = Depends(require_user),
) -> dict:
    ingredients = normalize_ingredients(request.ingredients)
    if not ingredients:
        raise HTTPException(
            status_code=422,
            detail="Provide at least one supported ingredient.",
        )

    try:
        ranked = get_recipe_matcher().match(
            ingredients,
            assume_staples=request.assume_staples,
        )
    except RecipeDataError as exc:
        raise HTTPException(status_code=503, detail=f"Recipe catalog error: {exc}") from exc

    qualifying = [
        recipe for recipe in ranked
        if recipe["match_score"] >= request.min_match
    ]
    return {
        "items": [
            recipe_match(recipe, request.servings)
            for recipe in qualifying[:request.limit]
        ],
        "total": len(qualifying),
        "ingredients": ingredients,
        "servings": request.servings,
    }


@app.get("/recipes", response_model=RecipeCatalogResponse)
def list_recipes(
    search: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=80),
    max_prep_time: float | None = Query(default=None, ge=0.0),
    min_protein_g: float | None = Query(default=None, ge=0.0),
    max_calories_per_serving: float | None = Query(default=None, ge=0.0),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    _user: AuthenticatedUser = Depends(require_user),
) -> dict:
    try:
        recipes = get_recipe_matcher().recipes
    except RecipeDataError as exc:
        raise HTTPException(status_code=503, detail=f"Recipe catalog error: {exc}") from exc

    filtered = filter_catalog(
        recipes,
        search=search,
        category=category,
        max_prep_time=max_prep_time,
        min_protein_g=min_protein_g,
        max_calories_per_serving=max_calories_per_serving,
    )
    page = filtered[offset : offset + limit]
    return {
        "items": [recipe_catalog_item(recipe) for recipe in page],
        "total": len(filtered),
        "limit": limit,
        "offset": offset,
    }


@app.get("/recipes/{recipe_id}", response_model=RecipeDetail)
def get_recipe(
    recipe_id: str,
    _user: AuthenticatedUser = Depends(require_user),
) -> dict:
    try:
        recipe = next(
            (
                item
                for item in get_recipe_matcher().recipes
                if item["id"] == recipe_id
            ),
            None,
        )
    except RecipeDataError as exc:
        raise HTTPException(status_code=503, detail=f"Recipe catalog error: {exc}") from exc

    if recipe is None:
        raise HTTPException(status_code=404, detail="Recipe not found.")
    return recipe_detail(recipe)
