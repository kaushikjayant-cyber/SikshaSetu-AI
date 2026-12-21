"""Teacher-facing content management: question bank and study materials."""
import uuid
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import BACKEND_DIR
from app.core.db import SessionLocal, get_db
from app.core.deps import get_current_user, require_teacher
from app.models import Assignment, Chapter, Material, MaterialChunk, Question, QuizQuestion, Response, Topic, User
from app.services import llm, quizgen
from app.services.ingest import ingest_material

router = APIRouter(tags=["content"])
UPLOAD_DIR = BACKEND_DIR / "uploads"
MAX_UPLOAD = 15 * 1024 * 1024
ALLOWED_ROOTS = [BACKEND_DIR.parent / "content", UPLOAD_DIR]


# ---------------------------------------------------------------- questions
class QuestionCreate(BaseModel):
    chapter_id: int
    topic_id: int
    stem: str
    options: list[str]
    correct_index: int
    explanation: str = ""
    difficulty: str = "medium"


class QuestionPatch(BaseModel):
    stem: str | None = None
    options: list[str] | None = None
    correct_index: int | None = None
    explanation: str | None = None
    difficulty: str | None = None
    status: Literal["draft", "approved"] | None = None


class GenerateIn(BaseModel):
    chapter_id: int
    topic_id: int
    n: int = 5


def _validated(**fields) -> quizgen.QuestionFields:
    try:
        return quizgen.QuestionFields(**fields)
    except ValidationError as e:
        msg = "; ".join(err["msg"].removeprefix("Value error, ") for err in e.errors())
        raise HTTPException(422, msg)


def _qout(q: Question, topic_name: str = "") -> dict:
    return {"id": q.id, "chapter_id": q.chapter_id, "topic_id": q.topic_id, "topic": topic_name, "stem": q.stem,
            "options": q.options, "correct_index": q.correct_index, "explanation": q.explanation,
            "difficulty": q.difficulty, "source": q.source, "status": q.status,
            "varies": bool(q.variant)}  # new numbers on each attempt


@router.get("/teacher/questions")
def list_questions(chapter_id: int, status: str | None = None, topic_id: int | None = None,
                   _: User = Depends(require_teacher), db: Session = Depends(get_db)):
    q = (select(Question, Topic.name).join(Topic, Topic.id == Question.topic_id)
         .where(Question.chapter_id == chapter_id).order_by(Question.status, Question.id))
    if status in ("draft", "approved"):
        q = q.where(Question.status == status)
    if topic_id:
        q = q.where(Question.topic_id == topic_id)
    return [_qout(qq, tn) for qq, tn in db.execute(q)]


def _topic_in_chapter(db: Session, chapter_id: int, topic_id: int) -> Topic:
    topic = db.get(Topic, topic_id)
    if db.get(Chapter, chapter_id) is None or topic is None or topic.chapter_id != chapter_id:
        raise HTTPException(404, "Chapter or topic not found")
    return topic


@router.post("/teacher/questions", status_code=201)
def create_question(body: QuestionCreate, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    topic = _topic_in_chapter(db, body.chapter_id, body.topic_id)
    f = _validated(stem=body.stem, options=body.options, correct_index=body.correct_index,
                   explanation=body.explanation, difficulty=body.difficulty)
    q = Question(chapter_id=body.chapter_id, topic_id=body.topic_id, stem=f.stem, options=f.options,
                 correct_index=f.correct_index, explanation=f.explanation, difficulty=f.difficulty,
                 source="teacher", status="draft", created_by=user.id)
    db.add(q)
    db.commit()
    return _qout(q, topic.name)


@router.get("/teacher/ai-status")
def ai_status(_: User = Depends(require_teacher)):
    """Is the AI configured and healthy? Shows per-key state but never the keys themselves."""
    return {"enabled": llm.gemini_enabled(), "keys": llm.key_status(),
            "mode": "gemini" if llm.gemini_enabled() else "offline (extractive tutor)"}


@router.post("/teacher/questions/generate", status_code=201)
def generate_questions(body: GenerateIn, user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    topic = _topic_in_chapter(db, body.chapter_id, body.topic_id)
    chapter = db.get(Chapter, body.chapter_id)
    n = max(1, min(body.n, 10))
    try:
        drafts = quizgen.generate_drafts(db, chapter, topic, n, user.id)
    except llm.LLMUnavailable as e:
        raise HTTPException(503, f"{e} You can still add questions manually.")
    except ValueError as e:
        raise HTTPException(422, str(e))
    except Exception:
        raise HTTPException(502, "The AI service had a problem. Please try again in a moment.")
    return [_qout(d, topic.name) for d in drafts]


@router.patch("/teacher/questions/{question_id}")
def update_question(question_id: int, body: QuestionPatch, _: User = Depends(require_teacher),
                    db: Session = Depends(get_db)):
    q = db.get(Question, question_id)
    if q is None:
        raise HTTPException(404, "Question not found")
    merged = {"stem": q.stem, "options": q.options, "correct_index": q.correct_index,
              "explanation": q.explanation, "difficulty": q.difficulty}
    merged.update({k: v for k, v in body.model_dump(exclude={"status"}).items() if v is not None})
    f = _validated(**merged)
    new_status = body.status or q.status
    if new_status == "approved" and not f.explanation.strip():
        raise HTTPException(422, "Add an explanation before approving this question")
    if (f.stem, f.options, f.correct_index) != (q.stem, q.options, q.correct_index):
        q.variant = None  # the teacher's own wording and numbers now win over the number generator
    q.stem, q.options, q.correct_index = f.stem, f.options, f.correct_index
    q.explanation, q.difficulty, q.status = f.explanation, f.difficulty, new_status
    db.commit()
    return _qout(q, db.get(Topic, q.topic_id).name)


@router.delete("/teacher/questions/{question_id}", status_code=204)
def delete_question(question_id: int, _: User = Depends(require_teacher), db: Session = Depends(get_db)):
    q = db.get(Question, question_id)
    if q is None:
        raise HTTPException(404, "Question not found")
    if db.scalar(select(func.count()).select_from(Response).where(Response.question_id == q.id)):
        raise HTTPException(409, "Students have already answered this question. Unapprove it instead of deleting.")
    if db.scalar(select(func.count()).select_from(Assignment).join(QuizQuestion, QuizQuestion.quiz_id == Assignment.quiz_id)
                 .where(QuizQuestion.question_id == q.id)):
        raise HTTPException(409, "This question is part of a class assignment, so it cannot be deleted.")
    # Unsubmitted chapter or practice sets may still list it; drop those links so no quiz points at a missing question.
    db.execute(QuizQuestion.__table__.delete().where(QuizQuestion.question_id == q.id))
    db.delete(q)
    db.commit()


# ---------------------------------------------------------------- materials
def _ingest_in_background(material_id: int, path: Path):
    with SessionLocal() as db:
        material = db.get(Material, material_id)
        try:
            ingest_material(db, material, path)
        except Exception:
            pass  # ingest_material already marked the material as failed


@router.get("/teacher/materials")
def list_materials(chapter_id: int, _: User = Depends(require_teacher), db: Session = Depends(get_db)):
    rows = db.scalars(select(Material).where(Material.chapter_id == chapter_id).order_by(Material.id))
    return [{"id": m.id, "title": m.title, "status": m.status, "created_at": m.created_at.isoformat()} for m in rows]


@router.post("/teacher/materials", status_code=201)
async def upload_material(background: BackgroundTasks, chapter_id: int = Form(...), title: str = Form(...),
                          file: UploadFile = File(...), user: User = Depends(require_teacher),
                          db: Session = Depends(get_db)):
    if db.get(Chapter, chapter_id) is None:
        raise HTTPException(404, "Chapter not found")
    ext = Path(file.filename or "").suffix.lower()
    if ext not in (".pdf", ".txt"):
        raise HTTPException(422, "Only .pdf and .txt files are supported")
    data = await file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, "File is too large (limit 15 MB)")
    if ext == ".pdf" and not data.startswith(b"%PDF"):
        raise HTTPException(422, "This file is not a valid PDF")
    title = title.strip()[:200]
    if not title:
        raise HTTPException(422, "Please give the material a title")

    UPLOAD_DIR.mkdir(exist_ok=True)
    path = UPLOAD_DIR / f"{uuid.uuid4().hex}{ext}"  # never use the client's filename on disk
    path.write_bytes(data)
    try:
        stored = str(path.relative_to(BACKEND_DIR.parent))
    except ValueError:  # upload folder outside the project (tests use a temporary one)
        stored = str(path)
    material = Material(chapter_id=chapter_id, title=title, file_path=stored,
                        status="processing", uploaded_by=user.id)
    db.add(material)
    db.commit()
    background.add_task(_ingest_in_background, material.id, path)
    return {"id": material.id, "title": material.title, "status": material.status}


@router.delete("/teacher/materials/{material_id}", status_code=204)
def delete_material(material_id: int, _: User = Depends(require_teacher), db: Session = Depends(get_db)):
    """Remove a wrong or failed upload. The tutor stops using it at once; past answers keep their citations."""
    m = db.get(Material, material_id)
    if m is None:
        raise HTTPException(404, "Material not found")
    if m.status == "processing":
        raise HTTPException(409, "This file is still being processed. Try again in a moment.")
    path = (BACKEND_DIR.parent / m.file_path).resolve()
    db.execute(MaterialChunk.__table__.delete().where(MaterialChunk.material_id == m.id))
    db.delete(m)
    db.commit()
    # Only uploaded copies are removed from disk; seeded sample notes in content/ stay in the repo.
    if UPLOAD_DIR.resolve() in path.parents and path.is_file():
        path.unlink(missing_ok=True)


@router.get("/materials/{material_id}/file")
def material_file(material_id: int, _: User = Depends(get_current_user), db: Session = Depends(get_db)):
    m = db.get(Material, material_id)
    if m is None or m.status != "ready":
        raise HTTPException(404, "Material not found")
    path = (BACKEND_DIR.parent / m.file_path).resolve()
    if not any(root.resolve() in path.parents for root in ALLOWED_ROOTS) or not path.is_file():
        raise HTTPException(404, "Material not found")
    return FileResponse(path, filename=path.name)
