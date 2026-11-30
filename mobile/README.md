# Ingredia Mobile

The mobile client uses Expo Router, TypeScript strict mode, bundled Geist fonts,
and the FastAPI service in the repository's `api/` folder.

## Install

```powershell
cd mobile
npm install
```

## Configure the API

Copy the example environment file and replace the example address with the
development computer's LAN IPv4 address:

```powershell
Copy-Item .env.example .env
notepad .env
```

Set `EXPO_PUBLIC_API_URL` to the API's LAN URL, such as
`http://192.168.1.25:8000`. Also set `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_KEY` to the development project's URL and publishable
key. The phone and computer must be on the same network. The API server must
listen on `0.0.0.0` and the computer firewall must allow connections to port
8000.

Start the backend from the repository root in another terminal:

```powershell
python -m uvicorn api.main:app --env-file .env --reload --host 0.0.0.0 --port 8000
```

## Run in Expo Go

```powershell
cd mobile
npm start -- --lan
```

Install **Expo Go** on the phone, scan the QR code from the terminal, and open
the app. Confirm that the five tabs appear. On Find, take or choose a fridge
photo, review the detected ingredient chips, edit the list, and tap **Find
recipes**. A recipe's missing ingredients are added to your account shopping
list.

On the phone, allow camera or photo-library access when prompted. If the
permissions are denied, enable them in the device settings and retry.

For network troubleshooting, open `http://<computer-LAN-IP>:8000/docs` in the
phone's browser first. Expo Go's native requests do not use browser CORS, but
the backend has configurable CORS origins for Expo web.

## Checks

```powershell
npm run typecheck
npx expo install --check
```

The mobile app is strict TypeScript and uses Expo Router's typed-route
generation.

## Quick Start with `start-dev.ps1`

From the repository root, run `.\start-dev.ps1` to automatically update `EXPO_PUBLIC_API_URL` in `mobile\.env`, start `uvicorn` with your Supabase and Gemini keys, and launch `npx expo start -c`.

## Recent Mobile Updates

- **Mobile-only**: Removed web scripts/config from `package.json` and `app.json`.
- **Scanned item chips**: Fixed `flexShrink: 1` layout so ingredient names render properly inside wrapped chips.
- **Detection preview modal**: Tap the scanned photo thumbnail on the Find tab to view bounding boxes (green `>= 90%`, yellow `< 90%`) with compact, non-overlapping labels.
- **Find recipes UX**: Search bar, category filters, 10-per-page pagination, and a bottom-up sliding recipe detail sheet with macro bars, ingredient breakdown, and step-by-step instructions.
- **Keyboard & Input**: `ScreenFrame` now wraps all tabs and auth screens in `KeyboardAvoidingView`, and manual ingredient entry enforces food-only & specificity validation (`ingredientSpecificity.ts`).
