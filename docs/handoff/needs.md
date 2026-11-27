# Consolidated follow-up needs

## Features

- Add `clearLocalData(): Promise<void>` to the `DataStore` contract and implementations in `mobile/src/data/store.ts`.
- Settings currently clears saved recipes, shopping items, and preferences but cannot remove scan history.
- The UI discloses that scan history remains until this operation exists.

## Authentication and accounts

- `mobile/app/(tabs)/settings.tsx` is owned by the Features area.
- Add the in-app sign-out and account-deletion confirmation UI there.
- Call `useAuth().signOut()` and `useAuth().deleteAccount()` from the settings screen.
- The auth hook and server function are already available.

## API tests

- `tests/test_api.py` and a new `tests/test_api_auth.py` are outside the Auth agent's ownership area.
- Add an authenticated test dependency/header to existing API contract tests because target endpoints now require Supabase authentication.
- Add focused tests for missing, malformed, and expired bearer tokens.
- Add focused tests for successful `getUser` validation.
- The API/Auth owner should align the test client with the new authentication contract or provide an appropriate test override.
