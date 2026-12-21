"""Quiz taking and server-side scoring.

Security rules:
- GET /quizzes/{id} NEVER includes correct_index or explanation.
- Scoring happens only on the server, from the stored answer key.
- A student can read only their own attempts.

Each sitting gets its own paper (QuizPaper): questions in a new order, options shuffled, and new numbers for questions
that have a number generator. The paper is kept until the student submits, so a refresh shows the same paper, and the
attempt is scored and reviewed from it.
"""
import random
import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user, require_student
from app.models import (Assignment, Attempt, Chapter, Question, Quiz, QuizPaper, QuizQuestion, Response, Subject,
                        Topic, User)
from app.routers.assignments import _aware, answers_visible, assignment_for_quiz, is_closed
from app.services import variants

router = APIRouter(tags=["quizzes"])


class AnswerIn(BaseModel):
    question_id: int
    selected_index: int | None = None


class AttemptIn(BaseModel):
    answers: list[AnswerIn]


def _quiz_questions(db: Session, quiz_id: int, kind: str | None = None) -> list[Question]:
    q = (select(Question).join(QuizQuestion, QuizQuestion.question_id == Question.id)
         .where(QuizQuestion.quiz_id == quiz_id).order_by(QuizQuestion.position, Question.id))
    if kind != "assigned":
        # An assignment is a fixed set chosen from approved questions when it was set, so every student gets the
        # same questions even if the teacher later moves one back to drafts. Other quizzes show approved ones only.
        q = q.where(Question.status == "approved")
    return list(db.scalars(q))


def _visible_quiz(db: Session, quiz_id: int, user: User) -> Quiz:
    quiz = db.get(Quiz, quiz_id)
    if quiz is None or (quiz.kind == "practice" and quiz.created_by != user.id):
        raise HTTPException(404, "Quiz not found")  # practice sets are private to their student
    if quiz.kind == "assigned" and user.role == "student":
        a = db.scalar(select(Assignment).where(Assignment.quiz_id == quiz.id))
        if a is None or a.class_id != user.class_id:
            raise HTTPException(404, "Quiz not found")  # class assignments are visible to that class only
    if quiz.kind == "chapter" and not _in_student_grade(db, user, quiz.chapter_id):
        raise HTTPException(404, "Quiz not found")  # students only study their own grade
    return quiz


def _in_student_grade(db: Session, user: User, chapter_id: int) -> bool:
    if user.role != "student" or user.school_class is None:
        return True
    chapter = db.get(Chapter, chapter_id)
    return chapter is not None and db.get(Subject, chapter.subject_id).grade == user.school_class.grade


# Options that point at other options ("All of the above") must keep their place.
_FIXED_ORDER = re.compile(r"\b(all|none|both) of (the )?(above|these)\b|\bboth (a|b)\b|\b(a|b) and (a|b)\b", re.I)


def _render(q: Question, rng: random.Random, seen: set[str]) -> dict:
    """One question as this student will see it this time."""
    if q.variant in variants.GENERATORS:
        for _ in range(10):  # avoid repeating the exact numbers the student had last time
            v = variants.generate(q.variant, rng)
            if v["stem"] not in seen:
                break
        return {"question_id": q.id, "stem": v["stem"], "options": v["options"], "correct_index": v["correct_index"],
                "explanation": v["explanation"], "varied": True}
    order = list(range(len(q.options)))
    if not any(_FIXED_ORDER.search(o) for o in q.options):
        rng.shuffle(order)
    return {"question_id": q.id, "stem": q.stem, "options": [q.options[i] for i in order],
            "correct_index": order.index(q.correct_index), "explanation": q.explanation, "varied": False}


def _seen_stems(db: Session, user: User) -> set[str]:
    recent = db.scalars(select(QuizPaper.items).where(QuizPaper.student_id == user.id)
                        .order_by(QuizPaper.id.desc()).limit(30))
    return {item["stem"] for items in recent for item in items if item.get("varied")}


def _new_paper(db: Session, quiz: Quiz, user: User, questions: list[Question]) -> QuizPaper:
    rng = random.Random()
    seen = _seen_stems(db, user)
    order = list(questions)
    rng.shuffle(order)
    paper = QuizPaper(quiz_id=quiz.id, student_id=user.id, items=[_render(q, rng, seen) for q in order])
    db.add(paper)
    db.flush()
    return paper


def _open_paper(db: Session, quiz: Quiz, user: User) -> QuizPaper | None:
    return db.scalar(select(QuizPaper).where(QuizPaper.quiz_id == quiz.id, QuizPaper.student_id == user.id,
                                             QuizPaper.attempt_id.is_(None)).order_by(QuizPaper.id.desc()))


@router.get("/quizzes/{quiz_id}")
def get_quiz(quiz_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    quiz = _visible_quiz(db, quiz_id, user)
    a = assignment_for_quiz(db, quiz.id) if quiz.kind == "assigned" else None
    done = (user.role == "student" and a is not None
            and db.scalar(select(Attempt.id).where(Attempt.quiz_id == quiz.id, Attempt.student_id == user.id)))
    questions = _quiz_questions(db, quiz_id, quiz.kind)
    paper = None
    if user.role == "student" and questions and not done and not (a is not None and is_closed(a)):
        paper = _open_paper(db, quiz, user)
        if paper is None or sorted(i["question_id"] for i in paper.items) != sorted(q.id for q in questions):
            if paper is not None:   # the teacher changed the question set since this paper was made
                db.delete(paper)
            paper = _new_paper(db, quiz, user, questions)
            db.commit()
    shown = (paper.items if paper is not None
             else [{"question_id": q.id, "stem": q.stem, "options": q.options} for q in questions])
    return {
        "id": quiz.id, "title": quiz.title, "chapter_id": quiz.chapter_id, "kind": quiz.kind,
        "paper_id": paper.id if paper is not None else None,
        "assignment": None if a is None else {"id": a.id, "compulsory": a.compulsory, "instructions": a.instructions,
                                              "due_at": _aware(a.due_at).isoformat() if a.due_at else None,
                                              "closed": is_closed(a),
                                              "submitted_attempt_id": done or None},
        "questions": [
            {"id": i["question_id"], "stem": i["stem"], "options": i["options"]}  # no answer key here
            for i in shown
        ],
    }


def _result(db: Session, attempt: Attempt) -> dict:
    rows = db.execute(
        select(Response, Question, Topic)
        .join(Question, Question.id == Response.question_id)
        .join(Topic, Topic.id == Response.topic_id)
        .where(Response.attempt_id == attempt.id)
        .order_by(Response.id)
    ).all()
    quiz = db.get(Quiz, attempt.quiz_id)
    a = assignment_for_quiz(db, quiz.id) if quiz is not None and quiz.kind == "assigned" else None
    show = answers_visible(a)  # class assignments hide the answer key until the due date
    paper = db.scalar(select(QuizPaper).where(QuizPaper.attempt_id == attempt.id))
    shown = {i["question_id"]: i for i in paper.items} if paper is not None else {}  # what the student saw
    breakdown: dict[int, dict] = {}
    results = []
    for r, q, t in rows:
        b = breakdown.setdefault(t.id, {"topic_id": t.id, "topic": t.name, "correct": 0, "total": 0})
        b["total"] += 1
        b["correct"] += int(r.is_correct)
        s = shown.get(q.id) or {"stem": q.stem, "options": q.options, "correct_index": q.correct_index,
                                "explanation": q.explanation}
        results.append({
            "question_id": q.id, "stem": s["stem"], "options": s["options"], "topic": t.name,
            "selected_index": r.selected_index, "correct_index": s["correct_index"] if show else None,
            "is_correct": r.is_correct, "explanation": s["explanation"] if show else "",
        })
    return {
        "answers_hidden": not show, "answers_visible_from": _aware(a.due_at).isoformat() if (a and not show) else None,
        "attempt_id": attempt.id, "quiz_id": attempt.quiz_id, "score": attempt.score,
        "total": attempt.total, "submitted_at": attempt.submitted_at.isoformat(),
        "results": results, "topic_breakdown": list(breakdown.values()),
    }


@router.post("/quizzes/{quiz_id}/attempts")
def submit_attempt(
    quiz_id: int, body: AttemptIn,
    user: User = Depends(require_student), db: Session = Depends(get_db),
):
    quiz = _visible_quiz(db, quiz_id, user)
    if quiz.kind == "assigned":
        if db.scalar(select(Attempt.id).where(Attempt.quiz_id == quiz_id, Attempt.student_id == user.id)):
            raise HTTPException(409, "You have already submitted this assignment.")
        if is_closed(assignment_for_quiz(db, quiz_id)):
            # After the due date the answer key is visible to the class, so late answers would not be fair evidence.
            raise HTTPException(403, "The due date for this assignment has passed, so it can no longer be submitted.")
    questions = _quiz_questions(db, quiz_id, quiz.kind)
    if not questions:
        raise HTTPException(400, "This quiz has no questions yet")

    # Score against the paper the student was shown. Without one (the quiz page was never opened), make one now, so
    # answers to the bank's printed version of a question don't count.
    paper = _open_paper(db, quiz, user) or _new_paper(db, quiz, user, questions)
    by_id = {q.id: q for q in db.scalars(select(Question).where(
        Question.id.in_([i["question_id"] for i in paper.items])))}
    items = [i for i in paper.items if i["question_id"] in by_id]  # a question deleted meanwhile is left out

    chosen = {a.question_id: a.selected_index for a in body.answers}
    if not set(chosen) <= {i["question_id"] for i in items}:
        raise HTTPException(400, "Answers include a question that is not in this quiz")
    for idx in chosen.values():
        if idx is not None and not 0 <= idx < 4:
            raise HTTPException(400, "Invalid option selected")

    attempt = Attempt(quiz_id=quiz_id, student_id=user.id, total=len(items))
    db.add(attempt)
    db.flush()
    score = 0
    for item in items:  # unanswered questions count as incorrect
        sel = chosen.get(item["question_id"])
        correct = sel is not None and sel == item["correct_index"]
        score += int(correct)
        db.add(Response(attempt_id=attempt.id, question_id=item["question_id"],
                        topic_id=by_id[item["question_id"]].topic_id, selected_index=sel, is_correct=correct))
    attempt.score = score
    paper.attempt_id = attempt.id
    db.commit()
    return _result(db, attempt)


@router.get("/attempts/{attempt_id}")
def get_attempt(attempt_id: int, user: User = Depends(require_student), db: Session = Depends(get_db)):
    attempt = db.get(Attempt, attempt_id)
    if attempt is None or attempt.student_id != user.id:  # 404, not 403: don't reveal other ids
        raise HTTPException(404, "Attempt not found")
    return _result(db, attempt)


@router.get("/me/attempts")
def my_attempts(user: User = Depends(require_student), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Attempt, Quiz).join(Quiz, Quiz.id == Attempt.quiz_id)
        .where(Attempt.student_id == user.id).order_by(Attempt.submitted_at.desc())
    ).all()
    return [
        {"id": a.id, "quiz_id": a.quiz_id, "quiz_title": q.title, "chapter_id": q.chapter_id, "kind": q.kind,
         "score": a.score, "total": a.total, "submitted_at": a.submitted_at.isoformat()}
        for a, q in rows
    ]


PRACTICE_SIZE = 5


class PracticeIn(BaseModel):
    topic_id: int


@router.post("/me/practice")
def create_practice(body: PracticeIn, user: User = Depends(require_student), db: Session = Depends(get_db)):
    """Targeted practice: approved questions on one topic, preferring ones not answered recently."""
    topic = db.get(Topic, body.topic_id)
    if topic is None or not _in_student_grade(db, user, topic.chapter_id):
        raise HTTPException(404, "Topic not found")
    questions = list(db.scalars(select(Question).where(Question.topic_id == topic.id, Question.status == "approved")))
    if not questions:
        raise HTTPException(400, "There are no practice questions for this topic yet. Ask your teacher.")
    seen_counts = dict(db.execute(
        select(Response.question_id, func.count()).join(Attempt, Attempt.id == Response.attempt_id)
        .where(Attempt.student_id == user.id, Response.topic_id == topic.id).group_by(Response.question_id)).all())
    questions.sort(key=lambda q: (seen_counts.get(q.id, 0), random.random()))  # least-seen first
    chosen = questions[:PRACTICE_SIZE]
    quiz = Quiz(chapter_id=topic.chapter_id, title=f"Practice: {topic.name}", kind="practice", created_by=user.id)
    db.add(quiz)
    db.flush()
    for pos, q in enumerate(chosen):
        db.add(QuizQuestion(quiz_id=quiz.id, question_id=q.id, position=pos))
    db.commit()
    return {"quiz_id": quiz.id, "title": quiz.title, "question_count": len(chosen)}
