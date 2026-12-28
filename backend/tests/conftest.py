import os

# resolved to backend/test.db; set TEST_DATABASE_URL to run parts of the suite side by side, each on its own database
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", "sqlite:///./test.db")
os.environ["GEMINI_API_KEY"] = ""  # tests never call the real AI service
os.environ["GEMINI_API_KEYS"] = ""

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.db import Base, engine  # noqa: E402
from app.main import app  # noqa: E402
from scripts import seed_demo  # noqa: E402


@pytest.fixture(scope="session")
def client(tmp_path_factory):
    # Uploads made by tests go to a temporary folder, never into backend/uploads.
    from app.routers import content
    uploads = tmp_path_factory.mktemp("uploads")
    content.ALLOWED_ROOTS[content.ALLOWED_ROOTS.index(content.UPLOAD_DIR)] = uploads
    content.UPLOAD_DIR = uploads
    Base.metadata.drop_all(engine)
    seed_demo.main()
    return TestClient(app)


@pytest.fixture(scope="session")
def auth(client):
    """auth('aarav') -> Authorization header dict."""
    cache = {}

    def _auth(username):
        if username not in cache:
            r = client.post("/auth/login", json={"username": username, "password": seed_demo.DEMO_PASSWORD})
            cache[username] = {"Authorization": f"Bearer {r.json()['token']}"}
        return cache[username]

    return _auth
