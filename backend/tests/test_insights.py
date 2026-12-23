"""Multi-class / subject-wise views, activity and the student's doubt history."""


def test_teacher1_sees_three_classes_teacher2_only_one(client, auth):
    names = {c["name"] for c in client.get("/teacher/classes", headers=auth("teacher1")).json()}
    assert names == {"10-A", "10-B", "9-A"}
    names2 = {c["name"] for c in client.get("/teacher/classes", headers=auth("teacher2")).json()}
    assert names2 == {"9-A"}


def test_teacher_summary_shape_and_scope(client, auth):
    s = client.get("/teacher/summary", headers=auth("teacher1")).json()
    assert s["kpis"]["classes"] == 3 and len(s["classes"]) == 3
    for card in s["classes"]:
        assert {"id", "name", "students", "avg_score_pct", "gap_topics", "subjects"} <= card.keys()
    s2 = client.get("/teacher/summary", headers=auth("teacher2")).json()
    assert [c["name"] for c in s2["classes"]] == ["9-A"]


def test_summary_and_doubts_need_teacher(client, auth):
    assert client.get("/teacher/summary", headers=auth("aarav")).status_code == 403
    assert client.get("/teacher/classes/1/doubts", headers=auth("aarav")).status_code == 403


def test_teacher2_cannot_open_other_class(client, auth):
    ten_a = next(c for c in client.get("/teacher/classes", headers=auth("teacher1")).json() if c["name"] == "10-A")
    assert client.get(f"/teacher/classes/{ten_a['id']}/overview", headers=auth("teacher2")).status_code == 403
    assert client.get(f"/teacher/classes/{ten_a['id']}/doubts", headers=auth("teacher2")).status_code == 403


def test_overview_has_subjects_trend_and_quizzes(client, auth):
    ov = client.get("/teacher/classes/1/overview", headers=auth("teacher1")).json()
    assert {s["name"] for s in ov["subjects"]} == {"Mathematics", "Science"}  # class 10 subjects
    assert len(ov["trend"]) == 6 and all("avg_pct" in p for p in ov["trend"])
    assert isinstance(ov["recent_quizzes"], list)
    assert all("subject_status" in s for s in ov["students"])
    assert "_stats" not in ov


def test_student_subjects_only_own_grade(client, auth):
    subs = client.get("/me/subjects", headers=auth("aarav")).json()
    assert {s["name"] for s in subs} == {"Mathematics", "Science"}
    assert all(s["grade"] == 10 for s in subs)
    maths = next(s for s in subs if s["name"] == "Mathematics")
    assert len(maths["chapters"]) == 14                                 # the whole RBSE Class 10 syllabus
    with_quiz = [c["title"] for c in maths["chapters"] if c["quiz"]]
    assert with_quiz == ["Quadratic Equations", "Arithmetic Progressions"]  # in textbook order (Ch 4, Ch 5)
    assert next(c for c in maths["chapters"] if c["quiz"])["quiz"]["question_count"] > 0
    assert client.get("/me/subjects", headers=auth("teacher1")).status_code == 403


def test_activity_counts_quiz_answers_and_doubts(client, auth):
    before = client.get("/me/activity", headers=auth("diya")).json()
    assert len(before["days"]) == 7
    client.post("/tutor/ask", json={"chapter_id": 1, "question": "What is the discriminant?"}, headers=auth("diya"))
    after = client.get("/me/activity", headers=auth("diya")).json()
    assert after["days"][-1]["doubts"] == before["days"][-1]["doubts"] + 1
    assert after["streak_days"] >= 1


def test_streak_calendar_covers_whole_weeks_up_to_today(client, auth):
    from datetime import date, timedelta
    data = client.get("/me/activity", headers=auth("aarav")).json()
    cal = data["calendar"]
    first, last = date.fromisoformat(cal[0]["date"]), date.fromisoformat(cal[-1]["date"])
    assert first.weekday() == 0                                   # starts on a Monday
    assert last == date.fromisoformat(data["days"][-1]["date"])    # ends today
    assert 25 * 7 < len(cal) <= 26 * 7
    assert all(date.fromisoformat(b["date"]) - date.fromisoformat(a["date"]) == timedelta(days=1)
               for a, b in zip(cal, cal[1:]))
    # the last 7 calendar days agree with the weekly series
    assert [(c["answers"], c["doubts"]) for c in cal[-7:]] == [(d["answers"], d["doubts"]) for d in data["days"]]
    assert data["longest_streak"] >= data["streak_days"]
    assert data["active_days_in_calendar"] == sum(1 for c in cal if c["answers"] or c["doubts"])


def test_doubt_history_feedback_and_privacy(client, auth):
    r = client.post("/tutor/ask", json={"chapter_id": 1, "question": "How do I complete the square?"},
                    headers=auth("kabir")).json()
    doubt_id = r["doubt_id"]
    mine = client.get("/me/doubts", headers=auth("kabir")).json()
    assert mine[0]["id"] == doubt_id and mine[0]["subject"] == "Mathematics" and mine[0]["helpful"] is None

    ok = client.post(f"/me/doubts/{doubt_id}/feedback", json={"helpful": True}, headers=auth("kabir"))
    assert ok.status_code == 200 and ok.json()["helpful"] is True
    # another student can neither see nor rate it
    assert all(d["id"] != doubt_id for d in client.get("/me/doubts", headers=auth("aarav")).json())
    assert client.post(f"/me/doubts/{doubt_id}/feedback", json={"helpful": False},
                       headers=auth("aarav")).status_code == 404


def test_class_doubts_are_aggregate_without_names(client, auth):
    client.post("/tutor/ask", json={"chapter_id": 1, "question": "Who won the cricket world cup in 2011?"},
                headers=auth("aarav"))
    d = client.get("/teacher/classes/1/doubts", headers=auth("teacher1")).json()
    assert d["total"] >= 1 and d["not_found"] >= 1
    assert "aarav" not in str(d).lower() and "student_id" not in str(d)


def test_student_cannot_ask_about_other_grade_chapter(client, auth):
    ch9 = next(s for s in client.get("/subjects", headers=auth("teacher1")).json() if s["grade"] == 9)["chapters"][0]
    r = client.post("/tutor/ask", json={"chapter_id": ch9["id"], "question": "What is a polynomial?"},
                    headers=auth("aarav"))
    assert r.status_code == 404


def test_me_includes_class_name(client, auth):
    assert client.get("/auth/me", headers=auth("aarav")).json()["class_name"] == "10-A"
    assert client.get("/auth/me", headers=auth("teacher1")).json()["class_name"] is None
