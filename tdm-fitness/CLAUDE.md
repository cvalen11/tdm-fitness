# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

TDM Fitness is a self-hosted workout, cardio, body-weight, food and peptide dose tracker for a handful of people, each with a completely separate account. The stack is an Express + Drizzle (Postgres) backend in `backend/` and a React + Vite + Tailwind SPA in `frontend/`. It is deployed as one Docker container plus Postgres, on a low-resource home server (4GB RAM, Celeron), so the resource limits in `docker-compose.yml` are deliberate. The UI is mobile-first (bottom nav, used from a phone on home wifi).

## Commands

Backend (run in `backend/`; needs `backend/.env` with `DATABASE_URL` and `PORT`, see `backend/.env.example`):
- `npm run dev`: run with `tsx watch` on :4000
- `npm run build`: `tsc` to `dist/`
- `npm run db:generate`: generate a SQL migration from `src/db/schema.ts` (drizzle-kit)
- `npm run db:migrate`: apply migrations
- `npm test`: checks that users can't reach each other's data. Needs an empty scratch Postgres; the commands are at the top of `test/isolation.test.ts`.

Frontend (run in `frontend/`):
- `npm run dev`: Vite on :5173, which proxies `/api` to `localhost:4000`
- `npm run build`: `tsc -b && vite build`. This is the only type check for the frontend.

Full stack (run in the repo root `tdm-fitness/`; needs `.env` from `.env.example`):
- `docker compose up --build`
- Never run `docker compose down -v`: the `pgdata` volume holds all real data.
- HTTPS (needed for live barcode scanning on a phone, since the camera requires HTTPS) comes from **Caddy** (`https` service in `docker-compose.yml`, config inline under `configs:`). It serves `https://${HTTPS_HOST}:4443`, default `192.168.1.88`, with a certificate from its own local CA (`tls internal`), so it works on home wifi and over OpenVPN. A phone must install the root certificate once, from the page at `http://<server>:4080`. The CA lives in the `caddy_data` volume; losing it means reinstalling the root on every phone. `default_sni` is required because clients send no SNI when connecting to an IP. The login is meant for home wifi and VPN use; don't expose the app to the internet without reviewing that first.

Deploy to the home server (Portainer stack `tdm-fitness` on 192.168.1.88, from the repo root `tdm-fitness/`):
- `.\deploy.ps1`: builds the image on this PC, backs up the DB to `~/tdm-backups` on the server (newest 10 kept), ships the image plus `docker-compose.yml` to `~/tdm-deploy`, recreates only the app (and the Caddy `https` container if its config changed), and waits for it to report healthy. Use `-SkipBackup` to skip the backup.
- `.\deploy.ps1 -Rollback`: restores the previously deployed image (`tdm-fitness-app:previous`). It does not undo migrations. Images from before accounts (migration `0007_accounts`) can't save anything to a newer database, and have no login, so going back that far also means restoring a backup from before it.
- It needs SSH key access as `immichuser`, who is in the docker group. The stack's env (`POSTGRES_*`, `GEMINI_API_KEY`, optionally `PHOTOS_PER_DAY`) lives in `~/tdm-deploy/stack.env` on the server.
- Portainer's Git stack builds from GitHub `main`, so push before (or after) deploying, or a Portainer "Pull and redeploy" will roll the code back.

There is no linter or ESLint config, and the isolation test above is the only test. Use `npm run build` in each package to type-check.

## Architecture

**Production serving.** `backend/Dockerfile` is a multi-stage build that compiles the frontend and the backend, then copies `frontend/dist` into `./public` next to the backend's `dist/`. Express serves `public/` statically, and any non-`/api` path falls back to `index.html` so React Router works. Postgres is not published to the host.

**Container boot.** `docker-entrypoint.sh` runs `dist/db/migrate.js`, then `dist/index.js`. `tsc` does not copy `.sql` files, so the Dockerfile copies `src/db/migrations` into `dist/db/migrations` by hand. `migrate.ts` resolves the migrations folder relative to its own file so it works from both `src/` (tsx) and `dist/`.

**Accounts** (`lib/auth.ts`, `routes/auth.ts`, `routes/users.ts`; frontend `components/AuthGate.tsx`, `lib/user.ts`, `pages/SignIn.tsx`, `UseLink.tsx`, `People.tsx`, `ChangePassword.tsx`):
- **Every query must be limited to `req.user.id`.** Tables with a `user_id` filter on it directly. `workout_exercises`, `sets`, `peptide_vials` and `peptide_doses` have none and use the conditions in `lib/ownership.ts`. Ids taken from a request body (an exercise, food or vial) need checking too. Someone else's row answers 404, as if it didn't exist. Add every new route to `test/isolation.test.ts`, which fails on routes it doesn't try.
- `index.ts` mounts `/api/auth` before `requireUser` and everything else after it, so a new router is protected by default. `/api/users` is also behind `requireAdmin`.
- The owner is user 1 (`is_admin`). Migration `0007_accounts` gave them everything logged before accounts existed. While their `password_hash` is null the site shows a setup page to whoever opens it. If the owner forgets their password, bring that page back with `docker exec tdm-fitness-db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "update users set password_hash = null where is_admin"'` and use it straight away.
- Being the owner only allows inviting, resetting passwords and removing accounts. No route shows them anyone's data.
- Others join through one-time links (`account_links`, `/join#<token>`; 7 days for invites, 1 day for password resets). Usernames are stored lowercase.
- A login is a random token in an HttpOnly cookie, hashed in `logins` ("session" already means a workout here), for 90 days from last use. The cookie has a different name over HTTPS because browsers share cookies between ports.
- Each account has its own exercise library, starting from `lib/starterExercises.ts`.

**Data model** (`backend/src/db/schema.ts`): `workouts` → `workout_exercises` (ordered join, cascade on workout delete) → `sets` (one row per set). `exercises` are a DB-backed library with an `is_active` soft-retire flag; the join uses `onDelete: restrict` so an exercise with history cannot be hard-deleted. `weight_entries` is independent of workouts. `workout_type` is a Postgres enum: `Push | Pull | Legs | Upper`, shared by workouts and exercises. `Upper` is a workout type only: an Upper workout uses Push + Pull exercises (and Push defaults followed by Pull defaults); exercises are never `Upper` (frontend type `ExerciseType`).
- Starting a workout (`POST /api/workouts` with `useDefaults: true`) adds the type's default exercises (`exercises.is_default`, ordered by `default_order`, editable via the Library star). Each copies the last session's sets (weights only), and `workout_exercises.notes` is pre-filled with last session's reps.
- `workouts.finished_at` null means the workout is **open**. Only one is open at a time: `POST /api/workouts` with `useDefaults` returns the open one for the same type and day (200), and otherwise closes other open workouts, deleting any with nothing logged. `POST /:id/finish` closes it. Imported and older workouts have `finished_at = created_at`, so no duration is shown for them.
- A **session** (`loadSessions()` in `lib/history.ts`) is a workout with at least one logged set. All counts, streaks and milestones use sessions, never raw workouts.
- `app_settings` has one row per user (weekly goal, rest seconds with 0 = off, bar weight), read with `loadSettings(userId)`.
- `sets.reps` is nullable: null means "pre-filled, not done yet". Any stats, volume, PR or "last session" code must filter with `loggedSets()` / `pickLastSession()` from `lib/analytics.ts`.
- Drizzle `numeric` columns (`sets.weight`, `weight_entries.weight`) come back as **strings**. Routes convert them with `Number(...)` on read and `String(...)` on write.
- The backend is ESM (`"type": "module"`, `NodeNext`), so relative imports must use the `.js` extension.

**API** (`backend/src/index.ts` mounts the routers under `/api`): `auth`, `users`, `exercises`, `workouts` (also nested routes for workout-exercises and sets), `weight`, `stats` (dashboard, progress, progressions, per-activity cardio, year in review, PRs, per-exercise history), `cardio`, `settings`, `nutrition`, `peptides`, and `import`. `GET /workouts/:id/summary` builds the finish page. There is no CORS: the app and API share an origin, and Vite proxies in dev. Validation is done by hand inside each route with the helpers in `lib/validate.ts`; errors are returned as `{ error: string }`, which `frontend/src/lib/api.ts` turns into an `ApiError`.

**Cardio** (`routes/cardio.ts` at `/api/cardio`, `lib/cardio.ts`; frontend `lib/cardio.ts`, `components/CardioSheet.tsx`, `CardioCard.tsx`): optional one-row sessions in `cardio_sessions`, logged from the Workout page and listed among past workouts. They are deliberately not workouts or sessions, so they never touch "up next", the weekly goal, streaks, milestones or workout counts.
- Only the time is required. Which details an activity has is set by `ACTIVITIES` in the backend's `lib/cardio.ts` (others are dropped on save); the frontend's `ACTIVITIES` holds the matching form labels, so add a new activity in both, plus the `Activity` type.
- `distance` is in miles, except meters for rowing and yards per sprint for sprints.
- Each activity lists its metrics best-first; the first with data is its headline. Sprint times are only compared at the same distance and elliptical speed at the same resistance (the most common one).

**Progressions** (`GET /api/stats/progressions`, `lib/progressions.ts`; frontend `pages/Progressions.tsx`, `pages/CardioDetail.tsx`, `components/ProgressPanel.tsx`): first vs latest for every lift and cardio activity ever logged. Lifts use estimated 1RM, or reps when only ever done with bodyweight. A gap of 4+ weeks is a break and never counts as being stalled. The status rules are in `summarizeSeries()` and explained at the bottom of the page; keep the two in step. `ProgressPanel` (chart with records) is shared by the exercise and cardio pages. The `/progress` page is a different thing: "Streaks & milestones".

**CSV import** (`routes/csvImport.ts`) is two-phase for both weight and workouts: `POST /preview` validates rows and flags likely duplicates without writing, then `POST /commit` writes. Workout CSV columns are `date, workout_type, exercise, set_number, weight, reps, notes`. Exercise names must already exist in the library (matched case-insensitively). Rows are grouped by date + type into workouts, then by exercise.

**Analytics** (`backend/src/lib/analytics.ts`) are deliberately simple and transparent: Epley 1RM, volume = weight × reps, and a "next target" hint based on the last top set. Streaks, milestones and "up next" (`lib/progress.ts`) are plain counting rules computed on read, not stored. Keep them that way rather than adding "smart" algorithms.

**Frontend.** Pages live in `src/pages/` and are routed in `App.tsx`. All HTTP goes through the typed `api` object in `src/lib/api.ts`, with shared response types in `src/lib/types.ts`; keep these in step with the backend's response shapes. On the workout page, field edits autosave through `useSaves` (`src/lib/useSaves.ts`), which keeps failed saves for retry, marks their boxes red and holds "Finish Workout" until they reach the server; don't call `api.update*` there directly. The page registers `setLeaveGuard` (`src/lib/leaveGuard.ts`) so the bottom nav also waits for those saves. Every dialog uses `useDialog` (`src/lib/useDialog.ts`) for focus and Escape. The rest timer's end time is in localStorage (`src/lib/rest.ts`); the screen wake lock needs HTTPS. Icons and the web manifest live in `frontend/static` (Vite `publicDir`), because `public/` is git- and docker-ignored. Charts use Recharts, which Vite splits into its own chunk along with a vendor chunk.

**Nutrition** (`routes/nutrition.ts` at `/api/nutrition`, `lib/nutrition.ts`, `lib/openFoodFacts.ts`; frontend `pages/Food.tsx`, `components/nutrition/`):
- `foods` store facts **per serving**; `serving_grams` is optional, and without it a food can only be logged in servings. `fiber`/`sugar` null = unknown.
- `food_entries` snapshot the food name and scaled facts when logged. Editing an entry's amount rescales its own snapshot, never re-reading the food, so editing or deleting a food doesn't change past days (`food_id` is set null on delete).
- `saved_meals` / `saved_meal_items` snapshot facts the same way, and logging one copies its items into `food_entries`. "Just calories" entries (`POST /entries/quick`) have no `food_id`.
- `nutrition_goals` has one row per user. A barcode is unique per user.
- **Photo estimates** (`lib/mealPhoto.ts`, `POST /photo`; frontend `PlatePhoto.tsx`, `lib/mealPhoto.ts`): the phone shrinks the photo to a JPEG, the server passes it to Google Gemini (Interactions API, plain `fetch`; `MODELS` lists free models tried in turn) and returns low/likely/high ranges per item. The photo is never stored. Plate totals are the summed lows and summed highs, worked out in the browser so they follow unticked items and corrected grams. `POST /entries/estimated` logs the likely numbers as entries without a `food_id`, by weight (`unit = "g"`, `servings = 1`), so changing the grams later rescales them. Needs `GEMINI_API_KEY` (optional; the rest of the app works without it). Everyone shares that key, so each person gets `PHOTOS_PER_DAY` (default 10) estimates a day, counted in `photo_usage`; failed ones aren't counted. Everything in this app must stay free to run: use only free-tier models, and the key's Google project must have no billing account. Keep the API timeout under a minute, since phones drop a silent request after that.
- Open Food Facts is only called server-side, with a generic User-Agent: v2 product API for barcodes, `search.openfoodfacts.org` for name search. Results come back as unsaved `FoodDraft`s that the user reviews in `FoodForm` before saving. Barcode lookup checks saved foods first, including UPC/EAN leading-zero variants.
- Barcode scanning is **live** (`components/nutrition/LiveScanner.tsx`: `getUserMedia` plus a frame loop; a code must be read in 2 frames in a row to be accepted). Phones only allow the camera on HTTPS, so over plain `http://<ip>:4000` the Scan tab falls back to taking a photo (`readBarcodeFromPhoto`). Decoding uses `BarcodeDetector` when present, otherwise a lazily imported `@zxing/browser` (iOS Safari has no `BarcodeDetector`).
- `/trend` takes `end` (and `/api/stats/dashboard` takes `today`) from the client so "today" is the phone's local date, not the container's UTC.
- Migration `0003_nutrition` drops leftover tables and enum types from an older, removed nutrition system before creating the new ones.

**Peptides** (`routes/peptides.ts` at `/api/peptides`, `lib/peptides.ts`; frontend `pages/Peptides.tsx`, `pages/PeptideCalculator.tsx`, `lib/peptides.ts`, `components/peptides/`):
- `peptides` (usual dose, schedule) → `peptide_vials` → `peptide_doses`. The newest vial of a peptide is the one in use; starting a new one is just inserting a row.
- A vial's `components` is a JSON list of `{ name, mg }`: one entry for a single peptide, several for a blend. `peptides.dose_mg` always counts the whole blend; "only peptide X" in the calculator is converted before saving.
- Doses store **units** (1/100 mL, U-100 syringe), the amount physically drawn. The mg are derived from the vial on read, so correcting a vial's strength or water corrects its past doses' mg.
- Units left = water × 100 − logged doses − `untracked_units`. The last one absorbs a manual correction of "units left" (already used before tracking, spilled) and can be negative.
- Schedules (`planDoses()`) are computed on read: "every N days" counts from the last dose taken, chosen weekdays are fixed. Nothing before `start_date` is due or missed, so changing a schedule moves `start_date` to today.
- `/peptides` and `/peptides/calendar` take `today` from the client, like the other date-based routes.
- The exercise Library has no tab; it's linked from the Workout page, which also lists past workouts (`components/PastWorkouts.tsx`; `/history` redirects there).
