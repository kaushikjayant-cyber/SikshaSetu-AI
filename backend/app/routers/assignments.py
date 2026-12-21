"""Class assignments: a teacher builds a quiz from approved questions and sets it for a whole class.

Rules
- Only approved questions from one chapter of the class's grade can be used (3–30 questions).
- Every student in the class sees the assignment; compulsory ones are highlighted until submitted.
- One submission per student, before the due date. Answers count as normal quiz evidence for the gap rules.
- Students see the correct answers only after the due date (or straight away when there is no due date),
  so answer keys cannot be passed around before everyone has finished. Because the key is visible then,
  an assignment closes at its due date: students who have not submitted by then are shown as missed.
"""
import random
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_student, require_teacher, teacher_can_access_class
from app.models import (Assignment, Attempt, Chapter, Question, Quiz, QuizPaper, QuizQuestion, Response, SchoolClass,
                        Subject, Topic, User)

router = APIRouter(tags=["assignments"])

MIN_QUESTIONS, MAX_QUESTIONS = 3, 30


def _aware(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)  # SQLite returns naive UTC datetimes


def _now() -> datetime:
    return datetime.now(timezone.utc)


def answers_visible(assignment: Assignment | None) -> bool:
    if assignment is None:
        return True
    due = _aware(assignment.due_at)
    return due is None or _now() >= due


def is_closed(assignment: Assignment | None) -> bool:
    """Past its due date: no more submissions (the answer key is now visible to the class)."""
    due = _aware(assignment.due_at) if assignment is not None else None
    return due is not None and _now() >= due


def assignment_for_quiz(db: Session, quiz_id: int) -> Assignment | None:
    return db.scalar(select(Assignment).where(Assignment.quiz_id == quiz_id))


class AssignmentIn(BaseModel):
    class_id: int
    chapter_id: int
    title: str = Field(min_length=3, max_length=200)
    instructions: str = Field(default="", max_length=1000)
    compulsory: bool = True
    due_at: datetime | None = None
    question_ids: list[int] | None = None          # pick questions by hand...
    topic_ids: list[int] | None = None             # ...or let the server pick `count` from these topics (all if empty)
    count: int = Field(default=10, ge=MIN_QUESTIONS, le=MAX_QUESTIONS)


def _class_for_teacher(db: Session, user: User, class_id: int) -> SchoolClass:
    cls = db.get(SchoolClass, class_id)
    if cls is None or not teacher_can_access_class(db, user, class_id):
        raise HTTPException(403, "You do not have access to this class")
    return cls


def _pick_questions(db: Session, body: AssignmentIn, chapter: Chapter) -> list[Question]:
    approved = select(Question).where(Question.chapter_id == chapter.id, Question.status == "approved")
    if body.question_ids:
        ids = list(dict.fromkeys(body.question_ids))
        found = {q.id: q for q in db.scalars(approved.where(Question.id.in_(ids)))}
        if len(found) != len(ids):
            raise HTTPException(400, "Use only approved questions from the chosen chapter.")
        questions = [found[i] for i in ids]
    else:
        q = approved
        if body.topic_ids:
            q = q.where(Question.topic_id.in_(body.topic_ids))
        pool = list(db.scalars(q))
        rng = random.Random()
        by_topic: dict[int, list[Question]] = {}
        for item in rng.sample(pool, len(pool)):
            by_topic.setdefault(item.topic_id, []).append(item)
        questions = []
        while len(questions) < body.count and any(by_topic.values()):   # round-robin so topics are balanced
            for tid in list(by_topic):
                if by_topic[tid] and len(questions) < body.count:
                    questions.append(by_topic[tid].pop())
    if not MIN_QUESTIONS <= len(questions) <= MAX_QUESTIONS:
        raise HTTPException(400, f"An assignment needs {MIN_QUESTIONS}–{MAX_QUESTIONS} approved questions; "
                                 f"found {len(questions)}. Approve more questions in the question bank first.")
    return questions


def _class_students(db: Session, class_id: int) -> list[User]:
    return list(db.scalars(select(User).where(User.class_id == class_id, User.role == "student", User.is_active.is_(True)).order_by(User.name)))


def _submissions(db: Session, quiz_id: int) -> dict[int, Attempt]:
    """First attempt per student (there is only one, but be safe)."""
    out: dict[int, Attempt] = {}
    for a in db.scalars(select(Attempt).where(Attempt.quiz_id == quiz_id).order_by(Attempt.submitted_at)):
        out.setdefault(a.student_id, a)
    return out


def _summary(db: Session, a: Assignment, chapter: Chapter, subject: Subject, n_questions: int,
             class_size: int, subs: dict[int, Attempt]) -> dict:
    scores = [s.score / s.total for s in subs.values() if s.total]
    due = _aware(a.due_at)
    return {
        "id": a.id, "quiz_id": a.quiz_id, "class_id": a.class_id, "title": a.title, "instructions": a.instructions,
        "compulsory": a.compulsory, "due_at": due.isoformat() if due else None,
        "created_at": _aware(a.created_at).isoformat(), "overdue": bool(due and _now() > due),
        "chapter_id": chapter.id, "chapter": chapter.title, "subject": subject.name,
        "question_count": n_questions, "class_size": class_size, "submitted": len(subs),
        "avg_pct": round(100 * sum(scores) / len(scores)) if scores else None,
    }


def _load(db: Session, a: Assignment):
    quiz = db.get(Quiz, a.quiz_id)
    chapter = db.get(Chapter, quiz.chapter_id)
    subject = db.get(Subject, chapter.subject_id)
    n = len(db.scalars(select(QuizQuestion.question_id).where(QuizQuestion.quiz_id == quiz.id)).all())
    return quiz, chapter, subject, n


# ---------------------------------------------------------------- teacher
@router.post("/teacher/assignments", status_code=201)
def create_assignment(body: AssignmentIn, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    cls = _class_for_teacher(db, user, body.class_id)
    chapter = db.get(Chapter, body.chapter_id)
    if chapter is None:
        raise HTTPException(404, "Chapter not found")
    subject = db.get(Subject, chapter.subject_id)
    if subject.grade != cls.grade:
        raise HTTPException(400, f"Class {cls.name} is grade {cls.grade}; this chapter is for grade {subject.grade}.")
    due = _aware(body.due_at)
    if due is not None and due <= _now():
        raise HTTPException(400, "The due date must be in the future.")
    questions = _pick_questions(db, body, chapter)

    quiz = Quiz(chapter_id=chapter.id, title=body.title.strip(), kind="assigned", created_by=user.id)
    db.add(quiz)
    db.flush()
    for pos, q in enumerate(questions):
        db.add(QuizQuestion(quiz_id=quiz.id, question_id=q.id, position=pos))
    a = Assignment(class_id=cls.id, quiz_id=quiz.id, title=body.title.strip(), instructions=body.instructions.strip(),
                   compulsory=body.compulsory, due_at=due, created_by=user.id)
    db.add(a)
    db.commit()
    return _summary(db, a, chapter, subject, len(questions), len(_class_students(db, cls.id)), {})


@router.get("/teacher/assignments")
def list_assignments(class_id: int | None = None, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    q = select(Assignment).order_by(Assignment.created_at.desc(), Assignment.id.desc())
    if class_id is not None:
        _class_for_teacher(db, user, class_id)
        q = q.where(Assignment.class_id == class_id)
    out = []
    for a in db.scalars(q):
        if class_id is None and not teacher_can_access_class(db, user, a.class_id):
            continue
        quiz, chapter, subject, n = _load(db, a)
        item = _summary(db, a, chapter, subject, n, len(_class_students(db, a.class_id)), _submissions(db, quiz.id))
        item["class_name"] = db.get(SchoolClass, a.class_id).name
        out.append(item)
    return out


@router.get("/teacher/assignments/{assignment_id}")
def assignment_detail(assignment_id: int, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    a = db.get(Assignment, assignment_id)
    if a is None:
        raise HTTPException(404, "Assignment not found")
    _class_for_teacher(db, user, a.class_id)
    quiz, chapter, subject, n = _load(db, a)
    students = _class_students(db, a.class_id)
    subs = _submissions(db, quiz.id)
    out = _summary(db, a, chapter, subject, n, len(students), subs)
    out["class_name"] = db.get(SchoolClass, a.class_id).name
    due = _aware(a.due_at)
    out["students"] = [{
        "id": s.id, "name": s.name,
        "status": "submitted" if s.id in subs else ("overdue" if due and _now() > due else "pending"),
        "score": subs[s.id].score if s.id in subs else None, "total": subs[s.id].total if s.id in subs else None,
        "submitted_at": _aware(subs[s.id].submitted_at).isoformat() if s.id in subs else None,
        "late": bool(s.id in subs and due and _aware(subs[s.id].submitted_at) > due),
    } for s in students]
    # How the class did on each question (only from submitted answers).
    attempt_ids = [x.id for x in subs.values()]
    per_q: dict[int, list[bool]] = {}
    if attempt_ids:
        for qid, ok in db.execute(select(Response.question_id, Response.is_correct)
                                  .where(Response.attempt_id.in_(attempt_ids))):
            per_q.setdefault(qid, []).append(ok)
    rows = db.execute(select(Question, Topic).join(QuizQuestion, QuizQuestion.question_id == Question.id)
                      .join(Topic, Topic.id == Question.topic_id).where(QuizQuestion.quiz_id == quiz.id)
                      .order_by(QuizQuestion.position)).all()
    out["questions"] = [{
        "id": q.id, "stem": q.stem, "topic": t.name, "varies": bool(q.variant), "answered": len(per_q.get(q.id, [])),
        "correct_pct": round(100 * sum(per_q[q.id]) / len(per_q[q.id])) if per_q.get(q.id) else None,
    } for q, t in rows]
    return out


@router.delete("/teacher/assignments/{assignment_id}", status_code=204)
def delete_assignment(assignment_id: int, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    a = db.get(Assignment, assignment_id)
    if a is None:
        raise HTTPException(404, "Assignment not found")
    _class_for_teacher(db, user, a.class_id)
    if _submissions(db, a.quiz_id):
        raise HTTPException(409, "Students have already submitted this assignment, so it cannot be deleted.")
    quiz_id = a.quiz_id
    db.delete(a)
    db.execute(QuizQuestion.__table__.delete().where(QuizQuestion.quiz_id == quiz_id))
    db.execute(QuizPaper.__table__.delete().where(QuizPaper.quiz_id == quiz_id))  # unsubmitted papers
    db.delete(db.get(Quiz, quiz_id))
    db.commit()


# ---------------------------------------------------------------- student
@router.get("/me/assignments")
def my_assignments(user: User = Depends(require_student), db: Session = Depends(get_db)):
    if user.class_id is None:
        return []
    out = []
    for a in db.scalars(select(Assignment).where(Assignment.class_id == user.class_id)
                        .order_by(Assignment.created_at.desc(), Assignment.id.desc())):
        quiz, chapter, subject, n = _load(db, a)
        mine = db.scalar(select(Attempt).where(Attempt.quiz_id == quiz.id, Attempt.student_id == user.id)
                         .order_by(Attempt.submitted_at))
        due = _aware(a.due_at)
        teacher = db.get(User, a.created_by) if a.created_by else None
        out.append({
            "id": a.id, "quiz_id": quiz.id, "title": a.title, "instructions": a.instructions,
            "compulsory": a.compulsory, "due_at": due.isoformat() if due else None,
            "created_at": _aware(a.created_at).isoformat(), "teacher": teacher.name if teacher else None,
            "chapter_id": chapter.id, "chapter": chapter.title, "subject": subject.name, "question_count": n,
            "status": "submitted" if mine else ("overdue" if due and _now() > due else "pending"),
            "attempt_id": mine.id if mine else None,
            "score": mine.score if mine else None, "total": mine.total if mine else None,
        })
    # Open work first (compulsory, soonest due first), then submitted, then missed (closed without a submission).
    order = {"pending": 0, "submitted": 1, "overdue": 2}
    out.sort(key=lambda x: (order[x["status"]], not x["compulsory"], x["due_at"] or "9999"))
    return out
