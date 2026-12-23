"""Admin page API: people, classes, teacher assignments. Admin only; nothing deletes learning data."""
import pytest

from tests.test_security import ROUTES

ADMIN_ROUTES = [r for r in ROUTES if r[1].startswith("/admin")]


@pytest.fixture(scope="module", autouse=True)
def _tidy_up(client, auth):
    """Accounts made here are switched off afterwards, so other test files see the seeded class sizes."""
    yield
    h = auth("admin1")
    for u in client.get("/admin/users", headers=h).json():
        if not u["is_demo"]:
            client.patch(f"/admin/users/{u['id']}", headers=h, json={"is_active": False, **({"class_ids": []} if u["role"] == "teacher" else {})})


def _login(client, username, password):
    return client.post("/auth/login", json={"username": username, "password": password})


def _class_id(client, auth, name):
    return next(c["id"] for c in client.get("/admin/classes", headers=auth("admin1")).json() if c["name"] == name)


def test_admin_routes_exist():
    assert len(ADMIN_ROUTES) >= 8


@pytest.mark.parametrize("who", ["aarav", "teacher1"])
@pytest.mark.parametrize("method,path", ADMIN_ROUTES)
def test_only_admins_can_use_admin_routes(client, auth, who, method, path):
    r = client.request(method, path.replace("{user_id}", "1").replace("{class_id}", "1"), headers=auth(who), json={})
    assert r.status_code == 403


def test_overview_and_lists(client, auth):
    ov = client.get("/admin/overview", headers=auth("admin1")).json()
    students = client.get("/admin/users?role=student", headers=auth("admin1")).json()
    assert ov["students"] == sum(u["is_active"] for u in students) >= 3
    assert ov["teachers"] == 2 and ov["admins"] == 1 and ov["classes"] == 3
    users = client.get("/admin/users?role=teacher", headers=auth("admin1")).json()
    t1 = next(u for u in users if u["username"] == "teacher1")
    assert len(t1["class_ids"]) == 3 and "password_hash" not in t1
    classes = client.get("/admin/classes", headers=auth("admin1")).json()
    ten_a = next(c for c in classes if c["name"] == "10-A")
    assert ten_a["students"] == sum(u["class_name"] == "10-A" and u["is_active"] for u in students)
    assert {"aarav", "diya", "kabir"} <= {u["username"] for u in students if u["class_name"] == "10-A"}
    assert {"Mathematics", "Science"} <= set(ten_a["subjects"])
    assert {t["name"] for t in ten_a["teachers"]} >= {"Demo Teacher"}


def test_create_student_who_can_sign_in_and_see_class_subjects(client, auth):
    cid = _class_id(client, auth, "9-A")
    r = client.post("/admin/users", headers=auth("admin1"), json={
        "name": "New Student", "username": "New.Student1", "role": "student", "password": "firstpass1", "class_id": cid})
    assert r.status_code == 201, r.text
    assert r.json()["username"] == "new.student1" and r.json()["class_name"] == "9-A" and r.json()["is_demo"] is False
    token = _login(client, "new.student1", "firstpass1").json()["token"]
    subjects = client.get("/me/subjects", headers={"Authorization": f"Bearer {token}"}).json()
    assert [s["name"] for s in subjects] == ["Mathematics", "Science"]  # Class 9 subjects only (RBSE syllabus)


def test_create_user_validation(client, auth):
    base = {"name": "X", "role": "student", "password": "longenough", "class_id": _class_id(client, auth, "10-A")}
    h = auth("admin1")
    assert client.post("/admin/users", headers=h, json={**base, "username": "aarav"}).status_code == 409
    assert client.post("/admin/users", headers=h, json={**base, "username": "has space"}).status_code == 422
    assert client.post("/admin/users", headers=h, json={**base, "username": "shortpw", "password": "123"}).status_code == 422
    assert client.post("/admin/users", headers=h, json={**base, "username": "noclass", "class_id": None}).status_code == 422
    assert client.post("/admin/users", headers=h, json={**base, "username": "badrole", "role": "principal"}).status_code == 422


def test_new_teacher_sees_only_assigned_classes(client, auth):
    h = auth("admin1")
    cid = _class_id(client, auth, "10-B")
    r = client.post("/admin/users", headers=h, json={
        "name": "Ms Rao", "username": "rao", "role": "teacher", "password": "teachpass1", "class_ids": [cid]})
    assert r.status_code == 201 and r.json()["class_ids"] == [cid]
    th = {"Authorization": f"Bearer {_login(client, 'rao', 'teachpass1').json()['token']}"}
    assert [c["name"] for c in client.get("/teacher/classes", headers=th).json()] == ["10-B"]
    assert client.get(f"/teacher/classes/{_class_id(client, auth, '10-A')}/overview", headers=th).status_code == 403
    # assign a second class from the class side
    ten_a = _class_id(client, auth, "10-A")
    current = [t["id"] for t in next(c for c in client.get("/admin/classes", headers=h).json() if c["id"] == ten_a)["teachers"]]
    r = client.patch(f"/admin/classes/{ten_a}", headers=h, json={"teacher_ids": current + [r.json()["id"]]})
    assert "Ms Rao" in [t["name"] for t in r.json()["teachers"]]
    assert {c["name"] for c in client.get("/teacher/classes", headers=th).json()} == {"10-A", "10-B"}


def test_switched_off_account_cannot_sign_in_and_leaves_class_lists(client, auth):
    h = auth("admin1")
    cid = _class_id(client, auth, "9-A")
    u = client.post("/admin/users", headers=h, json={
        "name": "Leaver", "username": "leaver", "role": "student", "password": "leaverpw1", "class_id": cid}).json()
    token = _login(client, "leaver", "leaverpw1").json()["token"]
    before = next(c for c in client.get("/admin/classes", headers=h).json() if c["id"] == cid)["students"]

    r = client.patch(f"/admin/users/{u['id']}", headers=h, json={"is_active": False})
    assert r.status_code == 200 and r.json()["is_active"] is False
    assert _login(client, "leaver", "leaverpw1").status_code == 403
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401  # old token stops working
    assert next(c for c in client.get("/admin/classes", headers=h).json() if c["id"] == cid)["students"] == before - 1
    roster = client.get(f"/teacher/classes/{cid}/overview", headers=auth("teacher1")).json()["students"]
    assert all(s["id"] != u["id"] for s in roster)

    client.patch(f"/admin/users/{u['id']}", headers=h, json={"is_active": True})
    assert _login(client, "leaver", "leaverpw1").status_code == 200


def test_admin_cannot_switch_off_self(client, auth):
    me = client.get("/auth/me", headers=auth("admin1")).json()
    assert client.patch(f"/admin/users/{me['id']}", headers=auth("admin1"), json={"is_active": False}).status_code == 422


def test_reset_password(client, auth):
    h = auth("admin1")
    u = client.post("/admin/users", headers=h, json={
        "name": "Forgetful", "username": "forgetful", "role": "student", "password": "oldpass11",
        "class_id": _class_id(client, auth, "10-A")}).json()
    assert client.post(f"/admin/users/{u['id']}/password", headers=h, json={"password": "short"}).status_code == 422
    assert client.post(f"/admin/users/{u['id']}/password", headers=h, json={"password": "newpass22"}).status_code == 200
    assert _login(client, "forgetful", "oldpass11").status_code == 401
    assert _login(client, "forgetful", "newpass22").status_code == 200


def test_move_student_and_role_rules(client, auth):
    h = auth("admin1")
    s = next(u for u in client.get("/admin/users?role=student", headers=h).json() if u["username"] == "forgetful")
    nine_a = _class_id(client, auth, "9-A")
    assert client.patch(f"/admin/users/{s['id']}", headers=h, json={"class_id": nine_a}).json()["class_name"] == "9-A"
    teacher = next(u for u in client.get("/admin/users?role=teacher", headers=h).json() if u["username"] == "teacher2")
    assert client.patch(f"/admin/users/{teacher['id']}", headers=h, json={"class_id": nine_a}).status_code == 422
    assert client.patch(f"/admin/users/{s['id']}", headers=h, json={"class_ids": [nine_a]}).status_code == 422


def test_classes_create_rename_and_remove_only_when_empty(client, auth):
    h = auth("admin1")
    assert client.post("/admin/classes", headers=h, json={"name": "10-a", "grade": 10}).status_code == 409
    assert client.post("/admin/classes", headers=h, json={"name": "8-A", "grade": 8}).status_code == 422
    c = client.post("/admin/classes", headers=h, json={"name": "11-A", "grade": 11})
    assert c.status_code == 201 and c.json()["students"] == 0
    cid = c.json()["id"]
    assert client.patch(f"/admin/classes/{cid}", headers=h, json={"name": "11-Science"}).json()["name"] == "11-Science"
    # a student in it blocks removal (even when switched off)
    u = client.post("/admin/users", headers=h, json={
        "name": "Eleven", "username": "eleven", "role": "student", "password": "elevenpw1", "class_id": cid}).json()
    client.patch(f"/admin/users/{u['id']}", headers=h, json={"is_active": False})
    assert client.delete(f"/admin/classes/{cid}", headers=h).status_code == 409
    client.patch(f"/admin/users/{u['id']}", headers=h, json={"class_id": _class_id(client, auth, "10-A")})
    assert client.delete(f"/admin/classes/{cid}", headers=h).status_code == 204
    assert all(x["id"] != cid for x in client.get("/admin/classes", headers=h).json())
    # classes with assignments are never removed
    assert client.delete(f"/admin/classes/{_class_id(client, auth, '10-A')}", headers=h).status_code == 409
