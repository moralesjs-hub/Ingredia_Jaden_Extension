# Ingredia

<div align="center">
  <img src="assets/ingredia_logo.png" width="140" alt="Ingredia Logo">
  <p><strong>Good food starts with what you have.</strong></p>
</div>

Ingredia is an AI-powered mobile recipe app that identifies ingredients from kitchen and refrigerator photos and recommends recipes based on what you already have.

## Origin & This Version

Ingredia originally started as a **CSCI 270: Applied AI** group project at the **College of Charleston** (Snovi Patel, Jaden Morales, Philip Pagana, Amelia West).

This extended version (**[Ingredia_Jaden_Extenstion](https://github.com/moralesjs-hub/Ingredia_Jaden_Extenstion)**) was independently developed by **Jaden Morales**, transforming the project into a mobile-only Expo app with major upgrades to AI detection, backend integration, and UI/UX.

## Key Features

- **3-Strip Tiled AI Detection (`src/cloud_vision.py`)**: Splits fridge photos into 3 overlapping horizontal strips and scans them in parallel with `gemini-3.5-flash-lite` (`max_dimension=1600`, `15s` timeout), reading product labels/brands and preserving specific names (e.g., `orange juice`, `ketchup`, `ranch dressing`). Uses 3 API requests per new scan (0 for cached photos) and automatically falls back to local PyTorch models (Faster R-CNN / MobileNetV3-Small) if Gemini is unavailable or rate-limited.
- **Interactive Detection Preview**: Tap the scanned photo thumbnail on the **Find** tab to inspect color-coded bounding boxes (green `>= 90%`, yellow `< 90%`) with compact, non-overlapping labels.
- **Smart Recipe Matching & Filtering**: Search matched recipes, filter by prioritized categories (`All`, `Low Calorie`, `High Protein`, `Breakfast`, `Dinner`, `American`, `Italian`, `Asian`) sorted by match % and nutrition, and browse 10 recipes per page.
- **Bottom-Up Recipe Detail Sheet**: Tap any recipe card to view prep time, a proportional macro bar (`kcal`, Protein, Carbs, Fat), **What you have** vs. **What you need**, and step-by-step instructions.
- **Authentication (Implemented by Jaden Morales)**: Full **Supabase Auth** flow (sign up, sign in, email confirmation, password reset, and JWT-verified backend routes) with Row-Level Security (RLS) protecting each user's saved recipes, shopping list, and settings.
- **Saved Recipes, Shopping List & UX**: Synced heart/save buttons across tabs, light haptic feedback, `KeyboardAvoidingView` across all screens, condensed scrollable ingredient chips, and food-only/specificity validation for manual ingredient entry.

## Tech Stack

- **Mobile**: Expo / React Native (Expo Router, TypeScript)
- **Backend**: FastAPI + Uvicorn (`api/main.py`)
- **AI Vision**: Google Gemini (`gemini-3.5-flash-lite`) with PyTorch fallback
- **Auth & Database**: Supabase

## How to Run (Mobile via Expo Go)

1. **Install Python dependencies** (from the repo root):
   ```powershell
   pip install -r requirements.txt
   pip install eval_type_backport   # required on Python 3.9
   ```

2. **Install mobile dependencies**:
   ```powershell
   cd mobile
   npm install
   cd ..
   ```

3. **Configure `mobile/.env`** with your Supabase project credentials:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
   EXPO_PUBLIC_SUPABASE_KEY=your_supabase_anon_key
   ```
   *(Run the SQL files in `supabase/migrations/` in your Supabase SQL Editor if setting up a fresh database.)*

4. **Launch backend + Expo** from the repo root:
   ```powershell
   .\start-dev.ps1
   ```
   This auto-detects your local Wi-Fi IP, updates `EXPO_PUBLIC_API_URL` in `mobile/.env`, prompts for `GEMINI_API_KEY` if not set, starts `uvicorn api.main:app --host 0.0.0.0 --port 8000`, and launches `npx expo start -c`. Scan the QR code in **Expo Go** (Android) or **Camera** (iOS) on the same Wi-Fi network.

## Testing

```powershell
pytest
```
