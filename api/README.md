# Ingredia API

FastAPI exposes the existing Ingredia image detection and recipe-matching logic
for the Expo mobile client. It does not persist favorites or shopping-list data.

## Install

From the repository root, activate the project's Python environment and install
the requirements:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

For CPU-only PyTorch wheels, follow the extra-index URL noted at the top of
`requirements.txt`.

## Configure and run

Optionally set `GEMINI_API_KEY` in the repository-root `.env` file to enable
cloud image detection. Without it, `/detect` uses the existing local detector.

Run the API from the repository root:

```powershell
python -m uvicorn api.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive API documentation is available at `http://localhost:8000/docs`.
`CORS_ORIGINS` accepts a comma-separated list of origins; by default it permits
Expo web development at `http://localhost:8081`, `http://127.0.0.1:8081`,
`http://localhost:8082`, and `http://127.0.0.1:8082`. Native Expo Go requests
are not restricted by browser CORS.

For Expo Go on a physical phone, set the mobile app's API base URL to the
development computer's LAN address, for example
`http://192.168.1.25:8000`. Keep the computer and phone on the same network and
allow inbound connections to port 8000 through the computer's firewall.

## Routes

- `POST /detect` accepts a JPG or PNG as multipart field `file` and an optional
  `confidence_threshold` form field. Images are limited to 10 MB.
- `POST /recipes` accepts ingredients, servings, pantry-staple behavior,
  minimum match score, and result limit.
- `GET /recipes` supports search, category, prep-time, protein, and calorie
  filters, plus `limit` and `offset`.
- `GET /recipes/{recipe_id}` returns recipe details and instructions.

## Verify

```powershell
python -m pytest -q tests/test_api.py
python -m pytest -q tests
```

Quick catalog check:

```powershell
curl.exe "http://localhost:8000/recipes?search=tomato&limit=5"
```

Quick image-detection check:

```powershell
curl.exe -X POST "http://localhost:8000/detect" `
  -F "file=@data/raw/sample_produce.png"
```
