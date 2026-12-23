from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401  (registers tables)
from app.core.config import settings
from app.core.db import Base, add_missing_columns, engine
from app.routers import admin, assignments, auth, catalog, classes, content, quizzes, tutor

app = FastAPI(title="ShikshaSetu AI API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Local dev convenience: create tables if they don't exist (SQLite or a fresh DB).
# On Supabase, run backend/schema.sql instead.
Base.metadata.create_all(engine)
add_missing_columns({"questions": {"variant": "VARCHAR(40)"}, "users": {"is_active": "BOOLEAN NOT NULL DEFAULT TRUE"},
                     "chapters": {"title_hi": "VARCHAR(200)", "board_marks": "INTEGER"}})  # 21 Dec 2026: number variants, admin switch-off; 24 Dec 2026: RBSE chapter details

app.include_router(auth.router)
app.include_router(catalog.router)
app.include_router(quizzes.router)
app.include_router(tutor.router)
app.include_router(tutor.doubts_router)
app.include_router(content.router)
app.include_router(classes.router)
app.include_router(assignments.router)
app.include_router(admin.router)


@app.get("/health")
def health():
    return {"status": "ok"}
