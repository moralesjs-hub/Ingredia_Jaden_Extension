"""Typed request and response models for the Ingredia HTTP API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class APIRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")


class BoundingBoxResponse(BaseModel):
    ymin: float = Field(ge=0.0, le=1.0)
    xmin: float = Field(ge=0.0, le=1.0)
    ymax: float = Field(ge=0.0, le=1.0)
    xmax: float = Field(ge=0.0, le=1.0)


class DetectionResponse(BaseModel):
    ingredient: str
    confidence: float = Field(ge=0.0, le=1.0)
    source: str
    category: str
    box: BoundingBoxResponse | None


class DetectResponse(BaseModel):
    provider: Literal["cloud", "local"]
    ingredients: list[str]
    detections: list[DetectionResponse]


class RecipeRequest(APIRequest):
    ingredients: list[str] = Field(min_length=1)
    servings: int = Field(default=1, ge=1, le=12)
    assume_staples: bool = True
    min_match: float = Field(default=0.0, ge=0.0, le=1.0)
    limit: int = Field(default=12, ge=1, le=50)


class NutritionValues(BaseModel):
    calories_kcal: float | None
    protein_g: float | None
    carbs_g: float | None
    fat_g: float | None


class RecipeNutrition(BaseModel):
    per_serving: NutritionValues
    total: NutritionValues


class RecipeCatalogItem(BaseModel):
    id: str
    name: str
    category: str
    ingredients: list[str]
    prep_time_minutes: float | None
    nutrition_per_serving: NutritionValues


class RecipeDetail(RecipeCatalogItem):
    instructions: list[str]


class SubstitutionResponse(BaseModel):
    required: str
    substitute: str


class RecipeMatch(RecipeDetail):
    match_score: float = Field(ge=0.0, le=1.0)
    matched_ingredients: list[str]
    missing_ingredients: list[str]
    substitutions_used: list[SubstitutionResponse]
    servings: int
    nutrition: RecipeNutrition


class RecipeMatchListResponse(BaseModel):
    items: list[RecipeMatch]
    total: int
    ingredients: list[str]
    servings: int


class RecipeCatalogResponse(BaseModel):
    items: list[RecipeCatalogItem]
    total: int
    limit: int
    offset: int
