# Demo script (about 4½ minutes)

**Before you start:** backend + frontend running, database freshly seeded (`seed_demo` then `seed_synthetic`; step 16 submits Aarav's assignment, so re-seed before the next run), two browser windows
(or one normal + one private) so you can stay logged in as both roles. Say at the start: *"All classmates in this demo are synthetic."*

| # | Time | Do | Say |
|---|---|---|---|
| 1 | 0:00 | Log in as **aarav** → Dashboard | "Aarav is a Class 10-A student. Everything here is demo data. Every number on this page is computed from his own quiz answers and questions." |
| 2 | 0:20 | **My subjects** → Mathematics | "Subject by subject, chapter by chapter: what he has practised and where he is strong or needs support." |
| 3 | 0:35 | **AI tutor & doubts** → Ch. 4 Quadratic Equations → *What is the discriminant and why does it matter?* | "The answer comes only from the approved notes and cites the page." (point at the page chips and the sources box, then click **Helpful**) |
| 4 | 1:00 | *Only if the AI key is working (not the "busy" note):* switch to हिन्दी and ask again | "With the AI key on, the tutor answers in Hindi." |
| 5 | 1:10 | Ask: *Who won the cricket world cup in 2011?* | "If it isn't in the approved material, the tutor says so instead of guessing." Point at **My doubts**: every question is saved for revision. |
| 6 | 1:30 | Any page → floating **Ask a doubt** button | "Doubts can be asked from anywhere, without leaving the page." Close it. |
| 7 | 1:40 | **My progress** | "*Discriminant and nature of roots* — **Needs support**, 3 of 10 correct across 2 quizzes. We always show the evidence." |
| 8 | 1:55 | **Practise this topic**, answer 2–3 questions | "A short practice set on exactly that topic." |
| 9 | 2:15 | Other window: log in as **teacher1** → Overview | "One teacher, three classes, all synthetic: 70 students. Each class card shows its average and its class-wide gap." |
| 10 | 2:35 | Sidebar → **Class 10-A** → **Learning gaps** tab | "13 of 28 students need support on the discriminant — a class-wide gap, not one student's problem. Here is the evidence and a suggested intervention." |
| 11 | 2:55 | **Plan it** | "It only *suggests*. The teacher decides." |
| 12 | 3:05 | **Doubts** tab | "What the class asked the tutor, anonymous: which chapters confuse them and which questions the notes could not answer — a hint to add material." |
| 13 | 3:25 | **Students** tab → **Aarav (demo)** | "Every label is backed by evidence the teacher can check." |
| 14 | 3:40 | Switch class → **10-B** | "Each class has its own picture: here it's balancing chemical equations in Science." |
| 15 | 3:50 | **Assignments** → *Weekly test: Quadratic Equations* | "The teacher can set a compulsory quiz for the whole class. 17 of 28 have submitted; here is who is still pending and which question the class found hardest." |
| 16 | 4:05 | Aarav's window → **Assignments** (red badge) → **Start**, submit | "Students see it straight away. One attempt, the answer key stays hidden until the due date so it can't be shared, and submissions close at the due date." |
| 17 | 4:20 | Close | "Identify, understand, improve, measure, with the teacher in control." |

## If something goes wrong
- *Tutor errors/slow:* it is probably the API sleeping (free hosting) — keep a tab with `/health` open beforehand.
- *Class overview empty:* `seed_synthetic` was not run on this database.
- *Tutor says "the AI service is busy":* the free Gemini quota for the day is used up; answers still come from the notes. Say so honestly and skip step 4.
- *Intervention already "Planned" from a rehearsal:* click **Reset to suggested** or re-seed.
- There is **no backup video yet**; record one after the final rehearsal.

## Claims you may make (all measured in `pytest`)
- Tutor test set: 12 of 12 in-material questions answered with the right page cited; 6 of 6 out-of-material questions declined (offline mode).
- 305 automated backend tests pass, including a sweep proving every API route requires login and respects roles.
## Claims you must NOT make
- Any accuracy, learning-improvement or time-saving percentage. Nothing like that has been measured.
- That it was tested with real students, or with live Gemini, or deployed.
