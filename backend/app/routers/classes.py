"""Student progress + teacher class analytics. Teachers only reach classes assigned to them."""
import csv
import io
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response as HttpResponse
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user, require_student, require_teacher, teacher_can_access_class
from app.models import Intervention, SchoolClass, User, teacher_classes
from app.services import analytics, insights

router = APIRouter(tags=["analytics"])


def _class_or_403(db: Session, user: User, class_id: int) -> SchoolClass:
    cls = db.get(SchoolClass, class_id)
    if cls is None or not teacher_can_access_class(db, user, class_id):
        raise HTTPException(403, "You do not have access to this class")
    return cls


@router.get("/analytics/rules")
def get_rules(_: User = Depends(get_current_user)):
    return analytics.rules()


@router.get("/me/progress")
def my_progress(user: User = Depends(require_student), db: Session = Depends(get_db)):
    return {"topics": analytics.student_progress(db, user), "rules": analytics.rules()}


@router.get("/teacher/classes")
def my_classes(user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    q = select(SchoolClass).order_by(SchoolClass.grade, SchoolClass.name)
    if user.role != "admin":
        q = q.join(teacher_classes, teacher_classes.c.class_id == SchoolClass.id).where(
            teacher_classes.c.teacher_id == user.id)
    counts = dict(db.execute(select(User.class_id, func.count()).where(User.role == "student", User.is_active.is_(True))
                                .group_by(User.class_id)).all())
    return [{"id": c.id, "name": c.name, "grade": c.grade, "students": counts.get(c.id, 0)} for c in db.scalars(q)]


@router.get("/teacher/classes/{class_id}/overview")
def class_overview(class_id: int, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    cls = _class_or_403(db, user, class_id)
    overview = analytics.class_overview(db, cls)
    overview["interventions"] = analytics.sync_interventions(db, cls, overview, user.id)
    ids = [s["id"] for s in overview["students"]]
    status = insights.student_subject_status(overview.pop("_stats"), overview["topics"])
    for s in overview["students"]:
        s["subject_status"] = status.get(s["id"], {})
    overview["subjects"] = insights.subject_summaries(overview["topics"])
    overview["trend"] = insights.weekly_trend(db, ids)
    overview["recent_quizzes"] = insights.recent_quizzes(db, ids, len(ids))
    return overview


@router.get("/teacher/summary")
def teacher_summary(user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    """All of this teacher's classes at once (admins: every class)."""
    return insights.teacher_summary(db, user)


@router.get("/teacher/classes/{class_id}/doubts")
def class_doubts(class_id: int, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    """What students asked the AI tutor, aggregated and without names."""
    _class_or_403(db, user, class_id)
    ids = list(db.scalars(select(User.id).where(User.class_id == class_id, User.role == "student", User.is_active.is_(True))))
    return insights.doubts_summary(db, ids)


@router.get("/me/subjects")
def my_subjects(user: User = Depends(require_student), db: Session = Depends(get_db)):
    return insights.student_subjects(db, user)


@router.get("/me/activity")
def my_activity(user: User = Depends(require_student), db: Session = Depends(get_db)):
    return insights.student_activity(db, user)


@router.get("/teacher/classes/{class_id}/students/{student_id}")
def student_detail(class_id: int, student_id: int, user: User = Depends(require_teacher),
                   db: Session = Depends(get_db)):
    cls = _class_or_403(db, user, class_id)
    student = db.get(User, student_id)
    if student is None or student.role != "student" or student.class_id != class_id:
        raise HTTPException(404, "Student not found in this class")
    return analytics.student_detail(db, student, cls)


class InterventionPatch(BaseModel):
    status: Literal["suggested", "planned", "done", "dismissed"]


@router.patch("/teacher/interventions/{intervention_id}")
def update_intervention(intervention_id: int, body: InterventionPatch, user: User = Depends(require_teacher),
                        db: Session = Depends(get_db)):
    iv = db.get(Intervention, intervention_id)
    if iv is None:
        raise HTTPException(404, "Intervention not found")
    _class_or_403(db, user, iv.class_id)
    iv.status = body.status
    iv.teacher_id = user.id
    db.commit()
    return {"id": iv.id, "status": iv.status}


def _csv_safe(value) -> str:
    """Stop spreadsheet formula injection: cells starting with = + - @ are prefixed with a quote."""
    s = "" if value is None else str(value)
    return "'" + s if s[:1] in ("=", "+", "-", "@", "\t", "\r") else s


@router.get("/teacher/classes/{class_id}/report.csv")
def class_report(class_id: int, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    cls = _class_or_403(db, user, class_id)
    overview = analytics.class_overview(db, cls)
    stats = overview["_stats"]
    topics = {t["id"]: t for t in overview["topics"]}
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Student", "Topic", "Status", "Answers counted", "Correct", "Accuracy %", "Quizzes", "Note"])
    for s in overview["students"]:
        for tid, st in stats[s["id"]].items():
            acc = "" if st["accuracy"] is None else round(st["accuracy"] * 100)
            note = "" if st["status"] != "insufficient" else "Not enough evidence yet"
            w.writerow([_csv_safe(s["name"]), _csv_safe(topics[tid]["name"]), st["label"], st["responses"],
                        st["correct"], acc, st["attempts"], note])
    return HttpResponse(buf.getvalue(), media_type="text/csv",
                        headers={"Content-Disposition": f'attachment; filename="class-{cls.name}-report.csv"'})
