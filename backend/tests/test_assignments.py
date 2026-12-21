"""Teacher-set class assignments (compulsory quizzes)."""
from datetime import datetime, timedelta, timezone

import pytest


def _class_id(client, auth, name, teacher="teacher1"):
    return next(c["id"] for c in client.get("/teacher/classes", headers=auth(teacher)).json() if c["name"] == name)


def _chapter_id(client, auth, title):
    for s in client.get("/subjects", headers=auth("teacher1")).json():
        for c in s["chapters"]:
            if c["title"] == title:
                return c["id"]
    raise AssertionError(title)


def _future(days=3):
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def _answers(client, auth, user, quiz_id, pick=0):
    qs = client.get(f"/quizzes/{quiz_id}", headers=auth(user)).json()["questions"]
    return {"answers": [{"question_id": q["id"], "selected_index": pick} for q in qs]}


@pytest.fixture
def assignment(client, auth):
    body = {"class_id": _class_id(client, auth, "10-A"), "chapter_id": _chapter_id(client, auth, "Quadratic Equations"),
            "title": "Unit test: Quadratics", "count": 6, "due_at": _future(), "instructions": "Do it in one sitting."}
    r = client.post("/teacher/assignments", json=body, headers=auth("teacher1"))
    assert r.status_code == 201, r.text
    yield r.json()


def test_create_picks_balanced_approved_questions(assignment):
    assert assignment["question_count"] == 6 and assignment["compulsory"] is True
    assert assignment["class_size"] == 3 and assignment["submitted"] == 0   # aarav, diya, kabir in the test DB


def test_whole_class_sees_it(client, auth, assignment):
    mine = client.get("/me/assignments", headers=auth("diya")).json()
    a = next(x for x in mine if x["id"] == assignment["id"])
    assert a["status"] == "pending" and a["teacher"] == "Demo Teacher" and a["question_count"] == 6
    quiz = client.get(f"/quizzes/{assignment['quiz_id']}", headers=auth("diya")).json()
    assert quiz["kind"] == "assigned" and quiz["assignment"]["compulsory"] is True
    assert "correct_index" not in str(quiz)


def test_one_submission_and_answers_hidden_until_due(client, auth, assignment):
    qid = assignment["quiz_id"]
    r = client.post(f"/quizzes/{qid}/attempts", json=_answers(client, auth, "kabir", qid), headers=auth("kabir"))
    assert r.status_code == 200
    res = r.json()
    assert res["answers_hidden"] is True and all(x["correct_index"] is None for x in res["results"])
    assert all(x["explanation"] == "" for x in res["results"])
    again = client.post(f"/quizzes/{qid}/attempts", json=_answers(client, auth, "kabir", qid), headers=auth("kabir"))
    assert again.status_code == 409
    mine = next(x for x in client.get("/me/assignments", headers=auth("kabir")).json() if x["id"] == assignment["id"])
    assert mine["status"] == "submitted" and mine["attempt_id"] == res["attempt_id"]


def test_teacher_tracks_completion(client, auth, assignment):
    qid = assignment["quiz_id"]
    client.post(f"/quizzes/{qid}/attempts", json=_answers(client, auth, "aarav", qid), headers=auth("aarav"))
    d = client.get(f"/teacher/assignments/{assignment['id']}", headers=auth("teacher1")).json()
    assert d["submitted"] == 1 and len(d["students"]) == 3
    assert {s["status"] for s in d["students"]} == {"submitted", "pending"}
    assert len(d["questions"]) == 6 and all(q["answered"] == 1 for q in d["questions"])
    listed = client.get(f"/teacher/assignments?class_id={assignment['class_id']}", headers=auth("teacher1")).json()
    assert any(x["id"] == assignment["id"] and x["submitted"] == 1 for x in listed)
    # cannot delete once students have submitted
    assert client.delete(f"/teacher/assignments/{assignment['id']}", headers=auth("teacher1")).status_code == 409


def test_answers_shown_when_no_due_date(client, auth):
    body = {"class_id": _class_id(client, auth, "10-A"), "chapter_id": _chapter_id(client, auth, "Arithmetic Progressions"),
            "title": "Open practice test", "count": 4, "compulsory": False}
    a = client.post("/teacher/assignments", json=body, headers=auth("teacher1")).json()
    res = client.post(f"/quizzes/{a['quiz_id']}/attempts", json=_answers(client, auth, "diya", a["quiz_id"]),
                      headers=auth("diya")).json()
    assert res["answers_hidden"] is False and all(x["correct_index"] is not None for x in res["results"])


def test_delete_unsubmitted(client, auth):
    body = {"class_id": _class_id(client, auth, "10-A"), "chapter_id": _chapter_id(client, auth, "Quadratic Equations"),
            "title": "To delete", "count": 3}
    a = client.post("/teacher/assignments", json=body, headers=auth("teacher1")).json()
    assert client.delete(f"/teacher/assignments/{a['id']}", headers=auth("teacher1")).status_code == 204
    assert all(x["id"] != a["id"] for x in client.get("/me/assignments", headers=auth("aarav")).json())
    assert client.get(f"/quizzes/{a['quiz_id']}", headers=auth("aarav")).status_code == 404


@pytest.mark.parametrize("change,status", [
    ({"chapter_id": "POLY"}, 400),                    # grade 9 chapter for a grade 10 class
    ({"due_at": "2020-01-01T00:00:00Z"}, 400),        # due date in the past
    ({"question_ids": [999999, 999998, 999997]}, 400),  # not approved / not in chapter
    ({"count": 2}, 422),                              # below the minimum
])
def test_validation(client, auth, change, status):
    body = {"class_id": _class_id(client, auth, "10-A"), "chapter_id": _chapter_id(client, auth, "Quadratic Equations"),
            "title": "Bad one", "count": 5}
    if change.get("chapter_id") == "POLY":
        change = {"chapter_id": _chapter_id(client, auth, "Polynomials")}
    body.update(change)
    assert client.post("/teacher/assignments", json=body, headers=auth("teacher1")).status_code == status


def test_teacher_cannot_assign_to_or_view_other_class(client, auth, assignment):
    body = {"class_id": _class_id(client, auth, "10-A"), "chapter_id": _chapter_id(client, auth, "Quadratic Equations"),
            "title": "Not my class", "count": 3}
    assert client.post("/teacher/assignments", json=body, headers=auth("teacher2")).status_code == 403
    assert client.get(f"/teacher/assignments/{assignment['id']}", headers=auth("teacher2")).status_code == 403
    assert all(x["class_id"] != body["class_id"]
               for x in client.get("/teacher/assignments", headers=auth("teacher2")).json())


def test_students_cannot_create(client, auth):
    assert client.post("/teacher/assignments", json={}, headers=auth("aarav")).status_code in (403, 422)
    assert client.get("/me/assignments", headers=auth("teacher1")).status_code == 403


def test_student_of_another_class_cannot_see_or_open(client, auth, assignment):
    from app.core.db import SessionLocal
    from app.core.security import hash_password
    from app.models import SchoolClass, User
    from scripts.seed_demo import DEMO_PASSWORD
    with SessionLocal() as db:
        if not db.query(User).filter_by(username="b_test").first():
            cls = db.query(SchoolClass).filter_by(name="10-B").one()
            db.add(User(name="10-B test (demo)", username="b_test", role="student", class_id=cls.id,
                        password_hash=hash_password(DEMO_PASSWORD), is_demo=True))
            db.commit()
    assert all(x["id"] != assignment["id"] for x in client.get("/me/assignments", headers=auth("b_test")).json())
    assert client.get(f"/quizzes/{assignment['quiz_id']}", headers=auth("b_test")).status_code == 404
    qid = assignment["quiz_id"]
    r = client.post(f"/quizzes/{qid}/attempts", json={"answers": []}, headers=auth("b_test"))
    assert r.status_code == 404
