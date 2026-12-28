"""Turn an approved document (PDF or text) into searchable chunks."""
import re

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.models import Material, MaterialChunk
from app.services import llm

MAX_CHARS = 900
PAGE_MARK = re.compile(r"^=== Page (\d+) ===\s*$", re.M)


def read_pages(name: str, data: bytes) -> list[tuple[int, str]]:
    """Return [(page_number, text)]. PDFs use real pages; .txt uses '=== Page N ===' markers."""
    if name.lower().endswith(".pdf"):
        import fitz  # PyMuPDF

        with fitz.open(stream=data, filetype="pdf") as doc:
            return [(i + 1, page.get_text()) for i, page in enumerate(doc)]
    text = data.decode("utf-8-sig")
    parts = PAGE_MARK.split(text)
    if len(parts) == 1:
        return [(1, text)]
    # parts = [preamble, "1", text1, "2", text2, ...]
    return [(int(parts[i]), parts[i + 1]) for i in range(1, len(parts), 2)]


def clean(text: str) -> str:
    text = text.replace("\r", "")
    text = re.sub(r"-\n(?=[a-z])", "", text)  # re-join words hyphenated across lines
    text = re.sub(r"[ \t]+", " ", text)
    return text.strip()


def chunk_pages(pages: list[tuple[int, str]]) -> list[tuple[int, str]]:
    """Split into paragraph-based chunks of ~MAX_CHARS, keeping the page number."""
    chunks: list[tuple[int, str]] = []
    for page, raw in pages:
        text = clean(raw)
        if not text:
            continue
        current = ""
        for para in re.split(r"\n\s*\n", text):
            para = " ".join(para.split())
            if not para:
                continue
            if current and len(current) + len(para) > MAX_CHARS:
                chunks.append((page, current))
                current = ""
            current = f"{current}\n{para}".strip()
        if current:
            chunks.append((page, current))
    return chunks


def ingest_material(db: Session, material: Material, name: str, data: bytes) -> int:
    """(Re)build all chunks for a material. Returns the chunk count; sets material.status."""
    try:
        chunks = chunk_pages(read_pages(name, data))
        if not chunks:
            raise ValueError("No readable text found (scanned PDFs need OCR).")
        vectors = llm.embed([c[1] for c in chunks], document=True)
        db.execute(delete(MaterialChunk).where(MaterialChunk.material_id == material.id))
        tag = llm.embed_tag()
        for (page, content), vec in zip(chunks, vectors):
            db.add(MaterialChunk(material_id=material.id, chapter_id=material.chapter_id, page=page,
                                 content=content, embedding=vec, embed_model=tag))
        material.status = "ready"
        db.commit()
        return len(chunks)
    except Exception:
        db.rollback()
        material.status = "failed"
        db.commit()
        raise
