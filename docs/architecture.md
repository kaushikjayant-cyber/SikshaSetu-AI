# ShikshaSetu AI: Architecture

Loop: **Identify → Understand → Improve → Measure.**

```
 Browser (React + Vite, Tailwind, Recharts)
        │  JSON over HTTPS, Bearer JWT
        ▼
 FastAPI backend ──► SQLAlchemy ──► SQLite (dev)  /  Postgres on Supabase (prod)
        │
        ├─ services/analytics.py   gap rules (pure Python, thresholds in one place)
        ├─ services/rag.py         retrieve passages → answer only from them
        ├─ services/ingest.py      PDF/.txt → page-aware chunks → embeddings
        ├─ services/quizgen.py     AI question drafts (always saved as DRAFT)
        └─ services/llm.py         Gemini REST (key stays on the server) + offline fallback
```

## Who can do what (enforced on the server, tested on every route)
| Role | Can | Cannot |
|---|---|---|
| Student | study, ask the tutor, take quizzes, practise, see **own** progress | see other students, teacher pages, answer keys before submitting |
| Teacher | manage questions/materials, see **assigned classes**, update interventions | see classes not assigned to them |
| Admin | everything a teacher can, for every class | – |

`tests/test_security.py` walks every registered route and checks: no token → 401, student on `/teacher/*` → 403,
teacher on student-only routes → 403. A new endpoint that forgets its guard fails the test run.

## Gap rules (the "Identify" and "Measure" steps)
Defined in `backend/app/services/analytics.py` and shown to users in the UI ("How are these labels decided?").

- Per student × topic, look at the **last 10 answers**.
- Need **≥ 5 answers from ≥ 2 separate quizzes**, otherwise the label is *Not enough evidence yet*. We do not guess.
- Accuracy **< 50 %** → Needs support · **50–74 %** → Developing · **≥ 75 %** → Secure.
- **Class-wide gap**: ≥ 40 % of students *with enough evidence* (and at least 3 of them) need support.
- Interventions are only *suggestions* (`suggested → planned → done / dismissed`). The teacher decides; a refresh never overwrites a teacher's choice.

No machine learning is involved in these labels, so every label can be explained with the numbers behind it.

## AI tutor (the "Understand" step)
1. Teacher uploads approved PDF/.txt → text split into ~900-character, page-tagged chunks → embedded.
2. Question comes in → top chunks retrieved from **that chapter only**.
3. If nothing scores above the relevance threshold the tutor says it cannot find it in the approved material (English or Hindi) instead of guessing.
4. Otherwise the answer is built from those passages and cites **material title + page**.

**With one or more Gemini keys** (`GEMINI_API_KEYS`, tried in order with automatic failover; if all fail the tutor drops to the offline mode below): Gemini embeddings + Gemini writes the answer (told to reply `NOT_IN_MATERIAL` when the passages don't cover it).
**Without a key**: local hashed embeddings + TF-IDF retrieval, and the tutor quotes the passages (extractive). It still works and still cites pages.

## Class assignments
`POST /teacher/assignments` builds a quiz (`kind = "assigned"`) from approved questions of one chapter of the class's
grade and links it to the class (`assignments` table). Students of that class (and only them) can open it; one
submission each (409 on a second try); answer keys stay hidden in results until `due_at`. Teachers track completion and
per-question accuracy at `GET /teacher/assignments/{id}`.

## Quizzes and security details
- `GET /quizzes/{id}` never contains `correct_index` or `explanation`. Scoring happens on the server; unanswered = wrong.
- AI-written questions are saved as **draft**; students never see a question until a teacher approves it (approval requires an explanation).
- Uploads: `.pdf`/`.txt` only, 15 MB limit, PDF magic-byte check, random file names, served only to logged-in users.
- CSV export neutralises spreadsheet formulas. Login is throttled (8 failures / 5 min per user+IP). `APP_ENV=production` refuses to start with a weak `JWT_SECRET`.
- Secrets are only in `backend/.env` (git-ignored). The frontend contains no keys.
