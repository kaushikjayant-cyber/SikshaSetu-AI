"""Generate SYNTHETIC class histories for demos. None of this is real student data.

Run after seed_demo:   .venv/Scripts/python -m scripts.seed_synthetic
Fixed random seeds make every run produce the same story:

  * 10-A (25 demo students + Aarav, Diya, Kabir): "Discriminant and nature of roots" is a class-wide gap.
    Aarav is one of the students who struggle there; Diya is strong; Kabir struggles with solving by factorisation.
  * 10-B (22 demo students): "Chemical equations and balancing" (Science) is a class-wide gap.
  * 9-A  (20 demo students): "Factorisation and the factor theorem" is a class-wide gap.
  * Two teacher-set compulsory assignments (10-A due soon, 10-B already past due) with some submissions.
  * A few synthetic tutor questions ("doubts") per class, answered from the sample notes by keyword search
    (no AI calls), including some off-syllabus questions that are declined.
"""
import os
import random
from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.core.db import SessionLocal
from app.core.security import hash_password
from app.models import Assignment, Attempt, Chapter, Material, Question, Quiz, QuizQuestion, Response, SchoolClass, Subject, Topic, TutorLog, User
from app.services import rag

DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "demo1234")
WEAK_P = 0.20
IST_OFFSET = timedelta(hours=5, minutes=30)

# base probability that a typical student answers a question on this topic correctly
BASE = {
    "Solving by factorisation": 0.72, "Discriminant and nature of roots": 0.74,
    "nth term of an AP": 0.78, "Sum of first n terms": 0.66,
    "Mean of grouped data": 0.74, "Mode of grouped data": 0.82,
    "Chemical equations and balancing": 0.80, "Types of chemical reactions": 0.72,
    "Nutrition": 0.82, "Respiration": 0.74,
    "Reflection and spherical mirrors": 0.70, "Refraction and refractive index": 0.68,
    "Zeroes of a polynomial": 0.76, "Factorisation and the factor theorem": 0.74,
    "Linear equations": 0.80, "Solution of a linear equation": 0.78,
    "Surface area of a right circular cone": 0.72, "Volume of a right circular cone": 0.70,
    "Structural organisation of a cell": 0.82, "Cell organelles": 0.80,
    "Plant tissues": 0.72, "Animal tissues": 0.76,
    "Speed, velocity and acceleration": 0.76, "Equations of motion": 0.66,
}

# class -> (username prefix, display prefix, how many, weak topic, weak student numbers, seed base, max days back)
CLASS_PLANS = {
    "10-A": ("s", "Student", 25, "Discriminant and nature of roots", {1, 3, 4, 7, 9, 10, 13, 15, 18, 20, 22, 24},
             2026_000, 22),
    "10-B": ("b", "10-B Student", 22, "Chemical equations and balancing", {1, 2, 4, 6, 8, 9, 11, 14, 17, 19},
             3026_000, 40),
    "9-A": ("n", "9-A Student", 20, "Factorisation and the factor theorem", {2, 3, 5, 8, 10, 12, 15, 18, 19},
            4026_000, 40),
}
NAMED = {"aarav": ("weak", 101), "diya": ("strong", 102), "kabir": ("kabir", 103)}  # all in 10-A

DOUBTS = {  # chapter title -> questions students might ask (synthetic)
    "Quadratic Equations": ["What is the discriminant?", "How do I form a quadratic equation from a word problem?",
                            "When does a quadratic have equal roots?", "What is the quadratic formula?",
                            "How do I solve by factorisation?", "Is this chapter coming in the board exam?"],
    "Arithmetic Progressions": ["What is the common difference?", "How do I find the nth term of an AP?",
                                "What is the formula for the sum of n terms?", "What is compound interest?"],
    "Chemical Reactions and Equations": ["Why do we balance a chemical equation?", "What is a displacement reaction?",
                                         "What is the difference between oxidation and reduction?",
                                         "How can rusting be prevented?", "What is the pH of lemon juice?"],
    "Polynomials": ["What is the degree of a polynomial?", "How do I factorise x^2 + 5x + 6?",
                    "How do I check if x - 2 is a factor?", "What are algebraic identities?",
                    "How do I find the zero of a linear polynomial?", "What is the Pythagoras theorem?"],
}


def probabilities(kind: str, weak_topic: str | None, rng: random.Random) -> dict[str, float]:
    offset = rng.uniform(-0.08, 0.08)
    p = {t: min(0.95, max(0.1, b + offset)) for t, b in BASE.items()}
    if kind == "weak":
        p[weak_topic] = WEAK_P
    elif kind == "strong":
        p = {t: 0.93 for t in BASE}
    elif kind == "kabir":
        p = {t: min(0.9, b) for t, b in BASE.items()}
        p["Solving by factorisation"] = 0.2
    return p


def add_attempts(db, student: User, quizzes: list, prob: dict, rng: random.Random, attempts_each: int, max_days: int):
    for quiz, questions in quizzes:
        days = sorted(rng.sample(range(1, max_days), attempts_each), reverse=True)  # oldest first
        for d in days:
            when = datetime.now(timezone.utc).replace(hour=10, minute=0, second=0, microsecond=0) - timedelta(days=d)
            att = Attempt(quiz_id=quiz.id, student_id=student.id, submitted_at=when, total=len(questions))
            db.add(att)
            db.flush()
            score = 0
            for q, topic_name in questions:
                ok = rng.random() < prob[topic_name]
                score += ok
                sel = q.correct_index if ok else (q.correct_index + rng.randint(1, 3)) % 4
                db.add(Response(attempt_id=att.id, question_id=q.id, topic_id=q.topic_id,
                                selected_index=sel, is_correct=ok))
            att.score = score


def quizzes_for_grade(db, grade: int) -> list:
    topic_names = {t.id: t.name for t in db.scalars(select(Topic))}
    out = []
    rows = db.scalars(select(Quiz).join(Chapter, Chapter.id == Quiz.chapter_id)
                      .join(Subject, Subject.id == Chapter.subject_id)
                      .where(Quiz.kind == "chapter", Subject.grade == grade).order_by(Quiz.id)).all()
    for quiz in rows:
        qs = [db.get(Question, qq.question_id) for qq in db.scalars(
            select(QuizQuestion).where(QuizQuestion.quiz_id == quiz.id).order_by(QuizQuestion.position))]
        out.append((quiz, [(q, topic_names[q.topic_id]) for q in qs]))
    return out


def offline_answer(db, chapter_id: int, question: str) -> dict:
    """Answer a synthetic doubt from the sample notes by keyword search only (never spends AI quota)."""
    scored = rag.retrieve(db, chapter_id, question, lexical=True)
    threshold = rag.MIN_SCORE["local-hash-v1"]
    if not scored or scored[0][1] < threshold:
        return {"answer": rag.DECLINE["en"], "sources": [], "grounded": False}
    used = [(c, sc) for c, sc in scored if sc >= threshold][:3]
    return rag._extractive(db, used, "Most relevant passages from your approved material:", False)


def add_doubts(db, students: list[User], grade: int, rng: random.Random, how_many: int):
    with_notes = select(Material.chapter_id)  # only the demo chapters have notes for the tutor to answer from
    chapters = list(db.scalars(select(Chapter).join(Subject, Subject.id == Chapter.subject_id)
                               .where(Subject.grade == grade, Chapter.id.in_(with_notes)).order_by(Chapter.id)))
    for _ in range(how_many):
        st = rng.choice(students)
        ch = rng.choice(chapters)
        question = rng.choice(DOUBTS[ch.title])
        result = offline_answer(db, ch.id, question)
        when = datetime.now(timezone.utc) - timedelta(days=rng.randint(0, 13), hours=rng.randint(0, 8))
        db.add(TutorLog(student_id=st.id, chapter_id=ch.id, question=question, answer=result["answer"],
                        sources=result["sources"], grounded=result["grounded"], created_at=when,
                        helpful=rng.choice([True, True, None, False]) if result["grounded"] else None))


# Teacher-set class assignments (synthetic): (class, chapter, title, days until due, how many students submitted)
DEMO_ASSIGNMENTS = [
    ("10-A", "Quadratic Equations", "Weekly test: Quadratic Equations", 2, 17),
    ("10-B", "Chemical Reactions and Equations", "Science check: Chemical Reactions", -2, 19),
]


def add_demo_assignments(db):
    teacher = db.scalar(select(User).where(User.username == "teacher1"))
    for cname, chapter_title, title, due_days, n_submit in DEMO_ASSIGNMENTS:
        cls = db.scalar(select(SchoolClass).where(SchoolClass.name == cname))
        if db.scalar(select(Assignment.id).where(Assignment.class_id == cls.id, Assignment.title == title)):
            continue
        chapter = db.scalar(select(Chapter).join(Subject, Subject.id == Chapter.subject_id)
                            .where(Chapter.title == chapter_title, Subject.grade == cls.grade))
        questions = list(db.scalars(select(Question).where(Question.chapter_id == chapter.id,
                                                           Question.status == "approved").order_by(Question.id)))
        rng = random.Random(f"{cname}-{title}")
        picked = rng.sample(questions, min(8, len(questions)))
        now = datetime.now(timezone.utc)
        quiz = Quiz(chapter_id=chapter.id, title=title, kind="assigned", created_by=teacher.id)
        db.add(quiz)
        db.flush()
        for pos, q in enumerate(picked):
            db.add(QuizQuestion(quiz_id=quiz.id, question_id=q.id, position=pos))
        created = now - timedelta(days=5)
        due = (now + IST_OFFSET).replace(hour=17, minute=0, second=0, microsecond=0) - IST_OFFSET + timedelta(days=due_days)  # 5 pm IST
        db.add(Assignment(class_id=cls.id, quiz_id=quiz.id, title=title, compulsory=True,
                          instructions="Attempt all questions in one sitting.",
                          due_at=due, created_by=teacher.id, created_at=created))
        # Submissions fall between setting the assignment and the earlier of its due date and now (no late ones:
        # the app refuses submissions after the due date).
        start, end = created + timedelta(hours=2), min(due, now) - timedelta(hours=1)
        topic_names = {t.id: t.name for t in db.scalars(select(Topic))}
        prefix, _, _, weak_topic, weak_ids, seed, _ = CLASS_PLANS[cname]
        for i in range(1, n_submit + 1):   # numbered synthetic students only; Aarav/Diya/Kabir have not submitted
            st = db.scalar(select(User).where(User.username == f"{prefix}{i:02d}"))
            srng = random.Random(seed + 500 + i)
            prob = probabilities("weak" if i in weak_ids else "typical", weak_topic, srng)
            when = start + (end - start) * srng.random()
            att = Attempt(quiz_id=quiz.id, student_id=st.id, submitted_at=when, total=len(picked))
            db.add(att)
            db.flush()
            score = 0
            for q in picked:
                ok = srng.random() < prob[topic_names[q.topic_id]]
                score += ok
                db.add(Response(attempt_id=att.id, question_id=q.id, topic_id=q.topic_id,
                                selected_index=q.correct_index if ok else (q.correct_index + 1) % 4, is_correct=ok))
            att.score = score
        db.commit()
        print(f"Assignment for {cname}: '{title}' ({len(picked)} questions, {n_submit} submitted)")


def main():
    summary = []
    with SessionLocal() as db:
        for cname, (prefix, label, n, weak_topic, weak_ids, seed, max_days) in CLASS_PLANS.items():
            cls = db.scalar(select(SchoolClass).where(SchoolClass.name == cname))
            if cls is None:
                raise SystemExit("Run scripts.seed_demo first.")
            quizzes = quizzes_for_grade(db, cls.grade)
            created = []
            for i in range(1, n + 1):
                username = f"{prefix}{i:02d}"
                if db.scalar(select(User).where(User.username == username)):
                    continue
                st = User(name=f"{label} {i:02d} (demo)", username=username, role="student", class_id=cls.id,
                          password_hash=hash_password(DEMO_PASSWORD), is_demo=True)
                db.add(st)
                db.flush()
                rng = random.Random(seed + i)
                kind = "weak" if i in weak_ids else "typical"
                add_attempts(db, st, quizzes, probabilities(kind, weak_topic, rng), rng,
                             attempts_each=rng.choice([3, 3, 4]), max_days=max_days)
                created.append(st)

            if cname == "10-A":
                for username, (kind, s) in NAMED.items():
                    st = db.scalar(select(User).where(User.username == username))
                    if st and not db.scalar(select(Attempt.id).where(Attempt.student_id == st.id)):
                        rng = random.Random(s)  # fixed seed: reproducible demo
                        add_attempts(db, st, quizzes, probabilities(kind, weak_topic, rng), rng, 3, max_days)
                        created.append(st)
            if created:
                db.flush()
                add_doubts(db, created, cls.grade, random.Random(seed), how_many=max(8, len(created) // 2))
            db.commit()
            summary.append((cname, len(created)))

        add_demo_assignments(db)

        from app.services import analytics
        for cname, n_new in summary:
            cls = db.scalar(select(SchoolClass).where(SchoolClass.name == cname))
            ov = analytics.class_overview(db, cls)
            gaps = [t["name"] for t in ov["topics"] if t["class_gap"]]
            print(f"{cname}: {ov['kpis']['students']} students ({n_new} new histories), "
                  f"avg score {ov['kpis']['avg_score_pct']}%, class-wide gaps: {gaps or 'none'}")
    print("All of this is SYNTHETIC demo data.")


if __name__ == "__main__":
    main()
