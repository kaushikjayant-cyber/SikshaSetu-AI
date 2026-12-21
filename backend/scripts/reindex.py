"""Re-embed every stored material chunk with the CURRENT embedding model.

Run this after adding a Gemini key (or changing GEMINI_EMBED_MODEL) so existing notes, such as the
sample notes seeded before any key existed, get proper Gemini embeddings:

    .venv/Scripts/python -m scripts.reindex

It is safe to re-run. It stops (changing nothing for the remaining chunks) if every key fails.
"""
from sqlalchemy import select

from app.core.db import SessionLocal
from app.models import MaterialChunk
from app.services import llm


def main() -> None:
    if not llm.gemini_enabled():
        raise SystemExit("No Gemini key configured (GEMINI_API_KEY / GEMINI_API_KEYS). Nothing to do.")
    tag = llm.embed_tag()
    done = skipped = 0
    with SessionLocal() as db:
        for chunk in db.scalars(select(MaterialChunk).order_by(MaterialChunk.id)):
            if chunk.embed_model == tag:
                skipped += 1
                continue
            chunk.embedding = llm.embed([chunk.content], document=True)[0]
            chunk.embed_model = tag
            db.commit()   # commit as we go: a failure part-way keeps the work already done
            done += 1
    print(f"Re-indexed {done} chunk(s) with {tag}; {skipped} were already up to date.")


if __name__ == "__main__":
    main()
