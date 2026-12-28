"""Security sweeps that cover EVERY route, so a new endpoint cannot silently ship unprotected."""
import re

import pytest
from fastapi.routing import APIRoute

from app.core.config import Settings
from app.main import app
from app.routers import auth

PUBLIC = {("POST", "/auth/login"), ("GET", "/health")}


def all_routes():
    for r in app.routes:
        if isinstance(r, APIRoute):
            for m in r.methods - {"HEAD", "OPTIONS"}:
                yield m, r.path


def concrete(path):
    return re.sub(r"\{[^}]+\}", "1", path)


ROUTES = sorted(set(all_routes()))


def call(client, method, path, headers=None):
    return client.request(method, concrete(path), headers=headers or {}, json={} if method in ("POST", "PATCH", "PUT") else None)


def test_there_are_routes_to_check():
    assert len(ROUTES) > 25


@pytest.mark.parametrize("method,path", [r for r in ROUTES if r not in PUBLIC])
def test_every_route_requires_login(client, method, path):
    assert call(client, method, path).status_code == 401, f"{method} {path} is reachable without a token"


@pytest.mark.parametrize("method,path", [r for r in ROUTES if r[1].startswith("/teacher")])
def test_students_cannot_use_teacher_routes(client, auth, method, path):
    assert call(client, method, path, auth("aarav")).status_code == 403, f"{method} {path} open to students"


STUDENT_ONLY = [r for r in ROUTES if r[1] in ("/me/progress", "/me/practice", "/me/attempts", "/tutor/ask")
                or (r[0] == "POST" and r[1].endswith("/attempts"))]


@pytest.mark.parametrize("method,path", STUDENT_ONLY)
def test_teachers_cannot_use_student_routes(client, auth, method, path):
    assert call(client, method, path, auth("teacher1")).status_code == 403, f"{method} {path} open to teachers"


def test_garbage_and_tampered_tokens_rejected(client, auth):
    good = auth("aarav")["Authorization"]
    for bad in ("Bearer not.a.jwt", "Bearer " + good[7:-3] + "abc", "Basic abc", "Bearer "):
        assert client.get("/auth/me", headers={"Authorization": bad}).status_code == 401


def test_student_cannot_read_other_students_attempts(client, auth):
    mine = client.get("/me/attempts", headers=auth("diya")).json()
    if mine:
        assert client.get(f"/attempts/{mine[0]['id']}", headers=auth("kabir")).status_code == 404


def test_quiz_payload_never_leaks_answers(client, auth):
    body = client.get("/quizzes/1", headers=auth("aarav")).text
    assert "correct_index" not in body and "explanation" not in body


def test_login_is_throttled_after_repeated_failures(client):
    auth._failures.clear()
    for _ in range(auth.MAX_FAILURES):
        assert client.post("/auth/login", json={"username": "kabir", "password": "wrong"}).status_code == 401
    assert client.post("/auth/login", json={"username": "kabir", "password": "wrong"}).status_code == 429
    assert client.post("/auth/login", json={"username": "kabir", "password": "demo1234"}).status_code == 429  # locked, even if correct
    auth._failures.clear()
    assert client.post("/auth/login", json={"username": "kabir", "password": "demo1234"}).status_code == 200


def test_production_refuses_weak_jwt_secret():
    with pytest.raises(ValueError, match="JWT_SECRET"):
        Settings(app_env="production", jwt_secret="change-me-in-production", _env_file=None, database_url="postgresql://u:p@h/db")
    with pytest.raises(ValueError, match="JWT_SECRET"):
        Settings(app_env="production", jwt_secret="short", _env_file=None, database_url="postgresql://u:p@h/db")
    assert Settings(app_env="production", jwt_secret="x" * 40, _env_file=None, database_url="postgresql://u:p@h/db").app_env == "production"
