"""Summaries built on top of the gap rules in analytics.py: subject-wise views, trends, activity, doubts.

Everything here is computed from stored quiz answers and tutor questions; nothing is estimated or invented.
Dates are bucketed in Indian Standard Time because the platform is built for Indian schools.
"""
from collections import defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (Attempt, Chapter, Material, Quiz, QuizQuestion, Response, SchoolClass, Subject, TutorLog, User,
                        teacher_classes)
from app.core.config import settings
from app.services import analytics

IST = timezone(timedelta(hours=5, minutes=30))
STATUS_ORDER = ("needs_support", "developing", "secure")  # worst first


def _local(dt: datetime) -> datetime:
    if dt.tzinfo is None:  # SQLite returns naive datetimes; we always store UTC
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST)


def _today() -> datetime:
    return datetime.now(IST)


def _mean(values):
    vals = [v for v in values if v is not None]
    return round(sum(vals) / len(vals), 3) if vals else None


def overall_status(statuses) -> str:
    """Worst status among topics that have enough evidence; 'insufficient' if none do."""
    for s in STATUS_ORDER:
        if s in statuses:
            return s
    return "insufficient"


# ------------------------------------------------------------------ subject-wise (class level)
def subject_summaries(topic_rows: list[dict]) -> list[dict]:
    groups: dict[int, dict] = {}
    for t in topic_rows:
        g = groups.setdefault(t["subject_id"], {"id": t["subject_id"], "name": t["subject"], "topics": 0,
                                                "gap_topics": 0, "needs_support": 0, "evidenced": 0, "_acc": []})
        g["topics"] += 1
        g["gap_topics"] += int(t["class_gap"])
        g["needs_support"] += t["needs_support"]
        g["evidenced"] += t["evidenced"]
        g["_acc"].append(t["avg_accuracy"])
    out = []
    for g in groups.values():
        g["avg_accuracy"] = _mean(g.pop("_acc"))
        out.append(g)
    return out


def student_subject_status(stats_by_student: dict, topic_rows: list[dict]) -> dict:
    """{student_id: {subject_id: worst evidenced status}}"""
    subject_of = {t["id"]: t["subject_id"] for t in topic_rows}
    out: dict = {}
    for sid, stats in stats_by_student.items():
        by_subject = defaultdict(list)
        for tid, st in stats.items():
            by_subject[subject_of[tid]].append(st["status"])
        out[sid] = {subj: overall_status(sts) for subj, sts in by_subject.items()}
    return out


# ------------------------------------------------------------------ trends and quiz activity
def weekly_trend(db: Session, student_ids: list[int], weeks: int = 6) -> list[dict]:
    """Average quiz score per week, oldest first. A week with no quizzes has avg_pct = None."""
    today = _today().date()
    start = today - timedelta(days=weeks * 7 - 1)
    buckets = [{"score": 0, "total": 0, "attempts": 0} for _ in range(weeks)]
    if student_ids:
        for a in db.scalars(select(Attempt).where(Attempt.student_id.in_(student_ids))):
            d = _local(a.submitted_at).date()
            if d < start or d > today:
                continue
            b = buckets[(d - start).days // 7]
            b["score"] += a.score
            b["total"] += a.total
            b["attempts"] += 1
    out = []
    for i, b in enumerate(buckets):
        week_start = start + timedelta(days=i * 7)
        out.append({"label": week_start.strftime("%d %b"), "week_start": week_start.isoformat(),
                    "avg_pct": round(100 * b["score"] / b["total"]) if b["total"] else None,
                    "attempts": b["attempts"]})
    return out


def recent_quizzes(db: Session, student_ids: list[int], class_size: int, days: int = 30, limit: int = 5) -> list[dict]:
    if not student_ids:
        return []
    since = datetime.now(timezone.utc) - timedelta(days=days)
    rows = db.execute(
        select(Attempt, Quiz, Chapter, Subject).join(Quiz, Quiz.id == Attempt.quiz_id)
        .join(Chapter, Chapter.id == Quiz.chapter_id).join(Subject, Subject.id == Chapter.subject_id)
        .where(Attempt.student_id.in_(student_ids), Quiz.kind.in_(("chapter", "assigned")))).all()
    groups: dict[int, dict] = {}
    for a, qz, ch, sub in rows:
        if _local(a.submitted_at) < _local(since):
            continue
        g = groups.setdefault(qz.id, {"quiz_id": qz.id, "title": qz.title, "chapter": ch.title, "subject": sub.name,
                                      "students": set(), "attempts": 0, "score": 0, "total": 0, "last": None})
        g["students"].add(a.student_id)
        g["attempts"] += 1
        g["score"] += a.score
        g["total"] += a.total
        when = _local(a.submitted_at)
        g["last"] = max(g["last"], when) if g["last"] else when
    out = []
    for g in sorted(groups.values(), key=lambda g: g["last"], reverse=True)[:limit]:
        out.append({"quiz_id": g["quiz_id"], "title": g["title"], "chapter": g["chapter"], "subject": g["subject"],
                    "students_attempted": len(g["students"]), "class_size": class_size, "attempts": g["attempts"],
                    "avg_pct": round(100 * g["score"] / g["total"]) if g["total"] else None,
                    "last_attempt": g["last"].date().isoformat()})
    return out


# ------------------------------------------------------------------ doubts (questions asked to the tutor)
def doubts_summary(db: Session, student_ids: list[int], days: int = 30) -> dict:
    """Aggregate, anonymous view of what students asked. No student names are included."""
    empty = {"total": 0, "answered": 0, "not_found": 0, "helpful": 0, "not_helpful": 0, "chapters": [],
             "not_found_recent": [], "recent": [], "days": days}
    if not student_ids:
        return empty
    since = _today() - timedelta(days=days)
    rows = db.execute(
        select(TutorLog, Chapter, Subject).join(Chapter, Chapter.id == TutorLog.chapter_id)
        .join(Subject, Subject.id == Chapter.subject_id)
        .where(TutorLog.student_id.in_(student_ids)).order_by(TutorLog.created_at.desc())).all()
    rows = [r for r in rows if _local(r[0].created_at) >= since]
    out = dict(empty)
    chapters: dict[int, dict] = {}
    for log, ch, sub in rows:
        out["total"] += 1
        out["answered"] += int(log.grounded)
        out["not_found"] += int(not log.grounded)
        out["helpful"] += int(log.helpful is True)
        out["not_helpful"] += int(log.helpful is False)
        c = chapters.setdefault(ch.id, {"chapter_id": ch.id, "chapter": ch.title, "subject": sub.name,
                                        "asked": 0, "not_found": 0})
        c["asked"] += 1
        c["not_found"] += int(not log.grounded)
        item = {"question": log.question, "chapter": ch.title, "subject": sub.name,
                "date": _local(log.created_at).date().isoformat(), "found": log.grounded}
        if len(out["recent"]) < 8:
            out["recent"].append(item)
        if not log.grounded and len(out["not_found_recent"]) < 8:
            out["not_found_recent"].append(item)
    out["chapters"] = sorted(chapters.values(), key=lambda c: -c["asked"])
    return out


# ------------------------------------------------------------------ teacher: all classes at once
def teacher_classes_for(db: Session, user: User) -> list[SchoolClass]:
    q = select(SchoolClass).order_by(SchoolClass.grade.desc(), SchoolClass.name)
    if user.role != "admin":
        q = q.join(teacher_classes, teacher_classes.c.class_id == SchoolClass.id).where(
            teacher_classes.c.teacher_id == user.id)
    return list(db.scalars(q))


def class_card(db: Session, cls: SchoolClass, overview: dict) -> dict:
    ids = [s["id"] for s in overview["students"]]
    since = datetime.now(timezone.utc) - timedelta(days=30)
    recent_attempts = sum(1 for a in db.scalars(select(Attempt).where(Attempt.student_id.in_(ids)))
                          if _local(a.submitted_at) >= _local(since)) if ids else 0
    return {
        "id": cls.id, "name": cls.name, "grade": cls.grade,
        "students": overview["kpis"]["students"], "active_students": overview["kpis"]["active_students"],
        "avg_score_pct": overview["kpis"]["avg_score_pct"], "attempts_30d": recent_attempts,
        "gap_topics": [t["name"] for t in overview["topics"] if t["class_gap"]],
        "students_needing_support": len(overview["students_needing_support"]),
        "subjects": [{"id": s["id"], "name": s["name"], "avg_accuracy": s["avg_accuracy"]}
                     for s in subject_summaries(overview["topics"])],
    }


def teacher_summary(db: Session, user: User) -> dict:
    cards, needing, trends, quizzes = [], [], [], []
    subject_acc: dict[str, list] = defaultdict(list)
    total_students = total_attempts = 0
    weighted_score = []
    for cls in teacher_classes_for(db, user):
        ov = analytics.class_overview(db, cls)
        card = class_card(db, cls, ov)
        cards.append(card)
        total_students += card["students"]
        total_attempts += card["attempts_30d"]
        if card["avg_score_pct"] is not None:
            weighted_score += [card["avg_score_pct"]] * max(card["active_students"], 1)
        for s in ov["students_needing_support"]:
            needing.append({**s, "class_id": cls.id, "class_name": cls.name})
        ids = [s["id"] for s in ov["students"]]
        trends.append({"class_id": cls.id, "class_name": cls.name, "points": weekly_trend(db, ids)})
        for q in recent_quizzes(db, ids, card["students"]):
            quizzes.append({**q, "class_id": cls.id, "class_name": cls.name})
        for s in subject_summaries(ov["topics"]):
            subject_acc[f"{s['name']} (Class {cls.grade})"].append(s["avg_accuracy"])
    needing.sort(key=lambda s: -len(s["topics"]))
    quizzes.sort(key=lambda q: q["last_attempt"], reverse=True)
    return {
        "kpis": {"classes": len(cards), "students": total_students, "attempts_30d": total_attempts,
                 "avg_score_pct": round(sum(weighted_score) / len(weighted_score)) if weighted_score else None,
                 "gap_topics": sum(len(c["gap_topics"]) for c in cards)},
        "classes": cards,
        "students_needing_support": needing[:10],
        "trends": trends,
        "subjects": [{"name": k, "avg_accuracy": _mean(v)} for k, v in subject_acc.items()],
        "recent_quizzes": quizzes[:6],
        "rules": analytics.rules(),
    }


# ------------------------------------------------------------------ student: subjects and activity
def student_subjects(db: Session, student: User) -> list[dict]:
    progress = analytics.student_progress(db, student)
    by_chapter = defaultdict(list)
    for t in progress:
        by_chapter[t["chapter_id"]].append(t)
    grade = student.school_class.grade if student.school_class else None
    q = select(Subject).order_by(Subject.name)
    if grade is not None:
        q = q.where(Subject.grade == grade)

    best: dict[int, dict] = {}
    for a, qz in db.execute(select(Attempt, Quiz).join(Quiz, Quiz.id == Attempt.quiz_id)
                            .where(Attempt.student_id == student.id, Quiz.kind == "chapter")):
        pct = round(100 * a.score / a.total) if a.total else 0
        b = best.setdefault(qz.id, {"best_pct": pct, "attempts": 0})
        b["best_pct"] = max(b["best_pct"], pct)
        b["attempts"] += 1
    quiz_rows = db.execute(select(Quiz.id, Quiz.chapter_id, Quiz.title).where(Quiz.kind == "chapter")).all()
    counts = defaultdict(int)
    for qid, in db.execute(select(QuizQuestion.quiz_id)):
        counts[qid] += 1
    quiz_of = {cid: {"id": qid, "title": title, "question_count": counts[qid], **best.get(qid, {"best_pct": None, "attempts": 0})}
               for qid, cid, title in quiz_rows}

    noted = chapters_with_notes(db)
    out = []
    for sub in db.scalars(q):
        chapters, all_topics = [], []
        for ch in sub.chapters:
            topics = by_chapter.get(ch.id, [])
            all_topics += topics
            chapters.append({
                "id": ch.id, "number": ch.number, "title": ch.title, "title_hi": ch.title_hi,
                "board_marks": ch.board_marks, "has_notes": ch.id in noted,
                "topics": [{"id": t["id"], "name": t["name"], "status": t["status"], "accuracy": t["accuracy"],
                            "responses": t["responses"]} for t in topics],
                "mastery": _mean(t["accuracy"] for t in topics if t["status"] != "insufficient"),
                "coverage": round(sum(1 for t in topics if t["responses"]) / len(topics), 3) if topics else 0,
                "quiz": quiz_of.get(ch.id),
            })
        # Topics never answered are "not started", not "not enough evidence", so the whole syllabus doesn't swamp the bar.
        status_counts = {s: sum(1 for t in all_topics if t["status"] == s and t["responses"])
                         for s in ("needs_support", "developing", "secure", "insufficient")}
        status_counts["not_started"] = sum(1 for t in all_topics if not t["responses"])
        out.append({
            "id": sub.id, "name": sub.name, "grade": sub.grade, "chapters": chapters, **board_info(sub),
            "mastery": _mean(t["accuracy"] for t in all_topics if t["status"] != "insufficient"),
            "status_counts": status_counts, "topics": len(all_topics),
            "focus_topics": [{"id": t["id"], "name": t["name"], "chapter_id": t["chapter_id"]}
                             for t in all_topics if t["status"] == "needs_support"],
        })
    return out


def chapters_with_notes(db: Session) -> set[int]:
    """Chapters with at least one ready study material, so the AI tutor has something to answer from."""
    return set(db.scalars(select(Material.chapter_id).where(Material.status == "ready").distinct()))


BOARD_PAPER_MARKS = {9: 100, 10: 80}  # RBSE theory papers, Maths and Science (2026-27 syllabus)


def board_info(subject: Subject) -> dict:
    """Board name, session and the marks of the whole theory paper (the app may hold only some of its chapters)."""
    return {"board": settings.board_name, "session": settings.syllabus_session, "board_total": BOARD_PAPER_MARKS.get(subject.grade)}


CALENDAR_WEEKS = 26


def student_activity(db: Session, student: User, days: int = 7) -> dict:
    today = _today().date()
    active_days: set = set()
    per_day = defaultdict(lambda: {"answers": 0, "correct": 0, "doubts": 0})
    for at, ok in db.execute(select(Attempt.submitted_at, Response.is_correct)
                             .join(Response, Response.attempt_id == Attempt.id)
                             .where(Attempt.student_id == student.id)):
        d = _local(at).date()
        active_days.add(d)
        per_day[d]["answers"] += 1
        per_day[d]["correct"] += int(ok)
    for (at,) in db.execute(select(TutorLog.created_at).where(TutorLog.student_id == student.id)):
        d = _local(at).date()
        active_days.add(d)
        per_day[d]["doubts"] += 1

    # Streak: consecutive active days ending today (or yesterday, so it is not lost before today's study).
    streak = 0
    day = today if today in active_days else today - timedelta(days=1)
    while day in active_days:
        streak += 1
        day -= timedelta(days=1)

    # Longest run of consecutive active days, ever.
    longest = run = 0
    prev = None
    for d in sorted(active_days):
        run = run + 1 if prev and d - prev == timedelta(days=1) else 1
        longest = max(longest, run)
        prev = d

    series = []
    for i in range(days - 1, -1, -1):
        d = today - timedelta(days=i)
        series.append({"date": d.isoformat(), "label": d.strftime("%a"), **per_day[d]})

    # Streak calendar: whole weeks (Monday first) up to today, for the coloured-block chart.
    start = today - timedelta(days=today.weekday() + 7 * (CALENDAR_WEEKS - 1))
    calendar = []
    d = start
    while d <= today:
        c = per_day.get(d)
        calendar.append({"date": d.isoformat(), "answers": c["answers"] if c else 0, "doubts": c["doubts"] if c else 0})
        d += timedelta(days=1)
    return {"days": series, "streak_days": streak, "longest_streak": longest, "calendar": calendar,
            "active_days_in_calendar": sum(1 for c in calendar if c["answers"] or c["doubts"]),
            "active_days_this_week": sum(1 for s in series if s["answers"] or s["doubts"]),
            "answers_this_week": sum(s["answers"] for s in series),
            "doubts_this_week": sum(s["doubts"] for s in series)}
