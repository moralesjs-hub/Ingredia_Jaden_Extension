"""Evaluate ingredient-level precision and recall on a labeled vision manifest."""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image

from src.detector import FoodDetector
from train.dataset import load_training_manifest

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MANIFEST = ROOT / "data" / "raw" / "annotations.example.json"


def evaluate(manifest_path: Path, confidence_threshold: float) -> tuple[int, int, int, int]:
    records = load_training_manifest(manifest_path)
    if not records:
        raise ValueError(f"No labeled images found in {manifest_path}.")

    detector = FoodDetector()
    true_positives = 0
    false_positives = 0
    false_negatives = 0

    for record in records:
        if not record.image_path.is_file():
            raise FileNotFoundError(f"Evaluation image not found: {record.image_path}")
        with Image.open(record.image_path) as source:
            image = source.convert("RGB")
        result = detector.detect(
            image,
            confidence_threshold=confidence_threshold,
            annotate=False,
            scan_shelves=True,
        )
        unavailable_models = [
            f"{name}: {error}"
            for name, error in detector.model_errors.items()
            if error
        ]
        if result.error or unavailable_models:
            raise RuntimeError(
                f"Detection failed for {record.image_path.name}: "
                f"{result.error or '; '.join(unavailable_models)}"
            )

        expected = set(record.ingredients)
        predicted = set(result.unique_ingredients)
        tp = len(expected & predicted)
        fp = len(predicted - expected)
        fn = len(expected - predicted)
        true_positives += tp
        false_positives += fp
        false_negatives += fn
        print(
            f"{record.image_path.name}: TP={tp} FP={fp} FN={fn} "
            f"expected={sorted(expected)} predicted={sorted(predicted)}"
        )

    precision = (
        true_positives / (true_positives + false_positives)
        if true_positives + false_positives
        else 0.0
    )
    recall = (
        true_positives / (true_positives + false_negatives)
        if true_positives + false_negatives
        else 0.0
    )
    print(
        f"Micro precision={precision:.4f} recall={recall:.4f} "
        f"TP={true_positives} FP={false_positives} FN={false_negatives} "
        f"images={len(records)}"
    )
    return true_positives, false_positives, false_negatives, len(records)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--manifest",
        type=Path,
        default=DEFAULT_MANIFEST,
        help="Labeled JSON manifest (defaults to the sample annotations).",
    )
    parser.add_argument(
        "--confidence-threshold",
        type=float,
        default=0.15,
        help="Minimum confidence passed to the detector.",
    )
    args = parser.parse_args()
    if not 0.0 < args.confidence_threshold <= 1.0:
        parser.error("--confidence-threshold must be greater than 0 and at most 1.")

    try:
        evaluate(args.manifest, args.confidence_threshold)
    except (FileNotFoundError, ValueError, RuntimeError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
