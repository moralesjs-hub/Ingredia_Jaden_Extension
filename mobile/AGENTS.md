# Ingredia – Agent Instructions

Ingredia is a monorepo:

- `mobile/`: Expo / React Native app (this file's main scope)
- `api/`: FastAPI backend (`/detect`, `/recipes`, `/recipes/{id}`)
- `src/`, `train/`, `tests/`: Python detection, recipe engine, training, pytest
- `src/app.py` and `src/views/`: legacy Streamlit UI. **Out of scope. Do not edit.**
- `supabase/`: database migrations and RLS policies
- `docs/handoff/`: per-agent handoff notes
- `reports/`: QA reports

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `mobile/package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Run from `mobile/`. Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint (requires ESLint config; if missing, report it, don't add it unless you own config)
npx tsc --noEmit            # typecheck (also: npm run typecheck)
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Python (from repo root):

```bash
python -m pytest -q tests
uvicorn api.main:app --host 0.0.0.0 --port 8000
```

Run lint and typecheck before declaring any task done. Do not claim a task is complete if either fails.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `mobile/app/` (NOT `src/app/`). Every file there is a screen, and `_layout.tsx` files define navigators.
- Current tabs are in `mobile/app/(tabs)/`: `index.tsx` (Find), `catalog.tsx`, `saved.tsx`, `list.tsx`, `settings.tsx`.
- Keep non-route code (components, hooks, utils, API clients, storage) in `mobile/src/`, never inside `mobile/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Code conventions

- TypeScript strict mode. No `any` unless unavoidable and commented.
- Use the shared components in `mobile/src/components/` and the tokens in `mobile/src/theme.ts`. Do not create duplicate buttons, text, or screen frames.
- Feature code goes in `mobile/src/features/<feature>/`.
- All user data (scans, saved recipes, shopping list, settings) goes through `useDataStore()` from `mobile/src/data/store.ts`. Never call AsyncStorage or Supabase directly from screens.
- Every screen needs loading, error, empty, and offline states, and must respect safe areas and small screens.
- Never hardcode API URLs or keys. Use `EXPO_PUBLIC_*` env variables, and only for non-secret values (Supabase URL and publishable key, API base URL).
- Never put a Gemini key, Supabase service-role key, or any secret in the mobile app.

## Multi-agent rules

Several agents may work in parallel, each in its own git worktree and branch. These rules apply to all of them.

1. Edit ONLY the files in your assigned ownership list. Everything else is read-only, even to fix a bug or type error.
2. If you need a change outside your area, do not make it. Append it to `docs/handoff/<your-agent>-needs.md` (what, which file, why), and continue with a mock or stub.
3. Shared files are read-only unless you own them: `mobile/src/theme.ts`, `mobile/src/components/*`, `api/schemas.py`, `src/recipe_engine.py`, `mobile/src/data/store.ts` signatures.
4. Do not change the exported signatures of `mobile/src/data/store.ts`. Other agents code against them.
5. Add dependencies only with `npx expo install <pkg>`, and list each one in your handoff file. Do not hand-edit `package.json`, `package-lock.json`, or `app.json` otherwise.
6. Commit only to your own branch. Never merge, rebase onto, or read-depend on another agent's in-progress branch.
7. Never commit secrets or `.env` files.
8. Finish by writing `docs/handoff/<your-agent>.md`: what you built, files changed, dependencies added, how to test, and known gaps.

### Ownership map

| Area | Owner |
|---|---|
| `(tabs)/index.tsx`, `mobile/src/features/find/**`, detection code in `src/` (`cloud_vision.py`, `detector.py`, `vision_model.py`, `ingredient_classifier.py`), `train/**`, `api/detect_service.py` | Find agent |
| `(tabs)/catalog.tsx`, `saved.tsx`, `list.tsx`, `settings.tsx`, `mobile/src/features/{catalog,saved,list,settings}/**` | Features agent |
| `mobile/app/_layout.tsx`, `(tabs)/_layout.tsx`, `mobile/app/(auth)/**`, `mobile/src/auth/**`, `mobile/src/data/**`, `mobile/src/lib/supabase.ts`, `supabase/**`, `api/main.py`, `api/auth.py` | Auth agent |
| `reports/**` (read-only on all code) | QA agent |

## Auth and security

- Every screen outside `mobile/app/(auth)/` requires a signed-in session. There is no guest mode.
- Passwords: minimum 8 characters, at least one digit. Enforce on the client and on the server.
- Email must be verified before a user can sign in.
- Every user-data table has Row Level Security so users only access rows where `auth.uid() = user_id`.
- The API verifies the Supabase JWT on every non-public endpoint.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- For anything touching secrets, session storage, or auth, prefer the documented Supabase + Expo approach over custom code.