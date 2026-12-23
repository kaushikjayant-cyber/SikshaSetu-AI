import json


def first_quiz_id(client, auth):
    chapter = client.get("/chapters/1", headers=auth("aarav")).json()  # Class 10 Maths, Ch 4 Quadratic Equations
    return chapter["quizzes"][0]["id"]


def test_catalog_has_demo_chapters(client, auth):
    subjects = client.get("/subjects", headers=auth("aarav")).json()
    assert subjects[0]["name"] == "Mathematics"
    maths = subjects[0]["chapters"]
    assert [c["number"] for c in maths] == list(range(1, 15))           # all 14 RBSE Class 10 Maths chapters, in order
    assert [(c["id"], c["number"], c["title"]) for c in maths if c["id"] <= 2] == [
        (1, 4, "Quadratic Equations"), (2, 5, "Arithmetic Progressions")]


def test_quiz_does_not_expose_answer_key(client, auth):
    quiz_id = first_quiz_id(client, auth)
    r = client.get(f"/quizzes/{quiz_id}", headers=auth("aarav"))
    assert r.status_code == 200
    body = r.text
    assert "correct_index" not in body and "explanation" not in body
    assert len(r.json()["questions"]) == 10


def test_scoring_is_server_side_and_counts_unanswered_as_wrong(client, auth):
    quiz_id = first_quiz_id(client, auth)
    questions = client.get(f"/quizzes/{quiz_id}", headers=auth("aarav")).json()["questions"]
    # Answer only the first two questions, both with option 0; leave the rest blank.
    answers = [{"question_id": q["id"], "selected_index": 0} for q in questions[:2]]
    r = client.post(f"/quizzes/{quiz_id}/attempts", json={"answers": answers}, headers=auth("aarav"))
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 10
    assert data["score"] == sum(x["is_correct"] for x in data["results"])
    assert data["score"] <= 2
    assert all("correct_index" in x for x in data["results"])  # revealed only after submission
    assert sum(t["total"] for t in data["topic_breakdown"]) == 10


def _open_paper_key(quiz_id, username):
    from app.core.db import SessionLocal
    from app.models import QuizPaper, User
    with SessionLocal() as db:
        uid = db.query(User).filter_by(username=username).one().id
        paper = (db.query(QuizPaper).filter_by(quiz_id=quiz_id, student_id=uid, attempt_id=None)
                 .order_by(QuizPaper.id.desc()).first())
        return {i["question_id"]: i["correct_index"] for i in paper.items}


def test_scored_against_the_paper_shown(client, auth):
    quiz_id = first_quiz_id(client, auth)
    paper = client.get(f"/quizzes/{quiz_id}", headers=auth("diya")).json()
    again = client.get(f"/quizzes/{quiz_id}", headers=auth("diya")).json()   # a refresh keeps the same paper
    assert paper["paper_id"] and again["paper_id"] == paper["paper_id"] and again["questions"] == paper["questions"]
    key = _open_paper_key(quiz_id, "diya")
    answers = [{"question_id": q["id"], "selected_index": key[q["id"]]} for q in paper["questions"]]
    res = client.post(f"/quizzes/{quiz_id}/attempts", json={"answers": answers}, headers=auth("diya")).json()
    assert res["score"] == 10
    shown = {q["id"]: (q["stem"], q["options"]) for q in paper["questions"]}
    assert all(shown[r["question_id"]] == (r["stem"], r["options"]) for r in res["results"])  # review = what was shown


def test_taking_a_quiz_again_gives_new_numbers(client, auth):
    quiz_id = first_quiz_id(client, auth)
    first = client.get(f"/quizzes/{quiz_id}", headers=auth("kabir")).json()
    old_key = _open_paper_key(quiz_id, "kabir")
    client.post(f"/quizzes/{quiz_id}/attempts", json={"answers": []}, headers=auth("kabir"))
    second = client.get(f"/quizzes/{quiz_id}", headers=auth("kabir")).json()
    assert second["paper_id"] != first["paper_id"]
    assert {q["id"] for q in second["questions"]} == {q["id"] for q in first["questions"]}
    old_stems = {q["id"]: q["stem"] for q in first["questions"]}
    changed = [q for q in second["questions"] if q["stem"] != old_stems[q["id"]]]
    assert len(changed) >= 5   # Quadratic Equations has 8 numeric questions out of 10
    # Last time's answer key does not carry over to the new paper.
    answers = [{"question_id": q, "selected_index": i} for q, i in old_key.items()]
    res = client.post(f"/quizzes/{quiz_id}/attempts", json={"answers": answers}, headers=auth("kabir")).json()
    assert res["score"] < 10


def test_teacher_sees_the_bank_version(client, auth):
    quiz_id = first_quiz_id(client, auth)
    stems = {q["stem"] for q in client.get(f"/quizzes/{quiz_id}", headers=auth("teacher1")).json()["questions"]}
    assert "What are the roots of x² − 5x + 6 = 0?" in stems


def test_rejects_bad_answers(client, auth):
    quiz_id = first_quiz_id(client, auth)
    r = client.post(f"/quizzes/{quiz_id}/attempts",
                    json={"answers": [{"question_id": 999999, "selected_index": 0}]}, headers=auth("aarav"))
    assert r.status_code == 400
    q = client.get(f"/quizzes/{quiz_id}", headers=auth("aarav")).json()["questions"][0]
    r = client.post(f"/quizzes/{quiz_id}/attempts",
                    json={"answers": [{"question_id": q["id"], "selected_index": 7}]}, headers=auth("aarav"))
    assert r.status_code == 400


def test_teacher_cannot_submit_and_anonymous_cannot_view(client, auth):
    quiz_id = first_quiz_id(client, auth)
    assert client.post(f"/quizzes/{quiz_id}/attempts", json={"answers": []},
                       headers=auth("teacher1")).status_code == 403
    assert client.get(f"/quizzes/{quiz_id}").status_code == 401


def test_student_cannot_read_another_students_attempt(client, auth):
    quiz_id = first_quiz_id(client, auth)
    attempt = client.post(f"/quizzes/{quiz_id}/attempts", json={"answers": []},
                          headers=auth("kabir")).json()
    assert client.get(f"/attempts/{attempt['attempt_id']}", headers=auth("kabir")).status_code == 200
    assert client.get(f"/attempts/{attempt['attempt_id']}", headers=auth("aarav")).status_code == 404
    assert client.get(f"/attempts/{attempt['attempt_id']}", headers=auth("teacher1")).status_code == 403
