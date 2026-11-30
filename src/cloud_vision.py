"""Cloud-based computer vision and ingredient detection service using multimodal AI."""

from __future__ import annotations

import io
import logging
import os
import time
from collections import OrderedDict
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from typing import Any, Literal

from dotenv import load_dotenv
from PIL import Image, ImageColor, ImageDraw, ImageFont, ImageOps
from pydantic import BaseModel, Field

from src.utils import RECIPE_INGREDIENTS, normalize_ingredient, normalize_ingredients

# Load environment configuration
ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=ENV_PATH)

logger = logging.getLogger("fridgeapp.vision")
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(
        logging.Formatter("[%(asctime)s] [%(levelname)s] [FridgeApp.Vision] %(message)s")
    )
    logger.addHandler(handler)
    logger.setLevel(logging.INFO)

# Category color map for visualization
CATEGORY_COLORS = {
    "produce": "#2ecc71",     # Emerald green
    "dairy": "#3498db",       # Blue
    "protein": "#e74c3c",     # Coral red
    "condiment": "#f39c12",   # Orange
    "beverage": "#9b59b6",    # Purple
    "pantry": "#1abc9c",      # Turquoise
    "leftover": "#e67e22",    # Amber
    "other": "#95a5a6",       # Gray
}


class BoundingBox(BaseModel):
    """Normalized bounding box coordinates (0.0 to 1.0)."""

    ymin: float = Field(ge=0.0, le=1.0)
    xmin: float = Field(ge=0.0, le=1.0)
    ymax: float = Field(ge=0.0, le=1.0)
    xmax: float = Field(ge=0.0, le=1.0)

    def to_pixel_box(self, width: int, height: int) -> tuple[int, int, int, int]:
        """Convert normalized coordinates to absolute pixel box (left, top, right, bottom)."""
        left = int(self.xmin * width)
        top = int(self.ymin * height)
        right = int(self.xmax * width)
        bottom = int(self.ymax * height)
        return left, top, max(right, left + 1), max(bottom, top + 1)


class RawDetection(BaseModel):
    """Raw entity detected by the multimodal cloud model."""

    name: str = Field(
        description="Canonical ingredient name from the allowed recipe vocabulary.",
    )
    confidence: float = Field(description="Detection confidence score between 0.0 and 1.0")
    category: Literal[
        "produce", "dairy", "protein", "condiment", "beverage", "pantry", "leftover", "other"
    ] = Field(description="Ingredient category.")
    box_2d: list[int] = Field(
        description="2D bounding box [ymin, xmin, ymax, xmax] normalized on a 0 to 1000 integer scale.",
    )


class DetectionSchema(BaseModel):
    """Root structured output schema for the cloud vision model."""

    ingredients: list[RawDetection] = Field(
        description="List of distinct visible ingredients detected in the image.",
    )


@dataclass
class DetectedEntity:
    """Refined food entity with canonical naming and bounding coordinates."""

    name: str
    normalized_name: str
    confidence: float
    category: str
    box: BoundingBox | None

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "normalized_name": self.normalized_name,
            "confidence": round(self.confidence, 4),
            "category": self.category,
            "box": self.box.model_dump() if self.box else None,
        }


@dataclass
class VisionAnalysisResult:
    """Full outcome of cloud vision analysis."""

    success: bool
    provider: str
    model: str
    latency_ms: float
    entities: list[DetectedEntity]
    unique_ingredients: list[str]
    annotated_image: Image.Image | None = None
    error: str | None = None


class CloudVisionService:
    """Production-grade cloud vision service powered by Google Gemini multimodal API."""

    PRIMARY_MODELS = [
        "gemini-3.5-flash-lite",
    ]
    CACHE_SIZE = 128
    REQUEST_ATTEMPTS = 2

    def __init__(self, api_key: str | None = None) -> None:
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        self._client: Any = None
        self._cache: OrderedDict[str, tuple[str, list[DetectedEntity]]] = OrderedDict()

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client
        if not self.api_key:
            raise ValueError(
                "GEMINI_API_KEY is not configured. Add it to your .env file or environment variables."
            )
        try:
            from google import genai
            from google.genai import types
            self._client = genai.Client(
                api_key=self.api_key,
                http_options=types.HttpOptions(timeout=15000),
            )
            return self._client
        except Exception as exc:
            logger.error("Failed to initialize Google GenAI client: %s", exc)
            raise RuntimeError(f"Could not initialize Cloud Vision Client: {exc}") from exc

    @staticmethod
    def preprocess_image(
        source: bytes | str | Path | Image.Image,
        max_dimension: int = 1600,
    ) -> tuple[Image.Image, bytes]:
        """Validate, normalize orientation, and optimize image payload for cloud processing."""
        try:
            if isinstance(source, Image.Image):
                img = source
            elif isinstance(source, (str, Path)):
                img = Image.open(source)
            else:
                img = Image.open(io.BytesIO(source))

            # Transpose according to EXIF orientation
            img = ImageOps.exif_transpose(img) or img
            if img.mode not in ("RGB", "L"):
                img = img.convert("RGB")
            elif img.mode == "L":
                img = img.convert("RGB")

            # Maintain aspect ratio thumbnailing
            if max(img.size) > max_dimension:
                img.thumbnail((max_dimension, max_dimension), Image.Resampling.LANCZOS)

            buf = io.BytesIO()
            img.save(buf, format="JPEG", quality=78, optimize=True)
            compressed_bytes = buf.getvalue()
            return img, compressed_bytes
        except Exception as exc:
            raise ValueError(f"Invalid or unreadable image payload: {exc}") from exc

    def detect_ingredients(
        self,
        image_input: bytes | str | Path | Image.Image,
        confidence_threshold: float = 0.20,
        annotate: bool = True,
    ) -> VisionAnalysisResult:
        """Analyze a refrigerator/produce image and extract grounded ingredients with bounding boxes."""
        start_time = time.perf_counter()
        if not 0.0 <= confidence_threshold <= 1.0:
            raise ValueError("confidence_threshold must be between 0 and 1.")
        img, compressed_bytes = self.preprocess_image(image_input)
        digest = sha256(compressed_bytes).hexdigest()

        cached = self._cache.get(digest)
        if cached is not None:
            logger.info("Serving cloud vision result from memory cache (digest=%s...)", digest[:8])
            self._cache.move_to_end(digest)
            model_name, cached_entities = cached
            copied_entities = [
                entity
                for entity in cached_entities
                if entity.confidence >= confidence_threshold
            ]
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return VisionAnalysisResult(
                success=True,
                provider="Google Gemini Multimodal Cloud Vision",
                model=model_name,
                latency_ms=round(elapsed_ms, 2),
                entities=copied_entities,
                unique_ingredients=normalize_ingredients(
                    [entity.normalized_name for entity in copied_entities]
                ),
                annotated_image=self.annotate_image(img, copied_entities) if annotate else None,
            )

        client = self._get_client()

        prompt = (
            "Scan the entire kitchen/fridge photo systematically—top to bottom, left to right, "
            "including every shelf, door bin, drawer, and background item. "
            "Identify ALL visible or partially visible food ingredients, produce, dairy, meats, "
            "and recognizable bottled/jarred condiments whose label or contents are visible. "
            "Do not identify empty packaging, utensils, or prepared dishes, and do not hallucinate "
            "items that are not visually evidenced. "
            "Actively read text, brand names, and product labels on bottles, cartons, jars, and packages "
            "together with their visual appearance (color, shape) to identify the exact product. "
            "Name each item specifically as what it actually is (e.g. 'orange juice', 'ketchup', 'ranch dressing', "
            "'milk', 'eggs'). NEVER collapse a prepared/bottled product into a raw ingredient or generic category "
            "(for example, do NOT call orange juice 'orange', do NOT call ketchup 'tomato', and do NOT call ranch 'condiment'). "
            "Prefer matching canonical names from this list only when it is an exact match: "
            f"{', '.join(sorted(RECIPE_INGREDIENTS))}. "
            "Return each distinct canonical ingredient once, with a realistic confidence score (0.0-1.0) "
            "reflecting visual certainty, a tight [ymin, xmin, ymax, xmax] box on a 0-1000 scale, "
            "and one category from the schema."
        )

        from concurrent.futures import ThreadPoolExecutor
        from google.genai import types

        w, h = img.size
        strips = [
            (0.0, 0.42),
            (0.30, 0.72),
            (0.58, 1.0),
        ]

        def _scan_strip(bounds: tuple[float, float]) -> list[RawDetection]:
            y0_frac, y1_frac = bounds
            crop = img.crop((0, int(y0_frac * h), w, int(y1_frac * h)))
            crop_buf = io.BytesIO()
            crop.save(crop_buf, format="JPEG", quality=82, optimize=True)
            crop_bytes = crop_buf.getvalue()

            response = client.models.generate_content(
                model=model_name,
                contents=[
                    types.Part.from_bytes(data=crop_bytes, mime_type="image/jpeg"),
                    prompt,
                ],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=DetectionSchema,
                    temperature=0.1,
                ),
            )
            parsed = DetectionSchema.model_validate_json(response.text)
            remapped: list[RawDetection] = []
            span = y1_frac - y0_frac
            for det in parsed.ingredients:
                if len(det.box_2d) == 4:
                    ymin, xmin, ymax, xmax = det.box_2d
                    full_ymin = max(0, min(1000, int((y0_frac + (ymin / 1000.0) * span) * 1000)))
                    full_ymax = max(0, min(1000, int((y0_frac + (ymax / 1000.0) * span) * 1000)))
                    remapped.append(
                        RawDetection(
                            name=det.name,
                            confidence=det.confidence,
                            category=det.category,
                            box_2d=[full_ymin, xmin, full_ymax, xmax],
                        )
                    )
                else:
                    remapped.append(det)
            return remapped

        last_error = None
        model_name = self.PRIMARY_MODELS[0]
        for attempt in range(self.REQUEST_ATTEMPTS):
            try:
                logger.info(
                    "Dispatching 3-strip tiled scan to cloud vision model %s (attempt %d/%d)",
                    model_name,
                    attempt + 1,
                    self.REQUEST_ATTEMPTS,
                )
                with ThreadPoolExecutor(max_workers=3) as pool:
                    strip_results = list(pool.map(_scan_strip, strips))
                combined_raw = [det for group in strip_results for det in group]
                all_entities = self._process_raw_detections(
                    combined_raw,
                    confidence_threshold=0.0,
                )
                entities = [
                    entity
                    for entity in all_entities
                    if entity.confidence >= confidence_threshold
                ]

                annotated = self.annotate_image(img, entities) if annotate else None
                elapsed_ms = (time.perf_counter() - start_time) * 1000.0
                unique_ings = normalize_ingredients([e.normalized_name for e in entities])

                result = VisionAnalysisResult(
                    success=True,
                    provider="Google Gemini Multimodal Cloud Vision",
                    model=model_name,
                    latency_ms=round(elapsed_ms, 2),
                    entities=entities,
                    unique_ingredients=unique_ings,
                    annotated_image=annotated,
                )

                self._cache[digest] = (model_name, all_entities)
                self._cache.move_to_end(digest)
                while len(self._cache) > self.CACHE_SIZE:
                    self._cache.popitem(last=False)
                logger.info(
                    "Cloud vision successfully identified %d items (%d unique) in %.1f ms",
                    len(entities),
                    len(unique_ings),
                    elapsed_ms,
                )
                return result
            except Exception as exc:
                last_error = exc
                logger.warning(
                    "Cloud vision attempt %d failed with model %s: %s",
                    attempt + 1,
                    model_name,
                    exc,
                )
                if attempt + 1 >= self.REQUEST_ATTEMPTS or not self._is_retryable(exc):
                    break
                time.sleep(0.25 * (2 ** attempt))

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0
        error_msg = f"Cloud vision failed after {self.REQUEST_ATTEMPTS} attempt(s). Last error: {last_error}"
        logger.error(error_msg)
        return VisionAnalysisResult(
            success=False,
            provider="Google Gemini Multimodal Cloud Vision",
            model="failed",
            latency_ms=round(elapsed_ms, 2),
            entities=[],
            unique_ingredients=[],
            error=str(last_error),
        )

    @staticmethod
    def _is_retryable(error: Exception) -> bool:
        """Retry only transient transport and free-tier throttling failures."""
        response = getattr(error, "response", None)
        codes = (
            getattr(error, "code", None),
            getattr(error, "status_code", None),
            getattr(response, "status_code", None),
        )
        for code in codes:
            try:
                if int(code) in {408, 429, 500, 502, 503, 504}:
                    return True
            except (TypeError, ValueError):
                continue
        message = str(error).casefold()
        return any(
            marker in message
            for marker in (
                "resource_exhausted",
                "unavailable",
                "service unavailable",
                "connection reset",
                "connection error",
                "temporarily unavailable",
            )
        )

    @staticmethod
    def _process_raw_detections(
        raw_items: list[RawDetection],
        confidence_threshold: float,
    ) -> list[DetectedEntity]:
        """Convert raw detections to normalized entities with normalized bounding boxes."""
        best_by_ingredient: dict[str, DetectedEntity] = {}
        for item in raw_items:
            if item.confidence < confidence_threshold:
                continue

            normalized = normalize_ingredient(item.name)
            if not normalized:
                continue

            bbox = None
            if item.box_2d and len(item.box_2d) == 4:
                ymin, xmin, ymax, xmax = [v / 1000.0 for v in item.box_2d]
                # Clamp coordinates safely between 0.0 and 1.0
                ymin = max(0.0, min(1.0, ymin))
                xmin = max(0.0, min(1.0, xmin))
                ymax = max(0.0, min(1.0, ymax))
                xmax = max(0.0, min(1.0, xmax))
                if ymax > ymin and xmax > xmin:
                    bbox = BoundingBox(ymin=ymin, xmin=xmin, ymax=ymax, xmax=xmax)

            entity = DetectedEntity(
                name=normalized,
                normalized_name=normalized,
                confidence=item.confidence,
                category=item.category.lower(),
                box=bbox,
            )
            previous = best_by_ingredient.get(normalized)
            if previous is None or entity.confidence > previous.confidence:
                best_by_ingredient[normalized] = entity
        return sorted(
            best_by_ingredient.values(),
            key=lambda entity: entity.confidence,
            reverse=True,
        )

    @staticmethod
    def annotate_image(
        image: Image.Image,
        entities: list[DetectedEntity],
    ) -> Image.Image:
        """Render sharp color-coded bounding boxes and label badges onto the image."""
        annotated = image.copy().convert("RGBA")
        overlay = Image.new("RGBA", annotated.size, (255, 255, 255, 0))
        draw_overlay = ImageDraw.Draw(overlay)
        draw = ImageDraw.Draw(annotated)

        width, height = annotated.size

        # Try to load a clean truetype font, fallback to default
        try:
            font = ImageFont.truetype("arial.ttf", size=max(12, int(height * 0.022)))
        except OSError:
            font = ImageFont.load_default()

        for entity in entities:
            if not entity.box:
                continue
            color_hex = CATEGORY_COLORS.get(entity.category, CATEGORY_COLORS["other"])
            color_rgb = ImageColor.getrgb(color_hex)
            left, top, right, bottom = entity.box.to_pixel_box(width, height)

            # Draw translucent fill on overlay
            fill_color = (*color_rgb, 40)
            draw_overlay.rectangle([left, top, right, bottom], fill=fill_color)

            # Draw thick bounding outline
            draw.rectangle([left, top, right, bottom], outline=color_hex, width=3)

            # Prepare badge text
            label_text = f"{entity.normalized_name} {entity.confidence:.0%}"

            # Calculate text dimensions
            if hasattr(font, "getbbox"):
                bbox = font.getbbox(label_text)
                t_width = bbox[2] - bbox[0]
                t_height = bbox[3] - bbox[1]
            else:
                t_width, t_height = 80, 16

            badge_padding = 4
            badge_left = left
            badge_top = max(0, top - t_height - (badge_padding * 2))
            badge_right = badge_left + t_width + (badge_padding * 2)
            badge_bottom = badge_top + t_height + (badge_padding * 2)

            # Draw label badge background
            draw.rectangle([badge_left, badge_top, badge_right, badge_bottom], fill=color_hex)
            # Draw label text in white
            draw.text(
                (badge_left + badge_padding, badge_top + badge_padding),
                label_text,
                fill="white",
                font=font,
            )

        # Composite translucent overlay onto main image
        final_image = Image.alpha_composite(annotated, overlay).convert("RGB")
        return final_image
