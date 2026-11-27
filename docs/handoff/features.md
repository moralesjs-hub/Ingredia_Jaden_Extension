# Features agent handoff

## Built

- Catalog search and API-backed category, prep-time, calorie, and protein filters, pagination, saved toggles, and a recipe detail view.
- Saved recipe listing, detail opening, and unsaving.
- Shopping-list add, edit, check off, delete, clear checked, and add recipe ingredients with case-insensitive duplicate prevention. List persistence uses `useDataStore()`.
- Settings for servings, measurement units, dietary preferences, ingredient confidence threshold, local-data clearing, sign-out confirmation, and permanent account-deletion confirmation.
- Clear-local-data calls `useDataStore().clearLocalData()` when the merged store implementation provides it, with a compatibility fallback for the existing supported store operations.
- Sign out and account deletion call the exported auth methods and redirect to `/(auth)/login` after success.
- Loading, retry/error, empty, and offline guidance states using the existing shared components and theme tokens.

## Files changed

- `mobile/app/(tabs)/catalog.tsx`
- `mobile/app/(tabs)/saved.tsx`
- `mobile/app/(tabs)/list.tsx`
- `mobile/app/(tabs)/settings.tsx`
- `mobile/src/features/catalog/RecipeCard.tsx`
- `mobile/src/features/catalog/RecipeDetailPanel.tsx`
- `docs/handoff/features.md`

## Dependencies

- None.

## How to test

- From `mobile/`, run `npx tsc --noEmit`.
- From `mobile/`, run `npx expo lint` if an ESLint configuration is present.
- Launch the Expo app with `npx expo start`, configure `EXPO_PUBLIC_API_URL`, and exercise catalog search/filters/pages, recipe details, and save actions with the API available.
- Exercise list and settings actions with network unavailable; these use the local data store.

## Known gaps

- The merged `DataStore` interface does not yet declare `clearLocalData()`, so the settings screen uses the method when available and otherwise falls back to clearing saved recipes, shopping items, and preferences. Scan-history clearing requires the auth/data owner to add the missing contract and implementation.
