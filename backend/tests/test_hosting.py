"""Settings that only matter once the app is online (Vercel + Supabase)."""
import json

import pytest
from fastapi.testclient import TestClient

from app.core.config import BACKEND_DIR, Settings

STRONG = "x" * 40


@pytest.mark.parametrize("scheme", ["postgres://", "postgresql://", "postgresql+psycopg://"])
def test_supabase_address_works_as_copied(scheme):
    s = Settings(_env_file=None, database_url=scheme + "u:p@h:6543/postgres")
    assert s.database_url == "postgresql+psycopg://u:p@h:6543/postgres"


def test_production_refuses_unsafe_settings():
    with pytest.raises(ValueError, match="JWT_SECRET"):
        Settings(_env_file=None, app_env="production", jwt_secret="short", database_url="postgres://u:p@h/db")
    with pytest.raises(ValueError, match="DATABASE_URL"):
        Settings(_env_file=None, app_env="production", jwt_secret=STRONG, database_url="sqlite:///./x.db")


def test_hosted_app_serves_the_api_under_api(client):
    from app.hosted import app
    hosted = TestClient(app)
    assert hosted.get("/api/health").json() == {"status": "ok"}
    assert hosted.get("/api/me/subjects").status_code == 401
    assert hosted.get("/health").status_code == 404


def test_vercel_config_points_at_the_hosted_app():
    config = json.loads((BACKEND_DIR.parent / "vercel.json").read_text(encoding="utf-8"))
    assert config["services"]["api"]["entrypoint"] == "app.hosted:app"
    assert config["rewrites"][0]["source"].startswith("/api/")   # before the catch-all that serves the website
