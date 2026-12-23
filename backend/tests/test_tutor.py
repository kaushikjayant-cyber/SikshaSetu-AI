"""Tutor grounding tests. The in/out-of-material split is the honest evaluation we report."""
import pytest

from app.services import llm, rag

IN_MATERIAL = [  # (chapter_id, question, page that should be cited)
    (1, "What is the standard form of a quadratic equation?", 1),
    (1, "How do I solve a quadratic equation by factorisation?", 2),
    (1, "What is the zero product rule?", 2),
    (1, "How do I form a quadratic equation from a word problem?", 3),
    (1, "What is the quadratic formula?", 4),
    (1, "What is the discriminant?", 5),
    (1, "What does it mean if the discriminant is negative?", 5),
    (1, "When does a quadratic equation have equal roots?", 5),
    (2, "What is the common difference of an AP?", 1),
    (2, "What is the formula for the nth term of an arithmetic progression?", 2),
    (2, "How do I find the sum of the first n terms of an AP?", 3),
    (2, "How do I solve word problems on arithmetic progressions?", 4),
]
OUT_OF_MATERIAL = [
    (1, "Who won the cricket world cup in 2011?"),
    (1, "What is the capital of France?"),
    (1, "How does photosynthesis work?"),
    (2, "Explain the causes of the French Revolution"),
    (2, "What is the chemical formula of water?"),
    (2, "Write a poem about the monsoon"),
]


def ask(client, auth, chapter_id, question, language="en", user="aarav"):
    return client.post("/tutor/ask", json={"chapter_id": chapter_id, "question": question, "language": language},
                       headers=auth(user))


def test_offline_mode_is_selected_without_key():
    assert not llm.gemini_enabled()
    assert llm.embed_tag() == "local-hash-v1"


@pytest.mark.parametrize("chapter_id,question,page", IN_MATERIAL)
def test_in_material_questions_are_grounded_with_correct_page(client, auth, chapter_id, question, page):
    r = ask(client, auth, chapter_id, question)
    assert r.status_code == 200
    data = r.json()
    assert data["grounded"] is True, question
    assert page in [s["page"] for s in data["sources"]], (question, data["sources"])


@pytest.mark.parametrize("chapter_id,question", OUT_OF_MATERIAL)
def test_out_of_material_questions_are_declined(client, auth, chapter_id, question):
    data = ask(client, auth, chapter_id, question).json()
    assert data["grounded"] is False and data["sources"] == []
    assert "won't guess" in data["answer"]


def test_hindi_decline_message(client, auth):
    data = ask(client, auth, 1, "What is the capital of France?", language="hi").json()
    assert data["grounded"] is False and "अंदाज़ा" in data["answer"]


def test_tutor_is_student_only_and_validates_input(client, auth):
    assert ask(client, auth, 1, "What is the discriminant?", user="teacher1").status_code == 403
    assert client.post("/tutor/ask", json={"chapter_id": 1, "question": "x"}).status_code == 401
    assert ask(client, auth, 1, "a").status_code == 422
    assert ask(client, auth, 999, "What is the discriminant?").status_code == 404


def test_gemini_path_handles_not_in_material_and_citations(client, auth, monkeypatch):
    monkeypatch.setattr(llm, "gemini_enabled", lambda: True)
    monkeypatch.setattr(llm, "embed_tag", lambda: "local-hash-v1")  # reuse stored local vectors
    monkeypatch.setattr(llm, "embed", lambda texts, document=True: [llm._local_embed(t) for t in texts])
    monkeypatch.setattr(rag, "MIN_SCORE", {"local-hash-v1": 0.10})

    monkeypatch.setattr(llm, "generate", lambda system, prompt, json_mode=False, timeout=None: "D = b^2 - 4ac [p.5]")
    ok = ask(client, auth, 1, "What is the discriminant?").json()
    assert ok["grounded"] and ok["mode"] == "gemini" and "[p.5]" in ok["answer"]
    assert {s["page"] for s in ok["sources"]} == {5}

    monkeypatch.setattr(llm, "generate", lambda system, prompt, json_mode=False, timeout=None: "NOT_IN_MATERIAL")
    no = ask(client, auth, 1, "What is the discriminant?").json()
    assert no["grounded"] is False and no["sources"] == []


def test_passage_number_citations_become_page_citations(client, auth, monkeypatch):
    """A model that cites "[1]" (the first passage) must still give the student page chips."""
    monkeypatch.setattr(llm, "gemini_enabled", lambda: True)
    monkeypatch.setattr(llm, "embed_tag", lambda: "local-hash-v1")
    monkeypatch.setattr(llm, "embed", lambda texts, document=True: [llm._local_embed(t) for t in texts])
    monkeypatch.setattr(rag, "MIN_SCORE", {"local-hash-v1": 0.10})
    monkeypatch.setattr(llm, "generate", lambda *a, **k: "D = b^2 - 4ac [1]. See also [Passage 9].")
    d = ask(client, auth, 1, "What is the discriminant?").json()
    assert "[1]" not in d["answer"] and "[p.5]" in d["answer"]
    assert "[Passage 9]" in d["answer"]          # no such passage: left alone, never a made-up page
    assert {s["page"] for s in d["sources"]} == {5}


def test_ingest_chunks_keep_page_numbers(client):
    from app.core.db import SessionLocal
    from app.models import MaterialChunk
    with SessionLocal() as db:
        pages = {c.page for c in db.query(MaterialChunk).filter_by(chapter_id=1)}
    assert pages == {1, 2, 3, 4, 5}
