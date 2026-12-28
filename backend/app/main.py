from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401  (registers tables)
from app.core.config import settings
from app.core.db import IS_SQLITE, prepare_database
from app.routers import admin, assignments, auth, catalog, classes, content, quizzes, tutor

app = FastAPI(title="ShikshaSetu AI API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if IS_SQLITE:  # the hosted database is prepared once, by scripts.seed_demo, not on every cold start
    prepare_database()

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
