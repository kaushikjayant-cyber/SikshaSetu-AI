"""Seed SYNTHETIC demo data. Safe to re-run (skips rows that already exist).

Run from backend/:  .venv/Scripts/python -m scripts.seed_demo
Demo password comes from DEMO_PASSWORD (default 'demo1234'). Change it before any public demo.
"""
import os

from sqlalchemy import select

from app import models  # noqa: F401
from app.core.config import BACKEND_DIR
from app.core.db import Base, SessionLocal, add_missing_columns, engine
from app.core.security import hash_password
from app.models import (Chapter, Material, MaterialChunk, Question, Quiz, QuizQuestion, SchoolClass,
                        Subject, Topic, User, teacher_classes)
from app.services import llm
from app.services.ingest import ingest_material
from app.services.variants import SEED_VARIANTS
from scripts.rbse_syllabus import SYLLABUS
from scripts.seed_questions import EXTRA_QUESTIONS, QUESTIONS

CONTENT_DIR = BACKEND_DIR.parent / "content"
DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "demo1234")

# The whole RBSE Class 9-10 Maths and Science syllabus is seeded (scripts/rbse_syllabus.py). These four chapters
# also get a chapter quiz, a practice bank and sample notes. They are seeded first and in this order so their ids
# stay 1-4 (tests and the demo script rely on it): (question key, subject, grade, chapter number, notes file).
DEMO_CHAPTERS = [
    ("math10-4", "Mathematics", 10, 4, "math10_ch4_quadratic_equations.txt"),
    ("math10-5", "Mathematics", 10, 5, "math10_ch5_arithmetic_progressions.txt"),
    ("sci10-1", "Science", 10, 1, "sci10_ch1_chemical_reactions.txt"),
    ("math9-2", "Mathematics", 9, 2, "math9_ch2_polynomials.txt"),
]

CLASSES = [("10-A", 10), ("10-B", 10), ("9-A", 9)]
TEACHERS = [("Demo Teacher", "teacher1", ["10-A", "10-B", "9-A"]),
            ("Demo Teacher 2", "teacher2", ["9-A"])]
STUDENTS = [("Aarav (demo)", "aarav", "10-A"), ("Diya (demo)", "diya", "10-A"), ("Kabir (demo)", "kabir", "10-A")]
ADMINS = [("Demo Admin", "admin1")]


def get_or_create_user(db, name, username, role, class_id=None):
    user = db.scalar(select(User).where(User.username == username))
    if user:
        return user, False
    user = User(name=name, username=username, role=role, class_id=class_id,
                password_hash=hash_password(DEMO_PASSWORD), is_demo=True)
    db.add(user)
    db.flush()
    return user, True


def _seed_people(db) -> list[str]:
    classes = {}
    for name, grade in CLASSES:
        cls = db.scalar(select(SchoolClass).where(SchoolClass.name == name))
        if not cls:
            cls = SchoolClass(name=name, grade=grade)
            db.add(cls)
            db.flush()
        classes[name] = cls

    created = []
    for name, username, class_names in TEACHERS:
        teacher, new = get_or_create_user(db, name, username, "teacher")
        if new:
            created.append(username)
        for cname in class_names:
            cid = classes[cname].id
            if not db.execute(teacher_classes.select().where(teacher_classes.c.teacher_id == teacher.id,
                                                             teacher_classes.c.class_id == cid)).first():
                db.execute(teacher_classes.insert().values(teacher_id=teacher.id, class_id=cid))
    for name, username, cname in STUDENTS:
        _, new = get_or_create_user(db, name, username, "student", classes[cname].id)
        if new:
            created.append(username)
    for name, username in ADMINS:
        _, new = get_or_create_user(db, name, username, "admin")
        if new:
            created.append(username)
    return created


def _add_questions(db, chapter, rows, quiz=None):
    for position, (topic_name, stem, options, correct, why) in enumerate(rows):
        topic = db.scalar(select(Topic).where(Topic.chapter_id == chapter.id, Topic.name == topic_name))
        question = db.scalar(select(Question).where(Question.chapter_id == chapter.id, Question.stem == stem))
        if not question:
            question = Question(chapter_id=chapter.id, topic_id=topic.id, stem=stem, options=options,
                                correct_index=correct, explanation=why, source="teacher", status="approved")
            db.add(question)
            db.flush()
        if question.variant is None and stem in SEED_VARIANTS:
            question.variant = SEED_VARIANTS[stem]  # new numbers on every attempt (see app/services/variants.py)
        if quiz is not None and not db.get(QuizQuestion, (quiz.id, question.id)):
            db.add(QuizQuestion(quiz_id=quiz.id, question_id=question.id, position=position))


def _subject(db, name, grade):
    subject = db.scalar(select(Subject).where(Subject.name == name, Subject.grade == grade))
    if not subject:
        subject = Subject(name=name, grade=grade)
        db.add(subject)
        db.flush()
    return subject


def _chapter(db, subject, number):
    """The syllabus chapter, created or brought up to date (titles and marks change between sessions)."""
    _, title, title_hi, marks, topics = next(c for c in SYLLABUS[(subject.name, subject.grade)] if c[0] == number)
    chapter = db.scalar(select(Chapter).where(Chapter.subject_id == subject.id, Chapter.number == number))
    if not chapter:
        chapter = Chapter(subject_id=subject.id, number=number, title=title)
        db.add(chapter)
    chapter.title, chapter.title_hi, chapter.board_marks = title, title_hi, marks
    db.flush()
    for topic_name in topics:
        if not db.scalar(select(Topic).where(Topic.chapter_id == chapter.id, Topic.name == topic_name)):
            db.add(Topic(chapter_id=chapter.id, name=topic_name))
    db.flush()
    return chapter


def _seed_demo_chapter(db, chapter, key, notes):
    # One chapter quiz + a separate practice bank (approved questions not in the quiz).
    quiz = db.scalar(select(Quiz).where(Quiz.chapter_id == chapter.id, Quiz.kind == "chapter"))
    if not quiz:
        quiz = Quiz(chapter_id=chapter.id, title=f"{chapter.title}: Chapter Quiz", kind="chapter")
        db.add(quiz)
        db.flush()
    _add_questions(db, chapter, QUESTIONS.get(key, []), quiz)
    _add_questions(db, chapter, EXTRA_QUESTIONS.get(key, []))
    db.commit()

    # Sample study notes (written for the demo) -> searchable chunks for the AI tutor.
    mtitle = f"Sample notes (demo): {chapter.title}"
    material = db.scalar(select(Material).where(Material.chapter_id == chapter.id, Material.title == mtitle))
    if not material:
        material = Material(chapter_id=chapter.id, title=mtitle, file_path=f"content/sample/{notes}")
        db.add(material)
        db.flush()
    has_chunks = db.scalar(select(MaterialChunk.id).where(
        MaterialChunk.material_id == material.id, MaterialChunk.embed_model == llm.embed_tag()))
    if not has_chunks:
        ingest_material(db, material, CONTENT_DIR / "sample" / notes)
    db.commit()


def _seed_curriculum(db):
    subjects = {key: _subject(db, *key) for key in SYLLABUS}
    for key, subject_name, grade, number, notes in DEMO_CHAPTERS:
        chapter = _chapter(db, subjects[(subject_name, grade)], number)
        _seed_demo_chapter(db, chapter, key, notes)
    for (subject_name, grade), chapters in SYLLABUS.items():
        for number, *_ in chapters:
            _chapter(db, subjects[(subject_name, grade)], number)
    db.commit()


def main():
    Base.metadata.create_all(engine)
    add_missing_columns({"questions": {"variant": "VARCHAR(40)"}, "users": {"is_active": "BOOLEAN NOT NULL DEFAULT TRUE"},
                     "chapters": {"title_hi": "VARCHAR(200)", "board_marks": "INTEGER"}})
    with SessionLocal() as db:
        created = _seed_people(db)
        db.commit()
        _seed_curriculum(db)

    print(f"Seed complete. New users: {created or 'none (already seeded)'}")
    print("Demo logins (synthetic accounts): teacher1 (3 classes), teacher2 (9-A only), aarav, diya, kabir, admin1")
    print("Demo password: value of DEMO_PASSWORD (default 'demo1234')")


if __name__ == "__main__":
    main()
