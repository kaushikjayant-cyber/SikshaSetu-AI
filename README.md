# ShikshaSetu AI

Intelligent learning-support platform: Identify → Understand → Improve → Measure.
Day-by-day build plan: [PLAN.md](PLAN.md) · Docs: [architecture](docs/architecture.md) · [deployment](docs/deployment.md) · [handover](docs/handover.md) · [demo script](docs/demo-script.md)

## Run locally

Backend (FastAPI, SQLite by default):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
copy ..\.env.example .env        # then set JWT_SECRET to a long random string
.\.venv\Scripts\python -m scripts.seed_demo
.\.venv\Scripts\python -m scripts.seed_synthetic   # optional: synthetic histories for 3 classes (70 students) for the teacher demo
.\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

Frontend (React + Vite):

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## Demo accounts (synthetic)

`aarav` / `diya` / `kabir` (students, 10-A), and after `seed_synthetic`: `s01`–`s25` (10-A), `b01`–`b22` (10-B), `n01`–`n20` (9-A);
`teacher1` (all three classes), `teacher2` (9-A only), `admin1`. Password = `DEMO_PASSWORD` (default `demo1234`). Change it before any public demo.

## Tests

```powershell
cd backend
.\.venv\Scripts\python -m pytest -q
```

## Supabase

Run `backend/schema.sql` in the Supabase SQL editor, then set `DATABASE_URL` in `backend/.env` to the Postgres connection string (`postgresql+psycopg://...`).
