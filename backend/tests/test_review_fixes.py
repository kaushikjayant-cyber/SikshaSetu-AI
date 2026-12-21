"""Rules added after the manual review: assignment question sets stay fixed, grade limits, material removal."""
from datetime import datetime, timedelta, timezone

from app.core.config import BACKEND_DIR
from app.core.db import SessionLocal
from app.models import Material, MaterialChunk, Quiz


def _chapter(client, auth, title):
    for s in client.get("/subjects", headers=auth("teacher1")).json():
        for c in s["chapters"]:
            if c["title"] == title:
                return c["id"]
    raise AssertionError(title)


def _class_id(client, auth, name):
    return next(c["id"] for c in client.get("/teacher/classes", headers=auth("teacher1")).json() if c["name"] == name)


def _assignment(client, auth, title):
    body = {"class_id": _class_id(client, auth, "10-A"), "chapter_id": _chapter(client, auth, "Quadratic Equations"),
            "title": title, "count": 4,
            "due_at": (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()}
    r = client.post("/teacher/assignments", json=body, headers=auth("teacher1"))
    assert r.status_code == 201, r.text
    return r.json()


def _first_question_id(client, auth, quiz_id):
    return client.get(f"/quizzes/{quiz_id}", headers=auth("diya")).json()["questions"][0]["id"]


def test_assignment_question_cannot_be_deleted(client, auth):
    a = _assignment(client, auth, "Review: delete guard")
    qid = _first_question_id(client, auth, a["quiz_id"])
    r = client.delete(f"/teacher/questions/{qid}", headers=auth("teacher1"))
    assert r.status_code == 409
    assert client.delete(f"/teacher/assignments/{a['id']}", headers=auth("teacher1")).status_code == 204


def test_unapproving_keeps_the_assignment_set_fixed(client, auth):
    a = _assignment(client, auth, "Review: fixed set")
    qid = _first_question_id(client, auth, a["quiz_id"])
    assert client.patch(f"/teacher/questions/{qid}", json={"status": "draft"}, headers=auth("teacher1")).status_code == 200
    try:
        quiz = client.get(f"/quizzes/{a['quiz_id']}", headers=auth("diya")).json()
        assert len(quiz["questions"]) == 4 and qid in [q["id"] for q in quiz["questions"]]
        detail = client.get(f"/teacher/assignments/{a['id']}", headers=auth("teacher1")).json()
        assert detail["question_count"] == 4
    finally:
        client.patch(f"/teacher/questions/{qid}", json={"status": "approved"}, headers=auth("teacher1"))
        client.delete(f"/teacher/assignments/{a['id']}", headers=auth("teacher1"))


def test_deleting_a_draft_drops_unsubmitted_quiz_links(client, auth):
    chapter = _chapter(client, auth, "Quadratic Equations")
    topic = client.get(f"/chapters/{chapter}", headers=auth("teacher1")).json()["topics"][0]["id"]
    q = client.post("/teacher/questions", headers=auth("teacher1"), json={
        "chapter_id": chapter, "topic_id": topic, "stem": "Review fix: which is a quadratic?",
        "options": ["x^2 = 1", "x = 1", "1 = 1", "x^3 = 1"], "correct_index": 0, "explanation": "Degree 2."}).json()
    client.patch(f"/teacher/questions/{q['id']}", json={"status": "approved"}, headers=auth("teacher1"))
    practice = client.post("/me/practice", json={"topic_id": topic}, headers=auth("diya")).json()
    client.patch(f"/teacher/questions/{q['id']}", json={"status": "draft"}, headers=auth("teacher1"))
    assert client.delete(f"/teacher/questions/{q['id']}", headers=auth("teacher1")).status_code == 204
    left = client.get(f"/quizzes/{practice['quiz_id']}", headers=auth("diya")).json()["questions"]
    assert q["id"] not in [x["id"] for x in left]


def test_students_cannot_practise_or_open_quizzes_from_another_grade(client, auth):
    grade9 = _chapter(client, auth, "Polynomials")
    topic9 = client.get(f"/chapters/{grade9}", headers=auth("teacher1")).json()["topics"][0]["id"]
    assert client.post("/me/practice", json={"topic_id": topic9}, headers=auth("aarav")).status_code == 404
    with SessionLocal() as db:
        quiz9 = db.query(Quiz).filter(Quiz.chapter_id == grade9, Quiz.kind == "chapter").first()
    if quiz9 is not None:
        assert client.get(f"/quizzes/{quiz9.id}", headers=auth("aarav")).status_code == 404
        assert client.post(f"/quizzes/{quiz9.id}/attempts", json={"answers": []},
                           headers=auth("aarav")).status_code == 404


def test_assignment_closes_at_its_due_date(client, auth):
    from app.models import Assignment
    a = _assignment(client, auth, "Review: closes at due date")
    qid = a["quiz_id"]
    on_time = client.post(f"/quizzes/{qid}/attempts", json={"answers": []}, headers=auth("kabir"))
    assert on_time.status_code == 200
    assert client.get(f"/quizzes/{qid}", headers=auth("diya")).json()["assignment"]["closed"] is False
    with SessionLocal() as db:  # move the due date into the past
        db.get(Assignment, a["id"]).due_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
    quiz = client.get(f"/quizzes/{qid}", headers=auth("diya")).json()
    assert quiz["assignment"]["closed"] is True
    late = client.post(f"/quizzes/{qid}/attempts", json={"answers": []}, headers=auth("diya"))
    assert late.status_code == 403 and "due date" in late.json()["detail"]
    mine = {x["id"]: x for x in client.get("/me/assignments", headers=auth("diya")).json()}
    assert mine[a["id"]]["status"] == "overdue"   # shown to the student as "Missed"
    # The on-time submission now shows the answer key; the teacher sees the missed students.
    res = client.get(f"/attempts/{on_time.json()['attempt_id']}", headers=auth("kabir")).json()
    assert res["answers_hidden"] is False
    detail = client.get(f"/teacher/assignments/{a['id']}", headers=auth("teacher1")).json()
    statuses = {s["name"]: s["status"] for s in detail["students"]}
    assert statuses["Kabir (demo)"] == "submitted" and statuses["Diya (demo)"] == "overdue"


def test_teacher_can_delete_an_uploaded_material(client, auth):
    chapter = _chapter(client, auth, "Quadratic Equations")
    r = client.post("/teacher/materials", headers=auth("teacher1"),
                    data={"chapter_id": str(chapter), "title": "Review fix notes"},
                    files={"file": ("notes.txt", b"The discriminant decides the nature of roots.", "text/plain")})
    assert r.status_code == 201, r.text
    mid = r.json()["id"]
    with SessionLocal() as db:
        m = db.get(Material, mid)
        if m.status == "processing":  # background ingest may not have run yet in the test client
            m.status = "ready"
            db.commit()
        path = (BACKEND_DIR.parent / m.file_path).resolve()
    assert client.delete(f"/teacher/materials/{mid}", headers=auth("aarav")).status_code == 403
    assert client.delete(f"/teacher/materials/{mid}", headers=auth("teacher1")).status_code == 204
    with SessionLocal() as db:
        assert db.get(Material, mid) is None
        assert db.query(MaterialChunk).filter(MaterialChunk.material_id == mid).count() == 0
    assert not path.exists()
    assert client.delete(f"/teacher/materials/{mid}", headers=auth("teacher1")).status_code == 404


def test_teacher_edit_turns_off_number_variants(client, auth):
    t = auth("teacher1")
    old = "What are the roots of x² + x − 12 = 0?"
    q = next(x for x in client.get("/teacher/questions?chapter_id=1", headers=t).json() if x["stem"] == old)
    assert q["varies"] is True
    r = client.patch(f"/teacher/questions/{q['id']}", json={"explanation": q["explanation"] + " "}, headers=t)
    assert r.json()["varies"] is True            # explanation-only edit keeps the generator
    r = client.patch(f"/teacher/questions/{q['id']}", json={"stem": "What are the roots of x² + x − 12 = 0 ?"},
                     headers=t)
    assert r.json()["varies"] is False           # the teacher's own wording now wins
    client.patch(f"/teacher/questions/{q['id']}", json={"stem": old, "explanation": q["explanation"]}, headers=t)
