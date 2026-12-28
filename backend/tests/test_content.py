import json

import pytest

from app.services import llm, quizgen

GOOD = {"stem": "What is the value of b^2 - 4ac called?", "options": ["Root", "Discriminant", "Quotient", "Factor"],
        "correct_index": 1, "explanation": "b^2 - 4ac is the discriminant.", "difficulty": "easy"}


def new_q(**over):
    body = {"chapter_id": 1, "topic_id": 2, "stem": "What is the discriminant of x^2 + 2x + 1?",
            "options": ["0", "1", "2", "4"], "correct_index": 0, "explanation": "4 - 4 = 0", "difficulty": "easy"}
    body.update(over)
    return body


# --- validation of model output ------------------------------------------------
def test_parse_drafts_keeps_only_valid_items():
    bad_index = {**GOOD, "correct_index": 9}
    dup_options = {**GOOD, "options": ["A", "A", "B", "C"]}
    no_expl = {**GOOD, "explanation": ""}
    three_opts = {**GOOD, "options": ["A", "B", "C"]}
    raw = json.dumps([GOOD, bad_index, dup_options, no_expl, three_opts, "junk"])
    out = quizgen.parse_drafts(raw)
    assert len(out) == 1 and out[0].correct_index == 1
    assert quizgen.parse_drafts("not json") == []
    assert len(quizgen.parse_drafts(json.dumps({"questions": [GOOD]}))) == 1


# --- teacher question bank -----------------------------------------------------
def test_students_cannot_use_teacher_endpoints(client, auth):
    assert client.get("/teacher/questions?chapter_id=1", headers=auth("aarav")).status_code == 403
    assert client.post("/teacher/questions", json=new_q(), headers=auth("aarav")).status_code == 403
    assert client.get("/teacher/questions?chapter_id=1").status_code == 401


def test_manual_question_lifecycle_draft_hidden_until_approved(client, auth):
    t = auth("teacher1")
    r = client.post("/teacher/questions", json=new_q(stem="Lifecycle question: discriminant of x^2+2x+1?"), headers=t)
    assert r.status_code == 201 and r.json()["status"] == "draft"
    qid = r.json()["id"]

    practice = client.post("/me/practice", json={"topic_id": 2}, headers=auth("aarav")).json()
    quiz = client.get(f"/quizzes/{practice['quiz_id']}", headers=auth("aarav")).json()
    assert qid not in [q["id"] for q in quiz["questions"]]  # drafts never reach students

    assert client.patch(f"/teacher/questions/{qid}", json={"status": "approved"}, headers=t).json()["status"] == "approved"
    assert client.patch(f"/teacher/questions/{qid}", json={"correct_index": 2}, headers=t).json()["correct_index"] == 2
    assert client.delete(f"/teacher/questions/{qid}", headers=t).status_code == 204


@pytest.mark.parametrize("over,fragment", [
    ({"options": ["a", "b", "c"]}, "4"),
    ({"options": ["a", "a", "b", "c"]}, "different"),
    ({"correct_index": 4}, "0-3"),
    ({"stem": "hi"}, "short"),
    ({"topic_id": 4}, ""),  # topic 4 belongs to chapter 2 -> 404
])
def test_invalid_questions_rejected(client, auth, over, fragment):
    r = client.post("/teacher/questions", json=new_q(**over), headers=auth("teacher1"))
    assert r.status_code in (404, 422)
    if fragment:
        assert fragment in r.text


def test_cannot_approve_without_explanation(client, auth):
    t = auth("teacher1")
    qid = client.post("/teacher/questions", json=new_q(stem="No-explanation question about discriminants", explanation=""),
                      headers=t).json()["id"]
    assert client.patch(f"/teacher/questions/{qid}", json={"status": "approved"}, headers=t).status_code == 422


def test_cannot_delete_answered_question(client, auth):
    t = auth("teacher1")
    questions = client.get("/teacher/questions?chapter_id=1&status=approved", headers=t).json()
    answered = next(q for q in questions if q["stem"].startswith("What are the roots of x² − 5x + 6"))
    client.post("/quizzes/1/attempts", json={"answers": []}, headers=auth("aarav"))
    assert client.delete(f"/teacher/questions/{answered['id']}", headers=t).status_code == 409


def test_generate_needs_ai_key_but_manual_still_works(client, auth):
    r = client.post("/teacher/questions/generate", json={"chapter_id": 1, "topic_id": 2, "n": 3},
                    headers=auth("teacher1"))
    assert r.status_code == 503 and "manually" in r.json()["detail"]


def test_generate_saves_validated_drafts(client, auth, monkeypatch):
    monkeypatch.setattr(llm, "generate", lambda s, p, json_mode=False: json.dumps([GOOD, {**GOOD, "correct_index": 7}]))
    r = client.post("/teacher/questions/generate", json={"chapter_id": 1, "topic_id": 2, "n": 5},
                    headers=auth("teacher1"))
    assert r.status_code == 201
    assert len(r.json()) == 1 and r.json()[0]["source"] == "ai" and r.json()[0]["status"] == "draft"


# --- practice quizzes -----------------------------------------------------------
def test_practice_quiz_is_topic_specific_and_private(client, auth):
    p = client.post("/me/practice", json={"topic_id": 2}, headers=auth("aarav"))
    assert p.status_code == 200 and 1 <= p.json()["question_count"] <= 5
    quiz_id = p.json()["quiz_id"]
    qs = client.get(f"/quizzes/{quiz_id}", headers=auth("aarav")).json()["questions"]
    assert all("correct_index" not in q for q in qs)
    assert client.get(f"/quizzes/{quiz_id}", headers=auth("diya")).status_code == 404  # private
    assert client.post("/me/practice", json={"topic_id": 99999}, headers=auth("aarav")).status_code == 404
    assert client.post("/me/practice", json={"topic_id": 2}, headers=auth("teacher1")).status_code == 403
    res = client.post(f"/quizzes/{quiz_id}/attempts", json={"answers": []}, headers=auth("aarav")).json()
    assert {t["topic"] for t in res["topic_breakdown"]} == {"Discriminant and nature of roots"}


def test_practice_prefers_unseen_questions(client, auth):
    # A brand-new student, so answers left by other tests cannot decide which questions count as "seen".
    cid = next(c["id"] for c in client.get("/admin/classes", headers=auth("admin1")).json() if c["name"] == "10-A")
    r = client.post("/admin/users", headers=auth("admin1"), json={
        "name": "Practice Tester", "username": "practice.tester", "role": "student", "password": "firstpass1", "class_id": cid})
    assert r.status_code == 201, r.text
    token = client.post("/auth/login", json={"username": "practice.tester", "password": "firstpass1"}).json()["token"]
    h = {"Authorization": f"Bearer {token}"}

    # The seed has exactly 5 questions per topic; add 2 so there is something unseen left after the first practice.
    for n in (1, 2):
        q = client.post("/teacher/questions", headers=auth("teacher1"), json=new_q(topic_id=1, stem=f"Extra factorisation question {n}?"))
        assert client.patch(f"/teacher/questions/{q.json()['id']}", json={"status": "approved"}, headers=auth("teacher1")).status_code == 200

    def practice_ids():
        quiz = client.post("/me/practice", json={"topic_id": 1}, headers=h).json()
        ids = {q["id"] for q in client.get(f"/quizzes/{quiz['quiz_id']}", headers=h).json()["questions"]}
        client.post(f"/quizzes/{quiz['quiz_id']}/attempts", json={"answers": []}, headers=h)  # every question now seen
        return ids

    first, second = practice_ids(), practice_ids()
    assert len(first) == len(second) == 5
    assert len(second - first) >= 2      # the questions not shown the first time come first the second time


# --- materials -------------------------------------------------------------------
def test_upload_text_material_gets_ingested_and_searchable(client, auth):
    t = auth("teacher1")
    text = "=== Page 1 ===\nPhotosynthesis is the process by which green plants make glucose using sunlight.\n"
    r = client.post("/teacher/materials", data={"chapter_id": "2", "title": "Upload test"},
                    files={"file": ("notes.txt", text.encode(), "text/plain")}, headers=t)
    assert r.status_code == 201
    mats = client.get("/teacher/materials?chapter_id=2", headers=t).json()
    assert [m for m in mats if m["title"] == "Upload test"][0]["status"] == "ready"
    ans = client.post("/tutor/ask", json={"chapter_id": 2, "question": "What is photosynthesis?"},
                      headers=auth("aarav")).json()
    assert ans["grounded"] and ans["sources"][0]["material"] == "Upload test"


def test_upload_rejects_bad_files(client, auth):
    t = auth("teacher1")
    base = {"chapter_id": "2", "title": "x"}
    assert client.post("/teacher/materials", data=base, files={"file": ("a.exe", b"MZ", "x")}, headers=t).status_code == 422
    assert client.post("/teacher/materials", data=base, files={"file": ("a.pdf", b"not a pdf", "x")}, headers=t).status_code == 422
    assert client.post("/teacher/materials", data=base, files={"file": ("a.txt", b"hi", "x")},
                       headers=auth("aarav")).status_code == 403
    assert client.post("/teacher/materials", data={"chapter_id": "99", "title": "x"},
                       files={"file": ("a.txt", b"hi", "x")}, headers=t).status_code == 404


def test_upload_over_the_hosting_limit_is_refused(client, auth):
    r = client.post("/teacher/materials", data={"chapter_id": "2", "title": "Too big"},
                    files={"file": ("big.txt", b"a" * (4 * 1024 * 1024 + 1), "text/plain")}, headers=auth("teacher1"))
    assert r.status_code == 413


def test_real_pdf_is_ingested(client, auth):
    import fitz
    doc = fitz.open()
    doc.new_page().insert_text((72, 72), "Mitochondria are the powerhouse of the cell and produce energy.")
    pdf = doc.tobytes()
    t = auth("teacher1")
    r = client.post("/teacher/materials", data={"chapter_id": "2", "title": "PDF test"},
                    files={"file": ("bio.pdf", pdf, "application/pdf")}, headers=t)
    assert r.status_code == 201
    mats = client.get("/teacher/materials?chapter_id=2", headers=t).json()
    assert [m for m in mats if m["title"] == "PDF test"][0]["status"] == "ready"


def test_material_file_download_requires_login(client, auth):
    mats = client.get("/teacher/materials?chapter_id=1", headers=auth("teacher1")).json()
    mid = mats[0]["id"]
    assert client.get(f"/materials/{mid}/file").status_code == 401
    r = client.get(f"/materials/{mid}/file", headers=auth("aarav"))
    assert r.status_code == 200 and "Quadratic" in r.text and r.headers["x-content-type-options"] == "nosniff"
