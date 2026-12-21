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
from scripts.seed_questions import EXTRA_QUESTIONS, QUESTIONS

CONTENT_DIR = BACKEND_DIR.parent / "content"
DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "demo1234")

# NOTE: replace chapters/topics with the school's actual syllabus once confirmed.
# Order matters for stable ids: Class 10 Maths must stay first (tests and the demo script rely on it).
CURRICULUM = [
    ("Mathematics", 10, [
        ("math10-1", 1, "Quadratic Equations", "ch1_quadratic_equations.txt", [
            "Standard form and identifying quadratics",
            "Solving by factorisation",
            "Solving by completing the square",
            "Quadratic formula",
            "Discriminant and nature of roots",
        ]),
        ("math10-2", 2, "Arithmetic Progressions", "ch2_arithmetic_progressions.txt", [
            "Identifying an AP and common difference",
            "nth term of an AP",
            "Sum of first n terms",
            "Word problems on AP",
        ]),
    ]),
    ("Science", 10, [
        ("sci10-1", 1, "Chemical Reactions and Equations", "sci10_ch1_chemical_reactions.txt", [
            "Chemical equations and balancing",
            "Types of chemical reactions",
            "Oxidation and reduction",
            "Corrosion and rancidity",
        ]),
    ]),
    ("Mathematics", 9, [
        ("math9-2", 2, "Polynomials", "math9_ch2_polynomials.txt", [
            "Degree and types of polynomials",
            "Zeroes of a polynomial",
            "Remainder and factor theorem",
            "Algebraic identities",
        ]),
    ]),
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


def _seed_curriculum(db):
    for subject_name, grade, chapters in CURRICULUM:
        subject = db.scalar(select(Subject).where(Subject.name == subject_name, Subject.grade == grade))
        if not subject:
            subject = Subject(name=subject_name, grade=grade)
            db.add(subject)
            db.flush()
        for key, number, title, notes, topics in chapters:
            chapter = db.scalar(select(Chapter).where(Chapter.subject_id == subject.id, Chapter.number == number))
            if not chapter:
                chapter = Chapter(subject_id=subject.id, number=number, title=title)
                db.add(chapter)
                db.flush()
            for topic_name in topics:
                if not db.scalar(select(Topic).where(Topic.chapter_id == chapter.id, Topic.name == topic_name)):
                    db.add(Topic(chapter_id=chapter.id, name=topic_name))
            db.flush()

            # One chapter quiz + a separate practice bank (approved questions not in the quiz).
            quiz = db.scalar(select(Quiz).where(Quiz.chapter_id == chapter.id, Quiz.kind == "chapter"))
            if not quiz:
                quiz = Quiz(chapter_id=chapter.id, title=f"{title}: Chapter Quiz", kind="chapter")
                db.add(quiz)
                db.flush()
            _add_questions(db, chapter, QUESTIONS.get(key, []), quiz)
            _add_questions(db, chapter, EXTRA_QUESTIONS.get(key, []))
            db.commit()

            # Sample study notes (written for the demo) -> searchable chunks for the AI tutor.
            mtitle = f"Sample notes (demo): {title}"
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


def main():
    Base.metadata.create_all(engine)
    add_missing_columns({"questions": {"variant": "VARCHAR(40)"}, "users": {"is_active": "BOOLEAN NOT NULL DEFAULT TRUE"}})
    with SessionLocal() as db:
        created = _seed_people(db)
        db.commit()
        _seed_curriculum(db)

    print(f"Seed complete. New users: {created or 'none (already seeded)'}")
    print("Demo logins (synthetic accounts): teacher1 (3 classes), teacher2 (9-A only), aarav, diya, kabir, admin1")
    print("Demo password: value of DEMO_PASSWORD (default 'demo1234')")


if __name__ == "__main__":
    main()
