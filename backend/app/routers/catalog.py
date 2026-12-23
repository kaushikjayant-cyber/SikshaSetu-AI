from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.db import get_db
from app.core.deps import get_current_user
from app.models import Chapter, Material, Question, Quiz, QuizQuestion, Subject, Topic, User
from app.services.insights import board_info, chapters_with_notes

router = APIRouter(tags=["catalog"])


@router.get("/subjects")
def list_subjects(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Subjects with their chapters. Students see their own class's grade only."""
    q = select(Subject).options(selectinload(Subject.chapters)).order_by(Subject.grade, Subject.name)
    if user.role == "student" and user.school_class is not None:
        q = q.where(Subject.grade == user.school_class.grade)
    noted = chapters_with_notes(db)
    return [
        {
            "id": s.id, "name": s.name, "grade": s.grade, **board_info(s),
            "chapters": [{"id": c.id, "number": c.number, "title": c.title, "title_hi": c.title_hi,
                          "board_marks": c.board_marks, "has_notes": c.id in noted} for c in s.chapters],
        }
        for s in db.scalars(q)
    ]


@router.get("/chapters/{chapter_id}")
def get_chapter(chapter_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    chapter = db.get(Chapter, chapter_id)
    if chapter is None:
        raise HTTPException(404, "Chapter not found")
    subject = db.get(Subject, chapter.subject_id)
    if user.role == "student" and user.school_class is not None and subject.grade != user.school_class.grade:
        raise HTTPException(404, "Chapter not found")

    topics = db.scalars(select(Topic).where(Topic.chapter_id == chapter_id).order_by(Topic.id))
    practice_ready = set(db.scalars(select(Question.topic_id).where(Question.chapter_id == chapter_id,
                                                                   Question.status == "approved")))
    materials = db.scalars(
        select(Material).where(Material.chapter_id == chapter_id, Material.status == "ready")
    )
    quiz_rows = db.execute(
        select(Quiz, func.count(QuizQuestion.question_id))
        .join(QuizQuestion, QuizQuestion.quiz_id == Quiz.id, isouter=True)
        .where(Quiz.chapter_id == chapter_id, Quiz.kind == "chapter")
        .group_by(Quiz.id)
        .order_by(Quiz.id)
    ).all()
    return {
        "id": chapter.id, "number": chapter.number, "title": chapter.title, "title_hi": chapter.title_hi,
        "board_marks": chapter.board_marks,
        "subject": {"id": subject.id, "name": subject.name, "grade": subject.grade, **board_info(subject)},
        "topics": [{"id": t.id, "name": t.name, "has_questions": t.id in practice_ready} for t in topics],
        "materials": [{"id": m.id, "title": m.title} for m in materials],
        "quizzes": [{"id": qz.id, "title": qz.title, "question_count": n} for qz, n in quiz_rows],
    }
