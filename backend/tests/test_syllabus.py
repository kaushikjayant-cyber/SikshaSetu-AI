"""The seeded curriculum follows the RBSE 2026-27 syllabus (scripts/rbse_syllabus.py)."""
from scripts.rbse_syllabus import SYLLABUS
from scripts.seed_demo import DEMO_CHAPTERS
from scripts.seed_questions import EXTRA_QUESTIONS, QUESTIONS

# Theory-paper totals from the board's syllabus PDFs: Class 10 = 80 (+20 sessional), Class 9 = 100.
PAPER_TOTAL = {10: 80, 9: 100}


def test_chapter_marks_add_up_to_the_theory_paper():
    for (subject, grade), chapters in SYLLABUS.items():
        assert sum(c[3] for c in chapters) == PAPER_TOTAL[grade], (subject, grade)


def test_chapters_are_numbered_like_the_textbook_and_complete():
    for key, chapters in SYLLABUS.items():
        assert [c[0] for c in chapters] == list(range(1, len(chapters) + 1)), key
        assert all(c[1] and c[2] and c[4] for c in chapters), key   # English title, Hindi title, topics


def test_every_demo_question_is_tagged_with_a_syllabus_topic():
    for key, subject, grade, number, _ in DEMO_CHAPTERS:
        topics = next(c[4] for c in SYLLABUS[(subject, grade)] if c[0] == number)
        tagged = {row[0] for row in QUESTIONS.get(key, []) + EXTRA_QUESTIONS.get(key, [])}
        assert tagged and tagged <= set(topics), (key, tagged - set(topics))


def test_out_of_syllabus_topics_are_gone():
    every_topic = {t for chapters in SYLLABUS.values() for c in chapters for t in c[4]}
    assert not any("completing the square" in t.lower() or "remainder" in t.lower() for t in every_topic)


def test_catalog_shows_rbse_chapter_details(client, auth):
    subjects = client.get("/subjects", headers=auth("aarav")).json()
    maths = next(s for s in subjects if s["name"] == "Mathematics")
    assert maths["board"] == "RBSE" and maths["board_total"] == 80
    quad = next(c for c in maths["chapters"] if c["number"] == 4)
    assert quad["title"] == "Quadratic Equations" and quad["title_hi"] == "द्विघात समीकरण" and quad["board_marks"] == 4
    chapter = client.get(f"/chapters/{quad['id']}", headers=auth("aarav")).json()
    assert [t["name"] for t in chapter["topics"]] == [
        "Forming and identifying quadratic equations", "Solving by factorisation", "Discriminant and nature of roots"]
    me = client.get("/me/subjects", headers=auth("aarav")).json()
    assert next(c for s in me for c in s["chapters"] if c["id"] == quad["id"])["board_marks"] == 4
