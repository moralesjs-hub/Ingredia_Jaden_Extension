# Auth and accounts handoff

## Built

- Added Supabase email/password sign-up, sign-in, sign-out, confirmation resend,
  password reset, and verification/recovery deep-link handling.
- Added Expo Router protected tabs and delayed splash dismissal until fonts and
  the restored Supabase session are ready.
- Added native encrypted Supabase session storage (AES-CTR session in
  AsyncStorage; random key in SecureStore). Web uses AsyncStorage because
  SecureStore is not supported there.
- Replaced the local data-store implementation with RLS-backed Supabase
  operations without changing the exported `DataStore` or `useDataStore()`
  signatures. Shopping-list replacement is transactional via an invoker RPC.
- Added the user-data schema/RLS migration and a server-side account deletion
  Edge Function. Neither the migration nor function was applied/deployed.
- Added Supabase Auth `getUser` bearer-token verification to `/detect`,
  `/recipes` and `/recipes/{id}`, explicit CORS headers, and a per-process limit
  of 10 detection requests per user per minute.

## Files changed

- `mobile/app/_layout.tsx`
- `mobile/app/(auth)/**`
- `mobile/src/auth/**`
- `mobile/src/data/store.ts`
- `mobile/src/lib/supabase.ts`
- `mobile/src/lib/aes-js.d.ts`
- `mobile/app.json` (Expo installer added the SecureStore config plugin)
- `mobile/package.json`, `mobile/package-lock.json`
- `api/main.py`, `api/auth.py`
- `supabase/migrations/20261127000000_user_data_rls.sql`
- `supabase/functions/delete-account/index.ts`
- `docs/handoff/auth-accounts-needs.md`

## Dependencies added

Installed with `npx expo install`: `@supabase/supabase-js`, `expo-secure-store`,
`aes-js`, and `react-native-get-random-values`.

## Validation

- `npx tsc --noEmit` in `mobile/`: passed.
- Focused password validator cases: passed.
- Mocked bearer-token validation checks: passed.
- `python -m py_compile api\main.py api\auth.py`: passed.
- `python -m pytest -q tests`: existing API contract tests fail because they
  send no bearer token; add auth fixtures as listed in
  `auth-accounts-needs.md`.
- `npx expo lint` was not run because no ESLint configuration is present.

## Manual steps before use

1. In the **development Supabase project**, enable email/password auth and keep
   email confirmation enabled. Set the dashboard password minimum to 8
   characters and require at least one digit.
2. In Authentication URL Configuration, allow `ingredia://callback` (or the
   `ingredia://**` scheme pattern). Add the exact development redirect URL
   returned by `Linking.createURL('callback')` when using Expo Go/tunneling.
   Keep the confirmation email template's confirmation URL so Supabase honors
   the `emailRedirectTo` provided by the app.
3. Review and apply `supabase/migrations/20261127000000_user_data_rls.sql` to
   the **development project only**. It creates the four user tables, RLS,
   grants/indexes, and the atomic shopping replacement function. This agent
   did not apply it through MCP or otherwise.
4. Configure mobile public environment values: `EXPO_PUBLIC_SUPABASE_URL`,
   `EXPO_PUBLIC_SUPABASE_KEY` (the Supabase publishable key), and
   `EXPO_PUBLIC_API_URL`. The existing Expo environment names are used.
5. Configure the API server with `SUPABASE_URL`,
   `SUPABASE_PUBLISHABLE_KEY`, and an explicit `CORS_ORIGINS` list including
   deployed web origins. Do not configure a service-role key in the API.
6. Deploy `supabase/functions/delete-account/index.ts` to the development
   project (`supabase functions deploy delete-account`). Ensure the Edge
   Function has `SUPABASE_URL`, a publishable/anon key, and the project
   `SUPABASE_SERVICE_ROLE_KEY` in server-side function secrets. The service key
   is used only inside the function and must never be put in the app.
   Configure `CORS_ORIGINS` for the deployed web app if account deletion is
   used on web.
7. Complete the Settings UI integration identified in
   `auth-accounts-needs.md` so users can invoke sign-out and confirm account
   deletion in-app.

## Known gaps

- The Settings route is owned by the Features agent and was not changed here;
  the auth hook exports `signOut()` and `deleteAccount()` for its integration.
- API auth-specific pytest cases and authenticated fixtures for existing API
  tests are outside this agent's owned paths; see `auth-accounts-needs.md`.
- The detection rate limit is in-memory per API process. Multi-worker or
  multi-instance deployments need a shared rate-limit backend for a global cap.
- SecureStore is unavailable on web, so the web storage adapter persists the
  Supabase session through AsyncStorage without the native encryption layer.
