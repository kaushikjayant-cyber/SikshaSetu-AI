"""Auth dependencies and role guards. Every protected endpoint goes through these."""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import decode_token
from app.models import User, teacher_classes

bearer = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    unauthorized = HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    if creds is None:
        raise unauthorized
    try:
        payload = decode_token(creds.credentials)
        user = db.get(User, int(payload["sub"]))
    except Exception:
        raise unauthorized
    if user is None or not user.is_active:
        raise unauthorized
    return user


def require_roles(*roles: str):
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You do not have access to this resource")
        return user
    return checker


require_student = require_roles("student")
require_teacher = require_roles("teacher", "admin")
require_admin = require_roles("admin")


def teacher_can_access_class(db: Session, user: User, class_id: int) -> bool:
    """Admins see every class; teachers only the classes assigned to them."""
    if user.role == "admin":
        return True
    row = db.execute(
        teacher_classes.select().where(
            teacher_classes.c.teacher_id == user.id, teacher_classes.c.class_id == class_id
        )
    ).first()
    return row is not None
