import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.security import create_token, verify_password
from app.models import User

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginIn(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    id: int
    name: str
    username: str
    role: str
    class_id: int | None
    class_name: str | None = None
    is_demo: bool

    model_config = {"from_attributes": True}


class LoginOut(BaseModel):
    token: str
    user: UserOut


# Simple in-memory brute-force guard: after MAX_FAILURES wrong passwords for the same
# username + client within WINDOW_SECONDS, further tries are refused until the window passes.
# (Per server process; good enough for a single-instance school deployment.)
MAX_FAILURES = 8
WINDOW_SECONDS = 300
_failures: dict[str, deque] = defaultdict(deque)


def _throttle_key(request: Request, username: str) -> str:
    return f"{request.client.host if request.client else '?'}|{username}"


def _recent_failures(key: str) -> deque:
    q = _failures[key]
    cutoff = time.monotonic() - WINDOW_SECONDS
    while q and q[0] < cutoff:
        q.popleft()
    return q


@router.post("/login", response_model=LoginOut)
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    username = body.username.strip().lower()
    key = _throttle_key(request, username)
    if len(_recent_failures(key)) >= MAX_FAILURES:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many failed attempts. Please wait a few minutes and try again.")
    user = db.scalar(select(User).where(User.username == username))
    # Same message for unknown user and wrong password: do not reveal which usernames exist.
    if user is None or not verify_password(body.password, user.password_hash):
        _failures[key].append(time.monotonic())
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect username or password")
    _failures.pop(key, None)
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account has been switched off. Please ask your school admin.")
    return LoginOut(token=create_token(user.id, user.role), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user
