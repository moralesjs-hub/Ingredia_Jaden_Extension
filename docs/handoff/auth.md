# Auth agent follow-up handoff

- Added `DataStore.clearLocalData(): Promise<void>` to the contract and both
  storage implementations. The local store uses user-scoped AsyncStorage keys,
  removes that user's scans, saved recipes, and shopping data, and resets their
  settings to defaults. The Supabase store calls a zero-argument
  `SECURITY INVOKER` function that removes only rows for `auth.uid()`; a
  missing settings row reads back as defaults. This does not delete the auth
  account.
- Added the `clear_user_data()` function in
  `supabase/migrations/20261127010000_clear_user_data.sql`. Apply it after the
  existing user-data migration in the development project.
- Updated `tests/test_api.py` to use a fixture that overrides the FastAPI
  `require_user` dependency with a stable test user and sends
  `Authorization: Bearer test-access-token` on each API request.
- Added `tests/test_api_auth.py` to test missing/malformed headers, expired and
  invalid-signature tokens, and successful user validation. `httpx.get` is
  mocked in token tests, so there is no network access or real project key.
- Run `python -m pytest -q tests` from the repository root.
- Validation: all 13 API/auth tests pass. The full suite reports 56 passed,
  2 failed, and 1 skipped; the two failures are the known out-of-scope
  Streamlit tests in `tests/test_fridgeapp.py`.
