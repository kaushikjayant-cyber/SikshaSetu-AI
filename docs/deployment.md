# Deployment guide

**Status: configuration files are ready; nothing has been deployed.** Hosting accounts (Supabase, Render, Vercel) must be
created by the school or the mentor. The steps below were written but **not executed**, and the app has only been run
against SQLite locally, **not yet against Supabase/Postgres**, so test that first (step 1) before the demo day.

## 1. Database: Supabase
1. Create a project. Open *SQL editor* and run `backend/schema.sql`.
2. Copy the Postgres connection string and change the prefix to `postgresql+psycopg://` → this is `DATABASE_URL`.
3. Seed demo data from your computer, pointing at that URL (this overwrites nothing, it only inserts):
   ```powershell
   cd backend
   $env:DATABASE_URL="postgresql+psycopg://..."; $env:DEMO_PASSWORD="<choose one>"
   .\.venv\Scripts\python -m scripts.seed_demo
   .\.venv\Scripts\python -m scripts.seed_synthetic
   ```
4. Check login works and the Class overview loads. Any Postgres-specific problem will show up here.

## 2. API: Render (uses `render.yaml`)
1. New → Blueprint → select the repository. Render reads `render.yaml`.
2. Fill the variables marked "sync: false": `DATABASE_URL`, `CORS_ORIGINS` (the Vercel URL, no trailing slash), optional `GEMINI_API_KEYS` (comma-separated, extra keys are fallbacks).
   `JWT_SECRET` is generated for you. `APP_ENV=production` makes the server refuse a weak secret.
3. Open `<api-url>/health` → `{"status":"ok"}`.
4. **Free-tier caveats:** the service sleeps when idle (first request is slow, so open it a few minutes before presenting) and its disk is
   wiped on redeploy, so files uploaded through the Materials page disappear. Chunks stay in the database, so the tutor keeps working,
   but the "Open file" link would not. For permanent files use a paid disk, or commit the school PDF under `content/` and re-seed.

## 3. Frontend: Vercel
1. Import the repository, set **Root Directory = `frontend`**.
2. Environment variable: `VITE_API_URL` = the Render URL (no trailing slash). `vercel.json` already makes page refreshes work.
3. Put the Vercel URL into Render's `CORS_ORIGINS` and redeploy the API.

## 4. After deploying (do not skip)
- Log in as each role. Confirm a student opening `/teacher` is bounced.
- Change the demo password: re-run the seed with a new `DEMO_PASSWORD` on a fresh database, or update the hashes.
- Add `GEMINI_API_KEYS` only on Render (never in the frontend), then run the tutor questions in `docs/demo-script.md` again,
  because the live Gemini path has not been tested yet.
