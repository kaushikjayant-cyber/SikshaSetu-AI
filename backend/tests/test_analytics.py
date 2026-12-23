from datetime import datetime, timedelta, timezone

import pytest

from app.core.db import SessionLocal
from app.core.security import hash_password
from app.models import Attempt, Question, Response, SchoolClass, User, teacher_classes
from app.services import analytics
from app.services.analytics import classify
from scripts import seed_demo

NOW = datetime(2026, 12, 20, tzinfo=timezone.utc)
DISCRIMINANT = 3  # topic id in the seed data (Class 10 Maths Ch 4: "Discriminant and nature of roots")
FACTORISATION = 2  # a topic the test students never answer


def rows(pattern, attempts=2):
    """pattern like 'cccww' (c=correct) -> classify() input, newest first, spread over `attempts` attempts."""
    return [(ch == "c", i % attempts, NOW - timedelta(days=i % attempts)) for i, ch in enumerate(pattern)]


# ------------------------------------------------------------------ the rules
@pytest.mark.parametrize("pattern,attempts,expected", [
    ("cccc", 2, "insufficient"),            # only 4 answers: never labelled
    ("wwwww", 1, "insufficient"),           # 5 answers but all from a single quiz
    ("wwwwc", 2, "needs_support"),          # 1/5 = 20%
    ("ccwww", 2, "needs_support"),          # 2/5 = 40%
    ("cwcwc", 2, "developing"),             # 3/5 = 60%
    ("ccccw", 2, "secure"),                 # 4/5 = 80%
])
def test_classification_thresholds(pattern, attempts, expected):
    assert classify(rows(pattern, attempts))["status"] == expected


@pytest.mark.parametrize("pattern,expected", [
    ("ccccwwwwww", "needs_support"),   # 4/10 = 40%
    ("cwcwcwcwcw", "developing"),      # 5/10 = exactly 50% is NOT below 50%
    ("cccccccwww", "developing"),      # 7/10 = 70%
    ("ccccccccww", "secure"),          # 8/10 = 80%
])
def test_boundaries_over_a_full_window(pattern, expected):
    assert classify(rows(pattern))["status"] == expected


def test_exactly_75_percent_is_secure():
    r = [(True, i % 2, NOW) for i in range(6)] + [(False, 0, NOW) for _ in range(2)]  # 6/8 = 75%
    assert classify(r)["status"] == "secure"


def test_only_the_latest_window_counts():
    newest_first = rows("c" * 10) + rows("w" * 10)  # 10 recent correct, 10 old wrong
    s = classify(newest_first)
    assert s["responses"] == analytics.WINDOW and s["accuracy"] == 1.0 and s["status"] == "secure"


def test_no_data_is_insufficient_never_a_label():
    s = classify([])
    assert s["status"] == "insufficient" and s["accuracy"] is None and s["responses"] == 0


# ------------------------------------------------------------------ API with controlled data
def _make_world(prefix, outcomes):
    """Create a class, a teacher and one student per outcome pattern for the discriminant topic.

    outcomes: list of strings like 'wwwcw'; they are split over two attempts per student.
    """
    with SessionLocal() as db:
        cls = SchoolClass(name=f"{prefix}-class", grade=10)
        db.add(cls)
        db.flush()
        teacher = User(name=f"{prefix} teacher", username=f"{prefix}_t", role="teacher",
                       password_hash=hash_password(seed_demo.DEMO_PASSWORD), is_demo=True)
        db.add(teacher)
        db.flush()
        db.execute(teacher_classes.insert().values(teacher_id=teacher.id, class_id=cls.id))
        qids = [q.id for q in db.query(Question).filter_by(topic_id=DISCRIMINANT, status="approved")]
        student_ids = []
        for i, pattern in enumerate(outcomes):
            st = User(name=f"{prefix} student {i}", username=f"{prefix}_s{i}", role="student", class_id=cls.id,
                      password_hash=hash_password(seed_demo.DEMO_PASSWORD), is_demo=True)
            db.add(st)
            db.flush()
            student_ids.append(st.id)
            for a_idx, chunk in enumerate([pattern[: len(pattern) // 2], pattern[len(pattern) // 2:]]):
                att = Attempt(quiz_id=1, student_id=st.id, score=0, total=len(chunk),
                              submitted_at=NOW - timedelta(days=2 - a_idx))
                db.add(att)
                db.flush()
                for j, ch in enumerate(chunk):
                    db.add(Response(attempt_id=att.id, question_id=qids[j % len(qids)], topic_id=DISCRIMINANT,
                                    selected_index=0, is_correct=ch == "c"))
                att.score = chunk.count("c")
        db.commit()
        return cls.id, student_ids


def test_student_progress_shows_evidence(client, auth):
    cid, sids = _make_world("prog", ["wwwwwwwwww"])
    r = client.get("/me/progress", headers=auth("prog_s0"))
    assert r.status_code == 200
    topic = next(t for t in r.json()["topics"] if t["id"] == DISCRIMINANT)
    assert topic["status"] == "needs_support" and topic["responses"] == 10 and topic["attempts"] == 2
    assert "Practi" in topic["recommendation"]
    untouched = next(t for t in r.json()["topics"] if t["id"] == FACTORISATION)
    assert untouched["status"] == "insufficient" and "Not enough evidence" in untouched["recommendation"]
    assert client.get("/me/progress", headers=auth("teacher1")).status_code == 403


def test_class_gap_flagged_when_enough_students_struggle(client, auth):
    cid, _ = _make_world("gap", ["wwwwwwwwww", "wwwwwwwwwc", "wwwwwcwwww", "cccccccccc", "cccccccccc"])
    d = client.get(f"/teacher/classes/{cid}/overview", headers=auth("gap_t")).json()
    t = next(t for t in d["topics"] if t["id"] == DISCRIMINANT)
    assert (t["needs_support"], t["secure"], t["evidenced"]) == (3, 2, 5) and t["class_gap"] is True
    assert d["kpis"]["students"] == 5 and d["kpis"]["gap_topics"] == 1
    assert len(d["students_needing_support"]) == 3
    assert [iv["topic_id"] for iv in d["interventions"]] == [DISCRIMINANT]
    assert d["interventions"][0]["status"] == "suggested" and len(d["interventions"][0]["students"]) == 3
    assert "_stats" not in d and "rules" in d


def test_no_class_gap_with_too_few_students_or_small_share(client, auth):
    cid, _ = _make_world("small", ["wwwwwwwwww", "wwwwwwwwww"])  # only 2 students have evidence
    d = client.get(f"/teacher/classes/{cid}/overview", headers=auth("small_t")).json()
    assert next(t for t in d["topics"] if t["id"] == DISCRIMINANT)["class_gap"] is False and d["interventions"] == []
    cid2, _ = _make_world("share", ["wwwwwwwwww", "cccccccccc", "cccccccccc", "cccccccccc", "cccccccccc"])  # 20%
    d2 = client.get(f"/teacher/classes/{cid2}/overview", headers=auth("share_t")).json()
    assert next(t for t in d2["topics"] if t["id"] == DISCRIMINANT)["class_gap"] is False


def test_interventions_are_teacher_controlled_and_not_overwritten(client, auth):
    cid, _ = _make_world("iv", ["wwwwwwwwww", "wwwwwwwwww", "wwwwwwwwww"])
    t = auth("iv_t")
    iv = client.get(f"/teacher/classes/{cid}/overview", headers=t).json()["interventions"][0]
    assert client.patch(f"/teacher/interventions/{iv['id']}", json={"status": "planned"}, headers=t).json()["status"] == "planned"
    again = client.get(f"/teacher/classes/{cid}/overview", headers=t).json()["interventions"]
    assert len(again) == 1 and again[0]["status"] == "planned"   # refresh keeps the teacher's decision
    assert client.patch(f"/teacher/interventions/{iv['id']}", json={"status": "bogus"}, headers=t).status_code == 422
    assert client.patch(f"/teacher/interventions/{iv['id']}", json={"status": "done"},
                        headers=auth("aarav")).status_code == 403  # students cannot touch interventions


def test_student_detail_has_evidence_and_missed_questions(client, auth):
    cid, sids = _make_world("det", ["wwwwwwwwww", "cccccccccc", "cccccccccc"])
    d = client.get(f"/teacher/classes/{cid}/students/{sids[0]}", headers=auth("det_t")).json()
    t = next(t for t in d["topics"] if t["id"] == DISCRIMINANT)
    assert t["status"] == "needs_support" and t["responses"] == 10 and len(t["attempt_dates"]) == 2
    assert 1 <= len(t["recent_missed"]) <= 3 and len(d["attempts"]) == 2


# ------------------------------------------------------------------ access control
def test_teacher_cannot_see_other_teachers_class(client, auth):
    cid, sids = _make_world("own", ["wwwwwwwwww"] * 3)
    other_cid, _ = _make_world("other", ["cccccccccc"] * 3)
    t = auth("own_t")
    assert client.get(f"/teacher/classes/{cid}/overview", headers=t).status_code == 200
    for path in (f"/teacher/classes/{other_cid}/overview", f"/teacher/classes/{other_cid}/report.csv"):
        assert client.get(path, headers=t).status_code == 403
    assert client.get(f"/teacher/classes/{cid}/students/{sids[0]}", headers=auth("other_t")).status_code == 403
    # a student id from another class is not reachable through your own class id
    other_students = client.get(f"/teacher/classes/{other_cid}/overview", headers=auth("other_t")).json()["students"]
    assert client.get(f"/teacher/classes/{cid}/students/{other_students[0]['id']}", headers=t).status_code == 404
    # and cannot change another class's interventions
    iv = client.get(f"/teacher/classes/{cid}/overview", headers=t).json()["interventions"][0]
    assert client.patch(f"/teacher/interventions/{iv['id']}", json={"status": "dismissed"},
                        headers=auth("other_t")).status_code == 403


def test_students_and_anonymous_blocked_admin_allowed(client, auth):
    cid, _ = _make_world("acl", ["wwwwwwwwww"] * 3)
    assert client.get(f"/teacher/classes/{cid}/overview", headers=auth("aarav")).status_code == 403
    assert client.get(f"/teacher/classes/{cid}/overview").status_code == 401
    assert client.get(f"/teacher/classes/{cid}/overview", headers=auth("admin1")).status_code == 200
    assert client.get("/teacher/classes", headers=auth("aarav")).status_code == 403
    mine = client.get("/teacher/classes", headers=auth("acl_t")).json()
    assert [c["id"] for c in mine] == [cid]
    assert client.get("/teacher/classes/9999/overview", headers=auth("admin1")).status_code == 403


def test_csv_report_and_formula_injection_guard(client, auth):
    cid, sids = _make_world("csv", ["wwwwwwwwww"])
    with SessionLocal() as db:
        db.get(User, sids[0]).name = '=HYPERLINK("http://evil","x")'
        db.commit()
    r = client.get(f"/teacher/classes/{cid}/report.csv", headers=auth("csv_t"))
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    lines = r.text.strip().splitlines()
    assert lines[0].startswith("Student,Topic,Status")
    assert lines[1].startswith("\"'=HYPERLINK") or lines[1].startswith("'=HYPERLINK")
    assert "Needs support" in r.text
    assert client.get(f"/teacher/classes/{cid}/report.csv", headers=auth("aarav")).status_code == 403


def test_rules_endpoint_matches_code(client, auth):
    r = client.get("/analytics/rules", headers=auth("aarav")).json()
    assert r["min_responses"] == analytics.MIN_RESPONSES and r["needs_support_below"] == 0.5
    assert client.get("/analytics/rules").status_code == 401


def test_practice_feeds_back_into_progress(client, auth):
    """Identify -> Improve -> Measure: answering a practice quiz adds evidence to that topic."""
    h = auth("kabir")
    before = next(t for t in client.get("/me/progress", headers=h).json()["topics"] if t["id"] == DISCRIMINANT)
    quiz = client.post("/me/practice", json={"topic_id": DISCRIMINANT}, headers=h).json()
    q = client.get(f"/quizzes/{quiz['quiz_id']}", headers=h).json()
    answers = [{"question_id": x["id"], "selected_index": 0} for x in q["questions"]]
    r = client.post(f"/quizzes/{quiz['quiz_id']}/attempts", json={"answers": answers}, headers=h)
    assert r.status_code == 200, r.text
    after = next(t for t in client.get("/me/progress", headers=h).json()["topics"] if t["id"] == DISCRIMINANT)
    assert after["attempts"] == min(before["attempts"] + 1, analytics.WINDOW)
    assert after["responses"] >= before["responses"]
