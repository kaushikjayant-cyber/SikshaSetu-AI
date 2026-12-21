# ShikshaSetu AI — 7-Day Build Plan

**Window:** Sun 20 Dec → Sat 26 Dec 2026 (handover). **Developer:** you (primary). **Students:** content, testing, data, presentation.
**Rule of the week:** a working end-to-end loop (Identify → Understand → Improve → Measure) beats any extra feature. Every day ends with something that runs.

---

## 1. Decisions (locked unless you object today)

| Area | Choice | Why |
|---|---|---|
| Frontend | React (Vite, **JavaScript**) + Tailwind + Recharts + React Router | Fastest to build; students can read JS more easily than TS |
| Backend | Python 3.11 + FastAPI + SQLAlchemy 2 + Pydantic | Matches the brief; Python is good for RAG + analytics |
| Database | Supabase **Postgres + pgvector** (used as a database only) | One store for app data *and* embeddings — no separate vector DB |
| Auth | **Backend-issued JWT** (bcrypt passwords, role in `users` table) | One place for RBAC; frontend never holds a Supabase key. Simpler than Supabase Auth + RLS for a 1-week build |
| LLM | Gemini Flash-class model for chat + quiz generation; Gemini embedding model (768-dim) | Model names live in `.env` — verify current names on Day 1 |
| PDF text | PyMuPDF | Fast, keeps page numbers for citations |
| Analytics | SQL aggregation + Pandas for reports/CSV | Transparent, explainable rules |
| Hosting | Vercel (frontend) + Render (backend) + Supabase | Free tiers; see cold-start risk in §8 |
| Migrations | One `schema.sql` run in Supabase SQL editor + `seed_demo.py` | No Alembic overhead this week |

**Demo content scope:** Class 10 Mathematics, **2 chapters** (pick ones the school teaches now, e.g. *Quadratic Equations* and *Arithmetic Progressions*), 4–6 topics per chapter, using a school-approved PDF. Other subjects/classes appear in the catalogue but aren't required to be fully loaded.

**Hindi:** answers in Hindi or English via a language toggle (the model translates the explanation; source text stays as in the PDF). Hindi PDF ingestion is a stretch goal — Hindi PDF text extraction is often garbled.

---

## 2. MVP scope

**P0 (must ship):** login + roles · subject/chapter/material browsing · grounded AI tutor with citations · teacher-approved MCQ bank (AI-generated drafts) · quiz taking + server-side scoring · topic-level gap detection with evidence · student progress + targeted practice · teacher class dashboard + student drill-down + suggested interventions the teacher accepts/dismisses.

**P1 (only if P0 is done by Thu night):** downloadable class/student report (CSV/PDF) · simple 7-day study plan from weak topics · basic admin page (users/classes).

**Cut list (in this order if behind):** admin UI → reports → Hindi toggle → material upload UI (seed by script instead) → AI quiz generation UI (pre-generate via script, keep approval).

**Out of scope:** hardware, ERP, attendance, parents, native app, voice.

---

## 3. Architecture

```
React (Vercel) ──HTTPS/JWT──► FastAPI (Render) ──► Supabase Postgres + pgvector
                                     │
                                     └──► Gemini API (chat, quiz drafts, embeddings)
```

**RAG flow:** PDF → PyMuPDF text per page → clean → chunk (~700 tokens, 100 overlap, keep chapter + page) → embed → `material_chunks`.
Question → embed → top-5 cosine search **filtered to the chapter** → prompt with passages → answer + cited pages. If best similarity < threshold, or the model says the material doesn't cover it → reply "This isn't in your approved material" (no invented textbook facts).

**Quiz generation:** teacher picks chapter + topic → Gemini with a JSON response schema (`stem, options[4], correct_index, explanation, topic, difficulty`) grounded on that topic's chunks → Pydantic validation (4 unique options, index 0–3, non-empty explanation) → saved as **draft** → teacher approves/edits → only **approved** questions reach students. Answer keys are never sent to the browser before submission.

---

## 4. Learning-gap rules (transparent, shown on screen)

Per student × topic, using the **last 10 responses** on that topic:

| Status | Rule |
|---|---|
| Not enough evidence | < 5 responses **or** from < 2 separate attempts |
| Needs support | accuracy < 50% |
| Developing | 50% – < 75% |
| Secure | ≥ 75% |

**Class topic flag:** a topic is a class-wide gap if ≥ 40% of students *with enough evidence* are "Needs support".
**Evidence shown to teachers:** response count, correct count, accuracy, attempt dates, sample missed questions.
**Interventions are suggestions:** e.g. "Re-teach *Discriminant* to 9 students; assign practice set". Teacher marks *Planned / Done / Dismissed* — nothing happens automatically.
**Wording:** "topic needing practice", never "weak student", "disability" or "ability".

All thresholds live in one config file so students can explain and tweak them.

---

## 5. Data model (`backend/schema.sql`)

```
users(id, name, username, password_hash, role[student|teacher|admin], class_id NULL)
classes(id, name, grade)                       teacher_classes(teacher_id, class_id)
subjects(id, name, grade)                      chapters(id, subject_id, number, title)
topics(id, chapter_id, name, description)
materials(id, chapter_id, title, file_path, status[processing|ready|failed], uploaded_by, created_at)
material_chunks(id, material_id, chapter_id, page, content, embedding vector(768))
questions(id, chapter_id, topic_id, stem, options jsonb, correct_index, explanation,
          difficulty, source[ai|teacher], status[draft|approved], created_by)
quizzes(id, chapter_id, title, kind[chapter|practice], created_by, created_at)
quiz_questions(quiz_id, question_id, position)
attempts(id, quiz_id, student_id, submitted_at, score, total)
responses(id, attempt_id, question_id, topic_id, selected_index, is_correct)
tutor_logs(id, student_id, chapter_id, question, answer, sources jsonb, grounded bool, created_at)
interventions(id, teacher_id, class_id, topic_id, student_ids jsonb, note, status[suggested|planned|done|dismissed], created_at)
```

**Access rules (enforced in FastAPI dependencies):** students only see their own attempts/progress; teachers only classes in `teacher_classes`; admins everything. Every teacher/student endpoint checks this — write one test per rule.

---

## 6. API contract (v1)

| Method & path | Role | Purpose |
|---|---|---|
| `POST /auth/login` → `{token, user}` · `GET /auth/me` | all | Login, current user |
| `GET /subjects` · `GET /subjects/{id}/chapters` · `GET /chapters/{id}` | all | Catalogue (chapter includes topics + materials) |
| `GET /materials/{id}/file` | all | View PDF |
| `POST /materials` (multipart) | teacher | Upload PDF → background ingestion |
| `POST /tutor/ask` `{chapter_id, question, language}` → `{answer, grounded, sources:[{material, page, snippet}]}` | student | Grounded tutor |
| `GET /chapters/{id}/quizzes` · `GET /quizzes/{id}` (no answers) | student | Quiz list / take quiz |
| `POST /quizzes/{id}/attempts` `{answers:[{question_id, selected_index}]}` → score, per-question result + explanation, topic breakdown | student | Submit + server scoring |
| `GET /me/progress` → topic statuses + evidence + recommendations | student | My progress |
| `POST /me/practice` `{topic_id}` → new practice quiz | student | Targeted practice |
| `POST /teacher/questions/generate` `{chapter_id, topic_id, n}` · `GET /teacher/questions?status=draft` · `PATCH /teacher/questions/{id}` | teacher | Draft → review → approve |
| `GET /teacher/classes` · `GET /teacher/classes/{id}/overview` | teacher | Class KPIs, topic heatmap, students needing support |
| `GET /teacher/classes/{id}/students/{sid}` | teacher | Student drill-down with evidence |
| `GET /teacher/classes/{id}/interventions` · `PATCH /teacher/interventions/{id}` | teacher | Suggested interventions; teacher decides |
| `GET /teacher/classes/{id}/report.csv` | teacher | P1 report |

FastAPI auto-generates `/docs` (Swagger) — that's our API documentation.

---

## 7. Repository layout

```
Siksha-Setu/
├─ frontend/
│  └─ src/
│     ├─ api/client.js            # fetch wrapper + JWT
│     ├─ auth/AuthContext.jsx     # login state, role-based routes
│     ├─ components/              # Card, Chart, QuizQuestion, SourceChip, StatusBadge …
│     └─ pages/
│        ├─ Login.jsx
│        ├─ student/  Dashboard, Chapter (materials + tutor), Quiz, Result, Progress
│        └─ teacher/  Dashboard, ClassOverview, StudentDetail, QuestionBank, Materials
├─ backend/
│  ├─ app/
│  │  ├─ main.py
│  │  ├─ core/        config.py, db.py, security.py, deps.py (role guards)
│  │  ├─ models/      SQLAlchemy models
│  │  ├─ schemas/     Pydantic request/response models
│  │  ├─ routers/     auth, catalog, materials, tutor, quizzes, progress, teacher
│  │  └─ services/    gemini.py, ingest.py, rag.py, quizgen.py, analytics.py
│  ├─ schema.sql
│  ├─ scripts/        seed_demo.py, ingest_pdf.py, generate_questions.py
│  └─ tests/
├─ content/           # approved PDFs (gitignored if licensing unclear)
├─ docs/              architecture.md, demo-script.md, handover.md, slides/
├─ .env.example
└─ README.md
```

---

## 8. Day-by-day schedule

Each day has a **"done when"** check. Don't start the next day's work until it passes.

### Day 1 — Sun 20 Dec · Foundations
- Confirm deadline (date + time + what "handover" means), get the approved PDF chapters, pick the 2 chapters.
- Create GitHub repo, Supabase project (enable `vector` extension), Gemini API key, `.env` files.
- Scaffold `frontend/` (Vite + Tailwind + Router) and `backend/` (FastAPI, config, DB connection).
- Write and run `schema.sql`; models for all tables.
- Auth: `/auth/login`, `/auth/me`, JWT, bcrypt, role guards; login page + role-based redirect.
- Seed script v1: 1 class, 1 teacher, 3 students, subject/chapters/topics.
- **Students:** list topics per chapter (learning objectives) from the textbook; start the problem-statement slide.
- **Done when:** student and teacher can log in locally and land on different (empty) dashboards.

### Day 2 — Mon 21 Dec · Student portal + quiz engine
- Catalogue endpoints + Student dashboard → chapter page (topics, materials list, PDF viewer link).
- Quiz endpoints: list, fetch (no answers), submit with server-side scoring, store attempts/responses.
- Quiz UI (one question per screen, progress bar), result page with explanations and topic breakdown.
- Hand-write ~10 seed questions per chapter (students can draft these) so quizzes work before AI exists.
- **Done when:** a student takes a quiz end-to-end and the attempt + responses are in the DB; the browser never receives `correct_index` before submitting.

### Day 3 — Tue 22 Dec · AI tutor (RAG)
- `ingest.py`: PDF → pages → chunks → embeddings → `material_chunks`; `ingest_pdf.py` CLI; ingest both chapters.
- `rag.py` similarity search (chapter-filtered) + grounded prompt + "not in material" fallback.
- `/tutor/ask` + chat panel on the chapter page with source chips (material + page) and EN/HI toggle.
- Log questions to `tutor_logs`.
- Test with 15 questions: 10 in-material, 5 out-of-material (e.g. "Who won the World Cup?") — record results honestly.
- **Done when:** in-material questions get answers with correct page citations; out-of-material questions are declined.

### Day 4 — Wed 23 Dec · Quiz generation + teacher question bank
- `quizgen.py` with JSON schema output + Pydantic validation + retry once on invalid output.
- Teacher Question Bank page: generate drafts per topic, edit, approve/reject.
- `generate_questions.py` script to pre-build an approved bank (aim ~8 per topic) — students review every question for correctness.
- Practice quiz builder: `/me/practice` picks approved questions for a topic, avoiding recently seen ones.
- Material upload endpoint + simple teacher Materials page (background ingestion, status shown). *(cut-list item)*
- **Done when:** teacher generates → reviews → approves questions, and a student can take a practice quiz built from them.

### Day 5 — Thu 24 Dec · Gap detection + dashboards
- `analytics.py`: topic status per student (rules in §4), class topic flags, intervention suggestions.
- `seed_demo.py` v2: **synthetic** class of ~30 students with realistic attempt history (some topics clearly weak), labelled "Demo data — synthetic" in the UI.
- Student Progress page: topic badges, evidence, "Practice this topic" + "Ask the tutor about this" buttons.
- Teacher: Class Overview (avg score, topic heatmap with Recharts, students needing support), Student Detail (evidence table, attempt history), Interventions panel (Planned / Done / Dismissed).
- **Done when:** a new quiz attempt visibly changes the student's topic status *and* the teacher's dashboard after refresh.
- **Checkpoint:** if P0 isn't complete by tonight, Friday is integration only — no P1.

### Day 6 — Fri 25 Dec · Integrate, deploy, harden
- Deploy backend to Render, frontend to Vercel; CORS, env vars, seed production DB with demo data.
- Full demo walkthrough on the deployed site ×3; fix bugs found.
- Access-control tests (student can't read another student; teacher can't read another class).
- Loading/empty/error states, mobile check on a phone, basic accessibility (labels, contrast, keyboard).
- P1 if time: CSV report, study plan.
- Docs: README (setup/run), `.env.example`, `architecture.md`, adding new PDFs, changing keys/credentials, known limitations.
- **Students:** run the demo script themselves; log every bug they hit.
- **Done when:** the full demo story runs on the deployed URL without touching code.

### Day 7 — Sat 26 Dec · Handover
- Morning: fix only demo-breaking bugs. **Feature freeze.**
- Record a backup demo video (in case Wi-Fi/hosting fails at the venue).
- Finalise slides + 3–5 min demo script; students rehearse and answer likely judge questions.
- Hand over: repo access, deployed URLs, demo accounts (no real passwords in docs), handover doc, ownership of API keys/hosting accounts.

---

## 9. Demo storyline (what the judges see)

1. Student **Aarav (demo)** logs in → Class 10 Maths → *Quadratic Equations*.
2. Asks tutor "What is the discriminant and why does it matter?" → answer cites *page N* of the approved PDF; toggles to Hindi.
3. Asks something off-syllabus → tutor says it's not in the approved material (shows grounding).
4. Takes the chapter quiz → misses discriminant questions → result shows topic breakdown.
5. Progress page: *Nature of roots* → **Needs support** (shows "4/10 correct across 3 attempts").
6. Clicks **Practice this topic** → targeted practice set.
7. Teacher logs in → class heatmap shows *Nature of roots* is a class-wide gap (12 of 28 students, synthetic data).
8. Opens Aarav's evidence → sees suggested intervention → marks it **Planned**. Teacher stays in control.

---

## 10. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Render free tier sleeps (≈1 min cold start) | Open the site 5 min before demo; or use a paid instance for demo week; keep backup video |
| Supabase free project pauses after inactivity | Touch it daily; check on demo morning |
| Gemini rate limits / outage during demo | Pre-generated question bank; cache tutor answers for the scripted demo questions; backup video |
| AI writes a wrong question | Draft → teacher approval before any student sees it |
| PDF text extraction is messy | Pick clean PDFs Day 1; inspect chunks; hand-fix if needed |
| Scope creep | Cut list in §2; Thursday-night checkpoint |
| Secrets leak | `.env` gitignored from first commit; keys only on backend; `.env.example` only |

---

## 11. Student roles (suggested)

| Team | Work |
|---|---|
| Content | Topic lists, hand-written seed questions, reviewing AI questions for correctness |
| QA | Run the demo daily from Day 3, log bugs, test access rules and wrong inputs |
| Data | Help design the synthetic dataset; explain the gap-detection rules |
| Presentation | Problem statement, architecture slide, demo script, judge Q&A prep, backup video |

Every student should be able to explain: the problem, the Identify → Understand → Improve → Measure loop, how RAG keeps answers grounded, the gap rules, and the limitations.

---

## 12. Honesty rules for the pitch

- Demo class data is **synthetic** and labelled as such on screen and in slides.
- No invented accuracy, improvement or time-saving numbers. Only report what we measured (e.g. "tutor declined 5/5 off-syllabus test questions in our test set").
- The platform flags topics needing practice from quiz evidence; it does not diagnose, rank intelligence, or replace teachers.

---

## 13. Open questions (answer today)

1. Exact handover time on the 26th, and what's being judged (live demo, slides, code, video)?
2. Which class and chapters does the school want shown? Can they give an approved PDF?
3. Will hosting (Render/Vercel/Supabase/Gemini) be on your account or the school's? Who owns the keys after handover?
4. How many hours/day can you build, and how many students will help (and with what)?
