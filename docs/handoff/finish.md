# Mobile finish handoff

## Status

- Working branch: `feat/all-features`.
- Mobile API requests now use one helper that reads `EXPO_PUBLIC_API_URL`,
  attaches the Supabase session token, maps errors, and routes expired sessions
  back to login.
- Find, Catalog, Saved, List, and Settings use the account-scoped data store.
  Recipe matching uses the servings preference, and scan results are persisted
  to the signed-in user's scan history.
- No production project or service-role key was used.

## Validation

- `npx tsc --noEmit` in `mobile/`: passed.
- `npx expo install --check` in `mobile/`: passed.
- `python -m pytest -q tests/test_api_auth.py`: 9 passed.
- `python -m pytest -q tests`: 59 passed; only the two previously identified
  Streamlit tests failed:
  - `test_model_failure_shows_manual_fallback_without_fake_no_detection`
  - `test_streamlit_sample_manual_entry_and_recipe_controls`
- The running API on port 8001 returned `/docs` 200, `/health` 404, and
  unauthenticated `GET /recipes` 401. Expo's Metro status endpoint returned
  200 over the LAN.
- Port 8000 was already occupied. Its `/recipes` returned 200 without a token,
  so it was left untouched; use the current API on port 8001.

## Supabase

- Previously approved migrations were applied to the confirmed dev project
  `rwhikdprkjviaxqqeaui`: yes.
- Read-only policy inspection confirmed RLS policies on `scans`,
  `saved_recipes`, `shopping_items`, and `user_settings` scope rows to
  `auth.uid() = user_id`. Two-account data isolation was not exercised; doing
  so requires test accounts and writes that were not approved for this task.
- `delete-account` Edge Function deployed: no. Its previous deployment attempt
  was blocked because the Supabase CLI was not authenticated. The delete
  account button cannot be considered verified until the function is deployed.
- The prior security advisor warning was that leaked-password protection is
  disabled.

## Environment

Variable names were checked only; values were not read or recorded.

- Root `.env`: `SUPABASE_URL` and `GEMINI_API_KEY` are present;
  `SUPABASE_PUBLISHABLE_KEY` and `CORS_ORIGINS` are missing.
- `mobile/.env`: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY`, and
  `EXPO_PUBLIC_API_URL` are present. The old API variable name was renamed
  locally, and the API URL points to this computer's LAN address on port 8001.
- Environment values were not inspected, so confirm the Supabase URL values
  point to the dev project before running the app.
- Authenticated API calls will not work until the root
  `SUPABASE_PUBLISHABLE_KEY` is set to the dev project's publishable key.
  Do not use a service-role key. `CORS_ORIGINS` is needed for Expo web; native
  Expo Go requests do not use browser CORS.
- Placeholder-only examples are in the root and mobile `.env.example` files.

## Run on your phone

The current LAN IPv4 is `192.168.4.25`. The phone and computer must use the
same Wi-Fi network. Install Expo Go, then scan the Expo QR code or enter
`exp://192.168.4.25:8083` in Expo Go.

After adding the missing API key to the root `.env`, start the API from the
repository root:

```powershell
cd C:\Users\Jaden\Ingrediav2
.\.venv\Scripts\python.exe -m uvicorn api.main:app --env-file .env --host 0.0.0.0 --port 8001
```

In another PowerShell window, start Expo:

```powershell
cd C:\Users\Jaden\Ingrediav2\mobile
npx expo start --lan --port 8083
```

The API URL for the mobile environment is
`http://192.168.4.25:8001`. If Windows Firewall blocks phone access, run this
from an elevated PowerShell window to allow the API only on private networks:

```powershell
New-NetFirewallRule -DisplayName "Ingredia API 8001" -Direction Inbound -Protocol TCP -LocalPort 8001 -RemoteAddress LocalSubnet -Profile Private -Action Allow
```

## Phone test checklist

- **Authentication:** sign up with an 8+ character password containing a
  digit; confirm email; sign in; request and complete a password reset; sign
  out; verify unauthenticated users are sent to login instead of tabs.
- **Find:** take a photo and choose a photo; edit and remove detected
  ingredients; add ingredients manually; request recipe matches; check scan
  history is saved; add missing ingredients to the List tab.
- **Catalog:** search; try category, prep-time, protein, and calorie filters;
  open a recipe; save and unsave it.
- **Saved:** open a saved recipe, then remove it from Saved.
- **List:** add, edit, check, uncheck, delete, and clear checked items; verify
  Find's missing ingredients appear here.
- **Settings:** change servings, units, dietary preferences, and confidence;
  clear account data; sign out. Test delete account only after the Edge
  Function is deployed.

Email confirmation and password reset depend on the dev project's email
provider. The physical-device flows, camera/photo permissions, email delivery,
and two-account RLS isolation remain unverified in this environment.
