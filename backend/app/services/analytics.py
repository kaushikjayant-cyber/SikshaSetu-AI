"""Learning-gap detection. Transparent rules only: no machine learning, no hidden scores.

A student's status on a topic is computed from their LAST `WINDOW` responses on that topic.
We refuse to label anyone until there is enough evidence (see MIN_RESPONSES / MIN_ATTEMPTS).
All thresholds live here so they can be explained, reviewed and changed in one place.
"""
from collections import Counter, defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (Attempt, Chapter, Intervention, Question, Quiz, Response, SchoolClass, Subject,
                        Topic, User)

# ---- thresholds (shown to teachers and students in the UI via /analytics/rules) ----
WINDOW = 10                  # look at the most recent N responses on a topic
MIN_RESPONSES = 5            # need at least this many responses in the window...
MIN_ATTEMPTS = 2             # ...spread over at least this many separate quiz attempts
NEEDS_SUPPORT_BELOW = 0.50   # accuracy below 50%  -> "needs support"
SECURE_AT = 0.75             # accuracy 75% or more -> "secure"; in between -> "developing"
CLASS_GAP_SHARE = 0.40       # class-wide gap if >= 40% of students with enough evidence need support
MIN_CLASS_STUDENTS = 3       # ...and at least this many students have enough evidence

STATUS_LABEL = {"needs_support": "Needs support", "developing": "Developing", "secure": "Secure",
                "insufficient": "Not enough evidence yet"}


def rules() -> dict:
    return {
        "window": WINDOW, "min_responses": MIN_RESPONSES, "min_attempts": MIN_ATTEMPTS,
        "needs_support_below": NEEDS_SUPPORT_BELOW, "secure_at": SECURE_AT,
        "class_gap_share": CLASS_GAP_SHARE, "min_class_students": MIN_CLASS_STUDENTS,
        "text": (f"A topic is judged from a student's last {WINDOW} answers on it, and only once there are at least "
                 f"{MIN_RESPONSES} answers from at least {MIN_ATTEMPTS} separate quizzes. Below "
                 f"{int(NEEDS_SUPPORT_BELOW * 100)}% = needs support; {int(NEEDS_SUPPORT_BELOW * 100)}–"
                 f"{int(SECURE_AT * 100) - 1}% = developing; {int(SECURE_AT * 100)}% or more = secure. A topic is a "
                 f"class-wide gap when at least {int(CLASS_GAP_SHARE * 100)}% of students with enough evidence "
                 f"(minimum {MIN_CLASS_STUDENTS}) need support. These are suggestions for the teacher, not decisions."),
    }


def classify(rows: list[tuple]) -> dict:
    """rows: [(is_correct, attempt_id, submitted_at)] newest first, for ONE student and ONE topic."""
    window = rows[:WINDOW]
    n = len(window)
    correct = sum(1 for r in window if r[0])
    attempts = len({r[1] for r in window})
    accuracy = correct / n if n else None
    if n < MIN_RESPONSES or attempts < MIN_ATTEMPTS:
        status = "insufficient"
    elif accuracy < NEEDS_SUPPORT_BELOW:
        status = "needs_support"
    elif accuracy < SECURE_AT:
        status = "developing"
    else:
        status = "secure"
    dates = sorted({r[2].date().isoformat() for r in window if r[2]})
    return {"status": status, "label": STATUS_LABEL[status], "responses": n, "correct": correct,
            "attempts": attempts, "accuracy": None if accuracy is None else round(accuracy, 3),
            "attempt_dates": dates, "needed_responses": MIN_RESPONSES, "needed_attempts": MIN_ATTEMPTS}


def load_rows(db: Session, student_ids: list[int]) -> dict:
    """{(student_id, topic_id): [(is_correct, attempt_id, submitted_at), ...]} newest first."""
    out: dict = defaultdict(list)
    if not student_ids:
        return out
    q = (select(Attempt.student_id, Response.topic_id, Response.is_correct, Attempt.id, Attempt.submitted_at)
         .join(Response, Response.attempt_id == Attempt.id)
         .where(Attempt.student_id.in_(student_ids))
         .order_by(Attempt.submitted_at.desc(), Response.id.desc()))
    for sid, tid, ok, aid, at in db.execute(q):
        out[(sid, tid)].append((ok, aid, at))
    return out


def topics_for_grade(db: Session, grade: int | None) -> list[dict]:
    q = (select(Topic, Chapter, Subject).join(Chapter, Chapter.id == Topic.chapter_id)
         .join(Subject, Subject.id == Chapter.subject_id).order_by(Subject.name, Chapter.number, Topic.id))
    if grade is not None:
        q = q.where(Subject.grade == grade)
    return [{"id": t.id, "name": t.name, "chapter_id": c.id, "chapter": c.title, "chapter_number": c.number,
             "subject_id": s.id, "subject": s.name}
            for t, c, s in db.execute(q)]


def recommendation(stats: dict) -> str:
    s = stats["status"]
    if s == "needs_support":
        return "Practise this topic with a short set of questions, then ask the AI assistant about anything unclear."
    if s == "developing":
        return "You are getting there. A little more practice will help."
    if s == "secure":
        return "Looking good. Keep it up."
    return (f"Not enough evidence yet ({stats['responses']} answer(s) from {stats['attempts']} quiz(zes)). "
            f"We need {MIN_RESPONSES} answers from {MIN_ATTEMPTS} quizzes before giving guidance.")


def student_progress(db: Session, student: User) -> list[dict]:
    grade = student.school_class.grade if student.school_class else None
    rows = load_rows(db, [student.id])
    out = []
    for t in topics_for_grade(db, grade):
        stats = classify(rows.get((student.id, t["id"]), []))
        out.append({**t, **stats, "recommendation": recommendation(stats)})
    return out


def _attempt_summary(db: Session, student_ids: list[int]) -> dict:
    """{student_id: {"attempts": n, "pct": mean score %, "last": iso date}}"""
    out: dict = {}
    if not student_ids:
        return out
    for a in db.scalars(select(Attempt).where(Attempt.student_id.in_(student_ids)).order_by(Attempt.submitted_at)):
        d = out.setdefault(a.student_id, {"attempts": 0, "score": 0, "total": 0, "last": None})
        d["attempts"] += 1
        d["score"] += a.score
        d["total"] += a.total
        d["last"] = a.submitted_at.isoformat()
    return {sid: {"attempts": d["attempts"], "avg_score_pct": round(100 * d["score"] / d["total"]) if d["total"] else None,
                  "last_attempt": d["last"]} for sid, d in out.items()}


def class_overview(db: Session, school_class: SchoolClass) -> dict:
    students = list(db.scalars(select(User).where(User.class_id == school_class.id, User.role == "student", User.is_active.is_(True))
                               .order_by(User.name)))
    ids = [s.id for s in students]
    rows = load_rows(db, ids)
    topics = topics_for_grade(db, school_class.grade)
    summary = _attempt_summary(db, ids)

    per_student = []
    for s in students:
        stats = {t["id"]: classify(rows.get((s.id, t["id"]), [])) for t in topics}
        weak = [t["name"] for t in topics if stats[t["id"]]["status"] == "needs_support"]
        per_student.append({"id": s.id, "name": s.name, "needs_support_topics": weak, "stats": stats,
                            **summary.get(s.id, {"attempts": 0, "avg_score_pct": None, "last_attempt": None})})

    topic_rows = []
    for t in topics:
        counts = Counter(p["stats"][t["id"]]["status"] for p in per_student)
        evidenced = counts["needs_support"] + counts["developing"] + counts["secure"]
        accs = [p["stats"][t["id"]]["accuracy"] for p in per_student if p["stats"][t["id"]]["status"] != "insufficient"]
        share = counts["needs_support"] / evidenced if evidenced else 0
        topic_rows.append({
            **t, "needs_support": counts["needs_support"], "developing": counts["developing"],
            "secure": counts["secure"], "insufficient": counts["insufficient"], "evidenced": evidenced,
            "answered": sum(1 for p in per_student if p["stats"][t["id"]]["responses"]),  # students with any answer
            "avg_accuracy": round(sum(accs) / len(accs), 3) if accs else None,
            "class_gap": evidenced >= MIN_CLASS_STUDENTS and share >= CLASS_GAP_SHARE,
            "needs_support_share": round(share, 3),
        })

    needing = sorted(({"id": p["id"], "name": p["name"], "topics": p["needs_support_topics"]}
                      for p in per_student if p["needs_support_topics"]), key=lambda x: -len(x["topics"]))
    scored = [p["avg_score_pct"] for p in per_student if p["avg_score_pct"] is not None]
    return {
        "class": {"id": school_class.id, "name": school_class.name, "grade": school_class.grade},
        "kpis": {"students": len(students), "active_students": sum(1 for p in per_student if p["attempts"]),
                 "attempts": sum(p["attempts"] for p in per_student),
                 "avg_score_pct": round(sum(scored) / len(scored)) if scored else None,
                 "gap_topics": sum(1 for t in topic_rows if t["class_gap"])},
        "topics": topic_rows,
        "students": [{k: v for k, v in p.items() if k != "stats"} for p in per_student],
        "students_needing_support": needing,
        "rules": rules(),
        "_stats": {p["id"]: p["stats"] for p in per_student},  # internal; stripped by the router
    }


def sync_interventions(db: Session, school_class: SchoolClass, overview: dict, teacher_id: int) -> list[dict]:
    """Create/refresh SUGGESTED interventions for class-wide gaps. The teacher decides what happens next."""
    names = {s["id"]: s["name"] for s in overview["students"]}
    existing = {iv.topic_id: iv for iv in db.scalars(select(Intervention).where(Intervention.class_id == school_class.id))}
    gaps = {t["id"]: t for t in overview["topics"] if t["class_gap"]}

    for tid, t in gaps.items():
        weak_ids = [sid for sid, stats in overview["_stats"].items() if stats[tid]["status"] == "needs_support"]
        note = (f"{t['needs_support']} of {t['evidenced']} students with enough evidence are below "
                f"{int(NEEDS_SUPPORT_BELOW * 100)}% on “{t['name']}”. Suggestion: re-teach this topic in class, "
                f"then assign the targeted practice set. Check the evidence before deciding.")
        iv = existing.get(tid)
        if iv is None:
            db.add(Intervention(teacher_id=teacher_id, class_id=school_class.id, topic_id=tid,
                                student_ids=weak_ids, note=note, status="suggested"))
        elif iv.status == "suggested":
            iv.student_ids, iv.note = weak_ids, note  # teacher's own decisions are never overwritten
    for tid, iv in existing.items():
        if tid not in gaps and iv.status == "suggested":
            db.delete(iv)  # the gap closed before the teacher acted
    db.commit()

    topic_names = {t["id"]: t for t in overview["topics"]}
    out = []
    for iv in db.scalars(select(Intervention).where(Intervention.class_id == school_class.id).order_by(Intervention.id)):
        t = topic_names.get(iv.topic_id, {})
        out.append({"id": iv.id, "topic_id": iv.topic_id, "topic": t.get("name", ""), "chapter": t.get("chapter", ""),
                    "status": iv.status, "note": iv.note, "created_at": iv.created_at.isoformat(),
                    "students": [{"id": sid, "name": names.get(sid, "")} for sid in iv.student_ids]})
    return out


def student_detail(db: Session, student: User, school_class: SchoolClass) -> dict:
    rows = load_rows(db, [student.id])
    topics = topics_for_grade(db, school_class.grade)
    missed = defaultdict(list)
    q = (select(Response.topic_id, Question.stem, Attempt.submitted_at)
         .join(Attempt, Attempt.id == Response.attempt_id).join(Question, Question.id == Response.question_id)
         .where(Attempt.student_id == student.id, Response.is_correct == False)  # noqa: E712
         .order_by(Attempt.submitted_at.desc(), Response.id.desc()))
    for tid, stem, at in db.execute(q):
        if len(missed[tid]) < 3:
            missed[tid].append({"question": stem, "date": at.date().isoformat()})
    out_topics = []
    for t in topics:
        stats = classify(rows.get((student.id, t["id"]), []))
        out_topics.append({**t, **stats, "recent_missed": missed.get(t["id"], [])})
    attempts = db.execute(
        select(Attempt, Quiz).join(Quiz, Quiz.id == Attempt.quiz_id)
        .where(Attempt.student_id == student.id).order_by(Attempt.submitted_at.desc())).all()
    return {"student": {"id": student.id, "name": student.name}, "topics": out_topics,
            "attempts": [{"id": a.id, "quiz": qz.title, "score": a.score, "total": a.total,
                          "date": a.submitted_at.date().isoformat()} for a, qz in attempts],
            "rules": rules()}
