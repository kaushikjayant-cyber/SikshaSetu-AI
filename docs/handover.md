# Handover notes (for the school's teachers / IT)

## What is in the box
- `backend/` FastAPI API, database models, tests · `frontend/` React app · `content/` study notes · `docs/` these notes · `PLAN.md` build plan.

## Accounts
Demo accounts are **synthetic**. Three classes are seeded:
- **10-A** (Class 10 Maths + Science): `aarav`, `diya`, `kabir` and `s01`–`s25`
- **10-B** (Class 10 Maths + Science): `b01`–`b22`
- **9-A** (Class 9 Maths + Science): `n01`–`n20`
- Teachers: `teacher1` (all three classes), `teacher2` (9-A only, to show that teachers see only their own classes). Admin: `admin1`.
- **Admin** (`admin1`) sees every class on the teacher screens and has the **School admin** page (`/admin`, first in the sidebar).
They all use `DEMO_PASSWORD` (default `demo1234`). **Change it before any public use.** Real students should get their own accounts; there is no
self-signup on purpose. Admins create them on the School admin page.

## Syllabus (RBSE)
Most students are on the Rajasthan Board, so the app follows the **RBSE 2026-27 syllabus** for Classes 9 and 10, Maths and Science.
RBSE prescribes the NCERT books for these subjects, so chapter numbers match the books.
- The app holds **3 chapters per subject, 2 topics per chapter and 5 questions per topic** (120 questions):
  Class 10 Maths Ch 4, 5, 13; Class 10 Science Ch 1, 5, 9; Class 9 Maths Ch 2, 4, 11; Class 9 Science Ch 5, 6, 7.
  They are in `BANK` in `backend/scripts/seed_questions.py`; add a chapter or topic there to grow the app.
- **The starter questions were written with AI** (the question bank labels them "AI-written"). A teacher should check every
  answer key against the textbook before real use.
- Each chapter quiz has all 10 of its questions, and topic practice uses the same 5 per topic until teachers add more.
- The full RBSE chapter and topic list is kept with Hindi titles and theory-paper marks (Class 10: 80, Class 9: 100).
  The data lives in `backend/scripts/rbse_syllabus.py`, taken from the board's own PDFs
  (rajeduboard.rajasthan.gov.in → Syllabus: `09_2027.pdf`, `10_2027.pdf`). **Check it against the new PDF every session**:
  the board revises topics and marks most years. `test_syllabus.py` checks that the marks add up to the paper total.
- Four chapters also have sample notes for the AI tutor: Class 10 Maths Ch 4 and 5, Class 10 Science Ch 1, Class 9 Maths Ch 2.
  For the other eight, a teacher needs to upload notes before the tutor can answer.
- Following RBSE, Quadratic Equations has no "completing the square" topic (the syllabus lists forming equations, factorisation
  and nature of roots) and Class 9 Polynomials has no remainder theorem (factorisation and the factor theorem instead).
- Classes 11 and 12 are not seeded yet: their RBSE syllabus PDFs are on the same page. Add them to `rbse_syllabus.py` the same way.
- The board name and session shown in the app come from `BOARD_NAME` and `SYLLABUS_SESSION` (defaults `RBSE`, `2026-27`).

## School admin page
- **People:** add students (with their class), teachers (with the classes they teach) and admins. A password is generated
  for each new account and shown once, ready to copy; it can be reset later. Students can be moved to another class (their
  results move with them).
- **Switch off, never delete:** a person who leaves is switched off: they cannot sign in, any open session stops working,
  and they disappear from class lists and counts, but their results and doubts stay. They can be switched back on.
  An admin cannot switch off their own account. An account's role never changes; make a new account instead.
- **Classes:** add a class (name + grade 9–12; its subjects come from the grade), rename it, choose its teachers.
  Only an empty class (no students, including switched-off ones, and no assignments) can be removed.
- API: `backend/app/routers/admin.py`, admin-only (`/admin/...`); tests in `backend/tests/test_admin.py`.

## Secrets: who holds what
| Secret | Where | Who should own it |
|---|---|---|
| `GEMINI_API_KEYS` (or `GEMINI_API_KEY`) | server env var only | the school's Google account |
| `JWT_SECRET` | server env var only | generated; rotating it logs everyone out |
| `DATABASE_URL` | server env var only | the school's Supabase account |
Never commit `.env`. It is git-ignored.

## Gemini keys and automatic fallback
Put one or several keys in `backend/.env`: `GEMINI_API_KEYS=key1,key2,key3` (a single `GEMINI_API_KEY=` also works; both are merged).
- Keys are tried **in order**. If one is rate-limited (429), erroring (5xx), unreachable, or rejected as invalid, the next key is used
  immediately and the bad key rests (1 minute for rate limits/outages, 1 hour for invalid keys), then comes back automatically.
- If **every** key fails, the tutor still answers from the approved notes (labelled "the AI service is busy") instead of showing an error.
  AI question drafting shows a clear message and teachers can still add questions by hand.
- **Free-tier quotas are per model** (we measured 20 chat requests per day per model on the free tier). So `GEMINI_CHAT_MODEL` may list
  several models, comma-separated (default `gemini-flash-lite-latest,gemini-flash-latest,gemini-2.5-flash`). Each model is tried with every
  ready key before the next model. A key that is out of quota for one model rests only for that model (using Google's own retry delay, up to an hour).
- **Speed.** Flash-Lite is first because it answered in 1–4 s on every key we tested (Dec 2026), while `gemini-flash-latest` was overloaded:
  one key hung for 45 s and the others returned 503, which made the tutor take 50+ s. Now the tutor waits at most 15 s per model and key,
  keys that are resting are skipped (one last try only when every key rests), and one connection to Google is reused.
  If a model is slow again, change the order in `GEMINI_CHAT_MODEL` and restart the backend.
- Teachers can check health at `GET /teacher/ai-status` (shows "Key 1: ready / limited / resting" with the reason per model, never the keys).
- **After adding keys for the first time run `.\.venv\Scripts\python -m scripts.reindex`** once, so notes uploaded earlier get Gemini
  embeddings. (Until then the tutor still works, using keyword search.) Restart the server after editing `.env`.
- Several keys from the **same** Google project share one quota, so they will rate-limit together. Use keys from different projects for real redundancy.

## Adding the approved textbook
1. Log in as a teacher → **Study materials** → pick the chapter → upload the PDF (text-based PDFs only; scanned images are not read).
2. Wait for the badge to turn **ready**. Ask the tutor a question to check the page numbers it cites.
   A wrong or failed upload can be removed with **Delete**; the tutor stops using it straight away.
3. Review the **answer keys** of every question in **Question bank** against the textbook before students use them.
   The seeded questions were checked by hand, but they are *not* from the school's textbook.

## Adding questions
Question bank → *Add question* (manual) or *Generate 5 drafts* (needs a Gemini key). Drafts are invisible to students until approved.
A question used in a class assignment cannot be deleted, and moving it back to drafts does not remove it from that assignment
(every student keeps the same set). A question students have already answered can only be unapproved.

**Taking a quiz again is not the same quiz.** Every sitting gets its own paper: the questions come in a new order and the
options are shuffled. Numeric questions marked **New numbers each attempt** in the question bank also get new numbers,
with the answer and explanation worked out by code in `backend/app/services/variants.py` (no AI involved; checked by
`tests/test_variants.py`). The bank shows one example of each. The paper stays the same if the student refreshes, and the
result page shows exactly what the student saw. In an assignment each student gets different numbers, so answers cannot be
copied. If a teacher edits the question, options or answer, the numbers stop changing and the teacher's version is used.
Only the seeded maths questions have number generators; new questions (manual or AI) keep their numbers but are still
shuffled. To add a generator, write a function in `variants.py` and name it in the question's `variant` field.

## Setting a compulsory quiz for a class (assignments)
Assignments → **New assignment** → pick the class and chapter, then either let the app pick N approved questions
(balanced across topics) or tick the questions yourself, set a due date and keep **Compulsory** on.
- Every student in that class sees it at once (sidebar badge + dashboard card). There is no email or SMS notification.
- Each student can submit **once**. The correct answers are shown to students only **after the due date**, so the key
  cannot be shared early. Without a due date the answers are shown straight after submitting.
- **Submissions close at the due date.** Late submissions are refused by the server (the answer key is visible by then).
  Students who did not submit in time are shown as **Missed**; to give them another go, set a new assignment.
- The assignment page shows who has submitted, who is pending or missed, and how the class did on each question.
- Answers count as normal quiz evidence for the gap rules.
- An assignment can be deleted only while nobody has submitted it.
- Only **approved** questions can be used: add or approve more in the Question bank (including "Draft with AI").

## Dark mode and the streak calendar
- Every page has a light/dark switch (sun/moon button in the sidebar, mobile header, landing and login pages). The choice is saved per
  browser; with no choice saved, the device setting is used. Dark mode is one block at the end of `frontend/src/index.css`: it remaps
  the colour scales instead of adding `dark:` classes everywhere. Charts and meters take their colours from `frontend/src/theme.js`.
  Dark mode uses neutral greys (no blue tint). Indigo banners with white text carry the `theme-light` class, which brings the
  light-theme colours back inside them so their white buttons and bars look the same in both themes. Use it on any new banner.
- The student dashboard's "Study streak" calendar shows 26 weeks, one block per day, shaded by quiz answers + doubts asked that day
  (`calendar`, `longest_streak` in `GET /me/activity`).

## Changing the rules
All thresholds (50 %, 75 %, 10 answers, 40 % …) are constants at the top of `backend/app/services/analytics.py`. The UI text updates itself.
Run the tests afterwards: `.\.venv\Scripts\python -m pytest -q`.

## Known limitations (please read)
- Failover logic is tested against a simulated Gemini server. With the real keys, embedding the notes worked; chat answers were limited by
  the free-tier daily quota during development, so expect the "AI service is busy" fallback once a day's quota is used up.
  The relevance threshold for Gemini embeddings (0.45) is a starting guess and may need tuning on the real PDF.
- Content is a **sample** written for the demo, not the school's textbook: Class 10 Maths (Quadratic Equations, Arithmetic Progressions),
  Class 10 Science (Chemical Reactions and Equations) and Class 9 Maths (Polynomials).
- Ready for Vercel + Supabase, but not yet run against Supabase or deployed (see `deployment.md`).
- Gap labels need enough quiz evidence; new students show "Not enough evidence yet" by design.
- Login throttling is per server process (fine for one instance). No password-reset or email flow.
- Hindi answers need the Gemini key. Offline, the tutor quotes the English notes and only its "not found" message is in Hindi. The interface text is English.
- The app flags topics for practice. It does **not** diagnose learning difficulties or replace teachers.
- No automated browser tests; the UI was checked by hand in a browser.
