# Find-tab agent handoff

## Built

- Switched cloud detection to the stable `gemini-3.5-flash-lite` model, documented as the fastest Gemini model with free API-tier availability. The live model was not latency-benchmarked in this environment.
- Reduced the Gemini HTTP timeout to the SDK's 10-second minimum, limited transient retries to one with backoff, and retained the existing cloud-first/local-fallback API flow.
- Resized and JPEG-compressed uploads on-device; the backend also downsizes and compresses inputs. Added a bounded, image-hash LRU cache that reapplies confidence thresholds and creates annotations per request.
- Constrained cloud output to the current recipe ingredient vocabulary, tightened the structured response schema and prompt, and deduplicated canonical detections by confidence.
- Restricted local classification output to catalog ingredients, raised the ImageNet-only confidence floor, removed unreliable COCO prepared-dish mappings, and made missing segmentation dependencies produce an explicit detector error.
- Added direct ingredient correction to the Find tab and persisted successful scans only with `useDataStore().addScan(...)`. The detect client accepts an optional access token.
- Added an image-level precision/recall evaluator and documented its use.

## Files changed

- `mobile/app/(tabs)/index.tsx`
- `mobile/src/api/client.ts`
- `mobile/package.json` and `mobile/package-lock.json` (Expo installer)
- `src/cloud_vision.py`
- `src/detector.py`
- `src/vision_model.py`
- `src/utils.py`
- `train/evaluate_detection.py`
- `train/README.md`
- `tests/test_detection_pipeline.py`

## Dependencies

- Added `expo-image-manipulator` (`~58.0.16`) with `npx expo install expo-image-manipulator`.
- No Python dependencies added.

## Evaluation and testing

- User-provided baseline: about 23.6 seconds for the sample image, with 4 results / 2 unique ingredients.
- Precision/recall before and after: **not measurable** here. Before changes, the local evaluation attempt stopped because SciPy was unavailable; after changes, `python -m train.evaluate_detection --manifest data/raw/annotations.example.json` reports that Torch and SciPy are unavailable. The three sample images and example labels are illustrative, not a held-out accuracy set.
- Gemini timing: not measured; there was no controlled per-model timing run. The selected model is based on current model documentation, not a measured latency claim.
- `python -m pytest -q tests/test_detection_pipeline.py tests/test_detector_and_engine.py`: **31 passed**.
- `npx tsc --noEmit`: **passed** on the final run.
- The full Python suite has API tests returning 401 under the concurrent auth changes; see [find-needs.md](./find-needs.md).
- No ESLint configuration was present, so `npx expo lint` was not run.

## Known gaps

- A representative independently labeled held-out dataset and installed local inference dependencies are required to report meaningful local metrics.
- Measure Gemini model response times and quality with a controlled set of photos before claiming the under-8-second target is achieved.
- Backend auth remains outside Find ownership; the client only supports an optional bearer token.
