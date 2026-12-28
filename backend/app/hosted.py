"""Entry point on Vercel (see vercel.json): the website and the API share one address, so the API lives under /api."""
from fastapi import FastAPI

from app.main import app as api

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/api", api)
