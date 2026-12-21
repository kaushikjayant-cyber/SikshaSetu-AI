"""School admin: people, classes, and which teacher teaches which class. Admins only.

Rules:
- Nothing here deletes learning data. People who leave are switched off (cannot sign in, hidden from class lists)
  and can be switched back on. A class can only be removed while it is empty.
- The role of an account never changes (make a new account instead), so old data always means what it meant.
- An admin cannot switch off their own account, so the school is never left without an admin.
- Passwords are set by the admin and stored only as bcrypt hashes; they are never returned.
"""
import re

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, insert, select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_admin
from app.core.security import hash_password
from app.models import Assignment, SchoolClass, Subject, User, teacher_classes

router = APIRouter(prefix="/admin", tags=["admin"])

ROLES = ("student", "teacher", "admin")
GRADES = range(9, 13)
MIN_PASSWORD = 8
USERNAME = re.compile(r"^[a-z0-9][a-z0-9._-]{2,39}$")


# ------------------------------------------------------------------ helpers
def _teacher_map(db: Session) -> dict[int, list[int]]:
    out: dict[int, list[int]] = {}
    for tid, cid in db.execute(select(teacher_classes.c.teacher_id, teacher_classes.c.class_id)):
        out.setdefault(tid, []).append(cid)
    return out


def _user_out(u: User, tmap: dict[int, list[int]]) -> dict:
    return {"id": u.id, "name": u.name, "username": u.username, "role": u.role,
            "class_id": u.class_id, "class_name": u.class_name,
            "class_ids": sorted(tmap.get(u.id, [])) if u.role == "teacher" else [],
            "is_active": u.is_active, "is_demo": u.is_demo, "created_at": u.created_at}


def _bad(msg: str, code=status.HTTP_422_UNPROCESSABLE_ENTITY):
    return HTTPException(code, msg)


def _check_password(pw: str):
    if len(pw) < MIN_PASSWORD:
        raise _bad(f"Password must be at least {MIN_PASSWORD} characters.")


def _check_class(db: Session, class_id: int | None) -> SchoolClass:
    cls = db.get(SchoolClass, class_id) if class_id else None
    if cls is None:
        raise _bad("Choose a class for the student.")
    return cls


def _check_classes(db: Session, ids: list[int]) -> list[int]:
    ids = sorted(set(ids))
    found = set(db.scalars(select(SchoolClass.id).where(SchoolClass.id.in_(ids)))) if ids else set()
    if found != set(ids):
        raise _bad("One of the chosen classes does not exist.")
    return ids


def _set_teacher_classes(db: Session, teacher_id: int, class_ids: list[int]):
    db.execute(delete(teacher_classes).where(teacher_classes.c.teacher_id == teacher_id))
    if class_ids:
        db.execute(insert(teacher_classes), [{"teacher_id": teacher_id, "class_id": c} for c in class_ids])


def _user_or_404(db: Session, user_id: int) -> User:
    u = db.get(User, user_id)
    if u is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return u


def _class_or_404(db: Session, class_id: int) -> SchoolClass:
    c = db.get(SchoolClass, class_id)
    if c is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Class not found")
    return c


# ------------------------------------------------------------------ people
class UserIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    username: str = Field(min_length=1, max_length=60)
    role: str
    password: str
    class_id: int | None = None          # students
    class_ids: list[int] = []            # teachers


class UserPatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    class_id: int | None = None          # students: move to another class
    class_ids: list[int] | None = None   # teachers: classes they teach
    is_active: bool | None = None


class PasswordIn(BaseModel):
    password: str


@router.get("/overview")
def overview(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    counts = {r: 0 for r in ROLES}
    for role, active, n in db.execute(select(User.role, User.is_active, func.count()).group_by(User.role, User.is_active)):
        if active:
            counts[role] = counts.get(role, 0) + n
    inactive = db.scalar(select(func.count()).select_from(User).where(User.is_active.is_(False)))
    classes = db.scalar(select(func.count()).select_from(SchoolClass))
    unassigned = db.scalar(select(func.count()).select_from(User).where(
        User.role == "teacher", User.is_active.is_(True), User.id.not_in(select(teacher_classes.c.teacher_id))))
    return {"students": counts["student"], "teachers": counts["teacher"], "admins": counts["admin"],
            "classes": classes, "inactive": inactive, "teachers_without_class": unassigned}


@router.get("/users")
def list_users(role: str | None = None, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    q = select(User)
    if role:
        if role not in ROLES:
            raise _bad("Unknown role.")
        q = q.where(User.role == role)
    tmap = _teacher_map(db)
    users = sorted(db.scalars(q), key=lambda u: (ROLES.index(u.role), u.class_name or "", u.name.lower()))
    return [_user_out(u, tmap) for u in users]


@router.post("/users", status_code=201)
def create_user(body: UserIn, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    username = body.username.strip().lower()
    if not USERNAME.match(username):
        raise _bad("Username: 3–40 characters, lowercase letters, numbers, dot, dash or underscore, no spaces.")
    if body.role not in ROLES:
        raise _bad("Role must be student, teacher or admin.")
    _check_password(body.password)
    if db.scalar(select(User.id).where(User.username == username)):
        raise _bad("That username is already taken.", status.HTTP_409_CONFLICT)
    class_id = _check_class(db, body.class_id).id if body.role == "student" else None
    class_ids = _check_classes(db, body.class_ids) if body.role == "teacher" else []
    u = User(name=body.name.strip(), username=username, role=body.role, class_id=class_id,
             password_hash=hash_password(body.password), is_demo=False, is_active=True)
    db.add(u)
    db.flush()
    if class_ids:
        _set_teacher_classes(db, u.id, class_ids)
    db.commit()
    db.refresh(u)
    return _user_out(u, _teacher_map(db))


@router.patch("/users/{user_id}")
def update_user(user_id: int, body: UserPatch, me: User = Depends(require_admin), db: Session = Depends(get_db)):
    u = _user_or_404(db, user_id)
    if body.name is not None:
        u.name = body.name.strip()
    if body.class_id is not None:
        if u.role != "student":
            raise _bad("Only students belong to a class; set a teacher's classes instead.")
        u.class_id = _check_class(db, body.class_id).id
    if body.class_ids is not None:
        if u.role != "teacher":
            raise _bad("Only teachers can be given classes to teach.")
        _set_teacher_classes(db, u.id, _check_classes(db, body.class_ids))
    if body.is_active is not None:
        if u.id == me.id and not body.is_active:
            raise _bad("You cannot switch off your own account.")
        u.is_active = body.is_active
    db.commit()
    db.refresh(u)
    return _user_out(u, _teacher_map(db))


@router.post("/users/{user_id}/password")
def reset_password(user_id: int, body: PasswordIn, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    u = _user_or_404(db, user_id)
    _check_password(body.password)
    u.password_hash = hash_password(body.password)
    db.commit()
    return {"ok": True}


# ------------------------------------------------------------------ classes
class ClassIn(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    grade: int


class ClassPatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    teacher_ids: list[int] | None = None


def _class_rows(db: Session) -> list[dict]:
    students = dict(db.execute(select(User.class_id, func.count()).where(
        User.role == "student", User.is_active.is_(True)).group_by(User.class_id)).all())
    teachers: dict[int, list[dict]] = {}
    for cid, tid, name in db.execute(select(teacher_classes.c.class_id, User.id, User.name)
                                     .join(User, User.id == teacher_classes.c.teacher_id).order_by(User.name)):
        teachers.setdefault(cid, []).append({"id": tid, "name": name})
    subjects: dict[int, list[str]] = {}
    for grade, name in db.execute(select(Subject.grade, Subject.name).order_by(Subject.name)):
        subjects.setdefault(grade, []).append(name)
    assignments = dict(db.execute(select(Assignment.class_id, func.count()).group_by(Assignment.class_id)).all())
    return [{"id": c.id, "name": c.name, "grade": c.grade, "students": students.get(c.id, 0),
             "teachers": teachers.get(c.id, []), "subjects": subjects.get(c.grade, []),
             "assignments": assignments.get(c.id, 0)}
            for c in db.scalars(select(SchoolClass).order_by(SchoolClass.grade.desc(), SchoolClass.name))]


def _check_class_name(db: Session, name: str, except_id: int | None = None) -> str:
    name = name.strip()
    clash = db.scalar(select(SchoolClass.id).where(func.lower(SchoolClass.name) == name.lower()))
    if clash and clash != except_id:
        raise _bad("A class with that name already exists.", status.HTTP_409_CONFLICT)
    return name


@router.get("/classes")
def list_classes(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return _class_rows(db)


@router.post("/classes", status_code=201)
def create_class(body: ClassIn, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    if body.grade not in GRADES:
        raise _bad("Grade must be 9, 10, 11 or 12.")
    cls = SchoolClass(name=_check_class_name(db, body.name), grade=body.grade)
    db.add(cls)
    db.commit()
    return next(r for r in _class_rows(db) if r["id"] == cls.id)


@router.patch("/classes/{class_id}")
def update_class(class_id: int, body: ClassPatch, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    cls = _class_or_404(db, class_id)
    if body.name is not None:
        cls.name = _check_class_name(db, body.name, except_id=cls.id)
    if body.teacher_ids is not None:
        ids = sorted(set(body.teacher_ids))
        found = set(db.scalars(select(User.id).where(User.id.in_(ids), User.role == "teacher"))) if ids else set()
        if found != set(ids):
            raise _bad("Only teacher accounts can be assigned to a class.")
        db.execute(delete(teacher_classes).where(teacher_classes.c.class_id == cls.id))
        if ids:
            db.execute(insert(teacher_classes), [{"teacher_id": t, "class_id": cls.id} for t in ids])
    db.commit()
    return next(r for r in _class_rows(db) if r["id"] == cls.id)


@router.delete("/classes/{class_id}", status_code=204)
def delete_class(class_id: int, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    cls = _class_or_404(db, class_id)
    has_students = db.scalar(select(func.count()).select_from(User).where(User.class_id == cls.id))
    has_work = db.scalar(select(func.count()).select_from(Assignment).where(Assignment.class_id == cls.id))
    if has_students or has_work:
        raise _bad("Only an empty class can be removed: move its students (including switched-off ones) and "
                   "delete its assignments first.", status.HTTP_409_CONFLICT)
    db.execute(delete(teacher_classes).where(teacher_classes.c.class_id == cls.id))
    db.delete(cls)
    db.commit()
