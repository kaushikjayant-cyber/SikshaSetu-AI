from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_student
from app.models import Chapter, Subject, TutorLog, User
from app.services import llm, rag
from app.services.insights import _local

router = APIRouter(prefix="/tutor", tags=["tutor"])
doubts_router = APIRouter(prefix="/me/doubts", tags=["tutor"])


class AskIn(BaseModel):
    chapter_id: int
    question: str = Field(min_length=2, max_length=500)
    language: str = "en"


def _chapter_for_student(db: Session, user: User, chapter_id: int) -> Chapter:
    chapter = db.get(Chapter, chapter_id)
    if chapter is None:
        raise HTTPException(404, "Chapter not found")
    subject = db.get(Subject, chapter.subject_id)
    if user.school_class is not None and subject.grade != user.school_class.grade:
        raise HTTPException(404, "Chapter not found")  # students only study their own grade
    return chapter


@router.post("/ask")
def ask(body: AskIn, user: User = Depends(require_student), db: Session = Depends(get_db)):
    _chapter_for_student(db, user, body.chapter_id)
    try:
        result = rag.answer(db, body.chapter_id, body.question.strip(), body.language)
    except llm.LLMUnavailable as e:
        raise HTTPException(503, str(e))
    except Exception:
        raise HTTPException(502, "The AI service had a problem. Please try again in a moment.")
    log = TutorLog(student_id=user.id, chapter_id=body.chapter_id, question=body.question.strip(),
                   answer=result["answer"], sources=result["sources"], grounded=result["grounded"])
    db.add(log)
    db.commit()
    return {**result, "doubt_id": log.id}


def _doubt_out(log: TutorLog, chapter: Chapter, subject: Subject) -> dict:
    return {"id": log.id, "question": log.question, "answer": log.answer, "sources": log.sources or [],
            "grounded": log.grounded, "helpful": log.helpful, "created_at": _local(log.created_at).isoformat(),
            "chapter_id": chapter.id, "chapter": chapter.title, "subject_id": subject.id, "subject": subject.name}


@doubts_router.get("")
def my_doubts(chapter_id: int | None = None, subject_id: int | None = None, limit: int = 50,
              user: User = Depends(require_student), db: Session = Depends(get_db)):
    """The student's own doubt history (questions asked to the AI tutor), newest first."""
    q = (select(TutorLog, Chapter, Subject).join(Chapter, Chapter.id == TutorLog.chapter_id)
         .join(Subject, Subject.id == Chapter.subject_id).where(TutorLog.student_id == user.id)
         .order_by(TutorLog.created_at.desc(), TutorLog.id.desc()).limit(max(1, min(limit, 200))))
    if chapter_id is not None:
        q = q.where(TutorLog.chapter_id == chapter_id)
    if subject_id is not None:
        q = q.where(Subject.id == subject_id)
    return [_doubt_out(*row) for row in db.execute(q)]


class FeedbackIn(BaseModel):
    helpful: bool | None  # None clears the feedback


@doubts_router.post("/{doubt_id}/feedback")
def doubt_feedback(doubt_id: int, body: FeedbackIn, user: User = Depends(require_student),
                   db: Session = Depends(get_db)):
    log = db.get(TutorLog, doubt_id)
    if log is None or log.student_id != user.id:
        raise HTTPException(404, "Doubt not found")  # same answer for "not yours": do not reveal ids
    log.helpful = body.helpful
    db.commit()
    return {"id": log.id, "helpful": log.helpful}
