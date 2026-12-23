"""Gemini key failover, tested against a fake Gemini server (no network, no real keys)."""
import httpx
import pytest

from app.core.config import Settings
from app.services import llm, rag

OK_GEN = {"candidates": [{"content": {"parts": [{"text": "D = b^2 - 4ac [p.5]"}]}}]}
OK_EMB = {"embedding": {"values": [1.0] + [0.0] * 767}}


@pytest.fixture
def fake(monkeypatch):
    """Install keys + a scripted fake API. behaviour: {key: status or callable}. Returns call log."""
    calls = []

    def install(keys, behaviour, headers=None, models="m1"):
        monkeypatch.setattr(llm.settings, "gemini_api_keys", ",".join(keys))
        monkeypatch.setattr(llm.settings, "gemini_api_key", "")
        monkeypatch.setattr(llm.settings, "gemini_chat_model", models)
        llm.reset_keys()

        def handler(request: httpx.Request) -> httpx.Response:
            key = request.headers["x-goog-api-key"]
            calls.append(key)
            b = behaviour[key]
            if isinstance(b, dict):  # per-model behaviour: {"m1": 429, "m2": 200}
                b = next((v for m, v in b.items() if f"/models/{m}:" in request.url.path), 200)
            if isinstance(b, Exception):
                raise b
            body = OK_EMB if "embedContent" in request.url.path else OK_GEN
            if b == 200:
                return httpx.Response(200, json=body)
            text = "API key not valid. Please pass a valid API key." if b == "invalid" else "boom"
            return httpx.Response(400 if b == "invalid" else b, text=text, headers=headers or {})

        monkeypatch.setattr(llm, "_client", lambda: httpx.Client(transport=httpx.MockTransport(handler)))
        return calls

    yield install
    llm.reset_keys()


def test_key_list_parsing():
    s = Settings(gemini_api_key="a", gemini_api_keys=" b, c\n a ;d,,", _env_file=None)
    assert s.gemini_key_list == ["b", "c", "a", "d"]  # trimmed, de-duplicated, order kept
    assert Settings(_env_file=None).gemini_key_list == []


def test_first_key_used_when_healthy(fake):
    calls = fake(["k1", "k2"], {"k1": 200, "k2": 200})
    assert "[p.5]" in llm.generate("s", "p")
    assert calls == ["k1"]


@pytest.mark.parametrize("failure", [429, 500, 503, 401, 403, "invalid", httpx.ConnectError("down"),
                                     httpx.ReadTimeout("slow")])
def test_falls_over_to_next_key(fake, failure):
    calls = fake(["k1", "k2"], {"k1": failure, "k2": 200})
    assert "[p.5]" in llm.generate("s", "p")
    assert calls == ["k1", "k2"]
    assert llm.key_status()[0]["state"] == "resting"          # bad key rests
    calls.clear()
    llm.generate("s", "p")
    assert calls == ["k2"]                                    # ...and is skipped next time (no wasted call)


def test_rate_limited_key_returns_after_cooldown(fake, monkeypatch):
    calls = fake(["k1", "k2"], {"k1": 429, "k2": 200})
    llm.generate("s", "p")
    llm._cooldown_until[("m1", "k1")] = 0   # cooldown over
    calls.clear()
    llm.generate("s", "p")
    assert calls[0] == "k1"          # primary key is preferred again once it has rested


def test_retry_after_header_is_respected_and_capped(fake):
    fake(["k1", "k2"], {"k1": 429, "k2": 200}, headers={"retry-after": "5000"})
    llm.generate("s", "p")
    assert llm.key_status()[0]["retry_in_seconds"] <= llm.MAX_COOLDOWN


def test_third_key_used_when_two_fail(fake):
    calls = fake(["k1", "k2", "k3"], {"k1": 429, "k2": "invalid", "k3": 200})
    llm.generate("s", "p")
    assert calls == ["k1", "k2", "k3"]


def test_all_keys_failing_raises_unavailable_without_leaking_keys(fake):
    fake(["secret-k1", "secret-k2"], {"secret-k1": 429, "secret-k2": 500})
    with pytest.raises(llm.LLMUnavailable) as e:
        llm.generate("s", "p")
    assert "secret" not in str(e.value) and "2 key(s)" in str(e.value)
    assert "secret" not in str(llm.key_status())


def test_resting_keys_get_one_last_try(fake):
    calls = fake(["k1", "k2"], {"k1": 429, "k2": 429})
    with pytest.raises(llm.LLMUnavailable):
        llm.generate("s", "p")
    calls.clear()
    with pytest.raises(llm.LLMUnavailable):
        llm.generate("s", "p")
    assert len(calls) == 1          # we do not give up just because both rest, but one try is enough


def test_model_that_is_down_is_skipped_on_the_next_question(fake):
    """An overloaded first model must not slow down every question: once all its keys rest, go straight on."""
    calls = fake(["k1", "k2"], {"k1": {"m1": 503, "m2": 200}, "k2": {"m1": 503, "m2": 200}}, models="m1,m2")
    llm.generate("s", "p")
    assert calls == ["k1", "k2", "k1"]
    calls.clear()
    llm.generate("s", "p")
    assert calls == ["k1", "k1"]    # one last try on m1 (soonest key), then m2: no call per resting key


def test_genuine_bad_request_does_not_burn_other_keys(fake):
    calls = fake(["k1", "k2"], {"k1": 400, "k2": 200})
    with pytest.raises(httpx.HTTPStatusError):
        llm.generate("s", "p")
    assert calls == ["k1"] and llm.key_status()[0]["state"] == "ready"


# ---------------------------------------------------------------- chat model fallback (quotas are per model)
def test_next_model_used_when_every_key_is_out_of_quota_for_the_first(fake):
    calls = fake(["k1", "k2"], {"k1": {"m1": 429, "m2": 200}, "k2": {"m1": 429}}, models="m1,m2")
    assert "[p.5]" in llm.generate("s", "p")
    assert calls == ["k1", "k2", "k1"]                      # m1 on both keys, then m2 on k1
    assert llm.key_status()[0]["state"] == "limited"        # k1 rests for m1 only


def test_model_missing_for_a_key_moves_on(fake):
    calls = fake(["k1", "k2"], {"k1": {"m1": 404}, "k2": 200}, models="m1")
    assert "[p.5]" in llm.generate("s", "p")
    assert calls == ["k1", "k2"]


def test_quota_retry_delay_in_body_is_used(fake, monkeypatch):
    fake(["k1", "k2"], {"k1": 429, "k2": 200})
    resp = httpx.Response(429, text='{"error": {"details": [{"retryDelay": "5149s"}]}}')
    assert llm._retry_after(resp) == llm.INVALID_KEY_COOLDOWN   # daily quota: rest an hour, not 60s
    resp = httpx.Response(429, text='{"error": {"details": [{"retryDelay": "30s"}]}}')
    assert llm._retry_after(resp) == 30


def test_all_models_and_keys_failing_raises_unavailable(fake):
    fake(["k1"], {"k1": 429}, models="m1,m2")
    with pytest.raises(llm.LLMUnavailable):
        llm.generate("s", "p")


def test_chat_model_list_parsing():
    s = Settings(gemini_chat_model=" a, b ,a,", _env_file=None)
    assert s.gemini_chat_model_list == ["a", "b"]


def test_embeddings_fail_over_too(fake):
    calls = fake(["k1", "k2"], {"k1": 429, "k2": 200})
    v = llm.embed(["hello"], document=False)
    assert len(v[0]) == llm.DIM and calls == ["k1", "k2"]


def test_no_keys_means_offline(monkeypatch):
    monkeypatch.setattr(llm.settings, "gemini_api_keys", "")
    monkeypatch.setattr(llm.settings, "gemini_api_key", "")
    assert not llm.gemini_enabled()
    with pytest.raises(llm.LLMUnavailable):
        llm.generate("s", "p")


# ---------------------------------------------------------------- tutor degrades gracefully
@pytest.fixture
def gemini_indexed(monkeypatch):
    """Pretend the notes were embedded with Gemini (tag the stored chunks accordingly), then restore."""
    from app.core.db import SessionLocal
    from app.models import MaterialChunk
    with SessionLocal() as db:
        db.query(MaterialChunk).update({"embed_model": "gemini:test"})
        db.commit()
    monkeypatch.setattr(llm, "embed_tag", lambda: "gemini:test")
    yield
    with SessionLocal() as db:
        db.query(MaterialChunk).update({"embed_model": "local-hash-v1"})
        db.commit()


ASK = {"chapter_id": 1, "question": "What is the discriminant?"}


def test_tutor_answers_from_notes_when_embedding_keys_all_fail(client, auth, fake, gemini_indexed):
    fake(["k1", "k2"], {"k1": 429, "k2": 503})
    d = client.post("/tutor/ask", json=ASK, headers=auth("aarav")).json()
    assert d["grounded"] and d["degraded"] and d["mode"] == "extractive" and "p.5" in d["answer"] and "busy" in d["answer"]


def test_tutor_answers_from_notes_when_only_generation_fails(client, auth, fake, gemini_indexed, monkeypatch):
    fake(["k1"], {"k1": 200})
    monkeypatch.setattr(llm, "embed", lambda texts, document=True: [llm._local_embed(t) for t in texts])
    monkeypatch.setattr(rag, "MIN_SCORE", {"gemini:test": 0.10})
    monkeypatch.setattr(llm, "generate", lambda *a, **k: (_ for _ in ()).throw(llm.LLMUnavailable("down")))
    d = client.post("/tutor/ask", json=ASK, headers=auth("aarav")).json()
    assert d["grounded"] and d["degraded"] and "p.5" in d["answer"]


def test_tutor_declines_off_topic_even_when_degraded(client, auth, fake, gemini_indexed):
    fake(["k1"], {"k1": 500})
    d = client.post("/tutor/ask", json={"chapter_id": 1, "question": "Who won the cricket world cup in 2011?"},
                    headers=auth("aarav")).json()
    assert d["grounded"] is False and d["degraded"] is True and d["sources"] == []


def test_adding_keys_does_not_break_tutor_for_notes_embedded_offline(client, auth, fake, monkeypatch):
    """Notes seeded before any key existed carry the offline tag; the tutor must still answer."""
    calls = fake(["k1"], {"k1": 200})
    monkeypatch.setattr(llm, "embed_tag", lambda: "gemini:test")   # chunks in DB are tagged local-hash-v1
    d = client.post("/tutor/ask", json=ASK, headers=auth("aarav")).json()
    assert d["grounded"] and d["mode"] == "gemini" and d["degraded"] is False
    assert calls and set(calls) == {"k1"}                           # generation went through Gemini


def test_ai_status_endpoint_hides_keys(client, auth, fake):
    fake(["super-secret-1", "super-secret-2"], {"super-secret-1": 429, "super-secret-2": 200})
    llm.generate("s", "p")
    r = client.get("/teacher/ai-status", headers=auth("teacher1"))
    assert r.status_code == 200 and "super-secret" not in r.text
    assert [k["state"] for k in r.json()["keys"]] == ["resting", "ready"]
    assert client.get("/teacher/ai-status", headers=auth("aarav")).status_code == 403


def test_reindex_script_upgrades_chunks_and_is_rerunnable(client, monkeypatch):
    from app.core.db import SessionLocal
    from app.models import MaterialChunk
    from scripts import reindex
    monkeypatch.setattr(llm, "gemini_enabled", lambda: True)
    monkeypatch.setattr(llm, "embed_tag", lambda: "gemini:test")
    monkeypatch.setattr(llm, "embed", lambda texts, document=True: [[0.5] * 3 for _ in texts])
    try:
        reindex.main()
        with SessionLocal() as db:
            tags = {c.embed_model for c in db.query(MaterialChunk)}
        assert tags == {"gemini:test"}
        reindex.main()   # second run: nothing left to do, no error
    finally:
        with SessionLocal() as db:   # put the offline vectors back for the other tests
            for c in db.query(MaterialChunk):
                c.embedding, c.embed_model = llm._local_embed(c.content), "local-hash-v1"
            db.commit()
