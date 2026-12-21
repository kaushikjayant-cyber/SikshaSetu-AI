from scripts import seed_demo

PW = seed_demo.DEMO_PASSWORD


def test_login_ok_and_me(client, auth):
    r = client.post("/auth/login", json={"username": "aarav", "password": PW})
    assert r.status_code == 200 and r.json()["user"]["role"] == "student"
    me = client.get("/auth/me", headers=auth("aarav"))
    assert me.status_code == 200 and me.json()["username"] == "aarav"


def test_wrong_password_and_unknown_user_same_error(client):
    a = client.post("/auth/login", json={"username": "aarav", "password": "nope"})
    b = client.post("/auth/login", json={"username": "ghost", "password": "nope"})
    assert a.status_code == b.status_code == 401
    assert a.json() == b.json()


def test_me_requires_token(client):
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401
