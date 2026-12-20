import io
import math
import re
from typing import List, Optional, Tuple
from uuid import UUID

import httpx
from pypdf import PdfReader
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import DocumentChunk, StudyDocument

settings = get_settings()

CHUNK_WORDS = 260
CHUNK_OVERLAP = 40


def extract_text_from_pdf(pdf_bytes: bytes) -> Tuple[str, int]:
    """Safely extract text and page count from validated PDF bytes."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages = []
    for page in reader.pages:
        pages.append((page.extract_text() or "").strip())
    return "\n\n".join(pages), len(reader.pages)


def chunk_text(text: str, chunk_words: int = CHUNK_WORDS, overlap: int = CHUNK_OVERLAP) -> List[str]:
    words = text.split()
    if not words:
        return []
    chunks = []
    step = max(chunk_words - overlap, 50)
    for start in range(0, len(words), step):
        segment = words[start : start + chunk_words]
        if len(segment) >= 12 or start == 0:
            chunks.append(" ".join(segment))
        if start + chunk_words >= len(words):
            break
    return chunks


async def generate_embedding(text: str) -> Optional[List[float]]:
    """Call Ollama's embedding endpoint; returns None gracefully if Ollama is offline."""
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            res = await client.post(
                f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/embeddings",
                json={"model": settings.OLLAMA_EMBED_MODEL, "prompt": text},
            )
            if res.status_code == 200:
                data = res.json()
                emb = data.get("embedding")
                if isinstance(emb, list) and emb:
                    return [float(x) for x in emb]
    except Exception:
        return None
    return None


def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def lexical_score(query: str, text: str) -> float:
    tokens = {t for t in re.findall(r"[a-zA-Z0-9]{3,}", query.lower())}
    if not tokens:
        return 0.0
    doc_lower = text.lower()
    hits = sum(1 for tok in tokens if tok in doc_lower)
    return hits / len(tokens)


async def index_document_for_rag(db: Session, doc: StudyDocument, pdf_bytes: bytes) -> int:
    """Extract PDF text, chunk it, optionally embed via Ollama, and store chunks in PostgreSQL."""
    full_text, page_count = extract_text_from_pdf(pdf_bytes)
    doc.page_count = page_count

    db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).delete()
    chunks = chunk_text(full_text)

    for idx, content in enumerate(chunks):
        embedding = await generate_embedding(content)
        db.add(
            DocumentChunk(
                document_id=doc.id,
                subject_id=doc.subject_id,
                chunk_index=idx,
                content=content,
                embedding=embedding,
                token_count=len(content.split()),
            )
        )

    doc.is_rag_indexed = len(chunks) > 0
    db.commit()
    return len(chunks)


async def retrieve_relevant_chunks(
    db: Session,
    question: str,
    subject_id: Optional[UUID] = None,
    top_k: int = 4,
) -> List[dict]:
    """Hybrid vector + lexical retrieval over approved study documents."""
    query = (
        db.query(DocumentChunk, StudyDocument)
        .join(StudyDocument, StudyDocument.id == DocumentChunk.document_id)
        .filter(StudyDocument.status == "approved")
    )
    if subject_id:
        query = query.filter(DocumentChunk.subject_id == subject_id)

    rows = query.limit(400).all()
    if not rows:
        return []

    query_embedding = await generate_embedding(question)
    scored = []
    for chunk, doc in rows:
        if query_embedding and chunk.embedding:
            score = cosine_similarity(query_embedding, chunk.embedding)
        else:
            score = lexical_score(question, chunk.content)
        if score > 0:
            scored.append(
                {
                    "document_id": str(doc.id),
                    "title": doc.title,
                    "content": chunk.content,
                    "excerpt": chunk.content[:220] + ("..." if len(chunk.content) > 220 else ""),
                    "score": round(float(score), 4),
                }
            )

    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored[:top_k]


async def ask_ollama_with_rag(question: str, context_chunks: List[dict]) -> Tuple[str, bool, str]:
    """Generate a grounded study answer using Ollama with retrieved PDF context."""
    context_block = "\n\n".join(
        f"[Source {i + 1}: {c['title']}]\n{c['content']}" for i, c in enumerate(context_chunks)
    )
    system_prompt = (
        "You are Ashustudy Hub's AI Study Tutor. Give clear, concise, exam-ready explanations. "
        "Prefer grounding your answer in the provided verified course sources and cite them as [Source N]. "
        "If the context does not contain the answer, clearly say so before giving general guidance."
    )
    user_prompt = (
        f"Verified Course Context:\n{context_block or 'No matching PDF chunks indexed yet.'}\n\n"
        f"Student Question:\n{question}"
    )

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            res = await client.post(
                f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/chat",
                json={
                    "model": settings.OLLAMA_CHAT_MODEL,
                    "stream": False,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
            if res.status_code == 200:
                data = res.json()
                answer = data.get("message", {}).get("content", "").strip()
                if answer:
                    return answer, True, settings.OLLAMA_CHAT_MODEL
    except Exception:
        pass

    if context_chunks:
        fallback = (
            "Ollama is currently offline, so here are the most relevant excerpts from your indexed "
            "study PDFs:\n\n"
            + "\n\n".join(f"**[Source {i + 1}: {c['title']}]**\n{c['excerpt']}" for i, c in enumerate(context_chunks))
        )
    else:
        fallback = (
            "Ollama is not reachable at "
            f"`{settings.OLLAMA_BASE_URL}` and no matching PDF chunks are indexed yet. "
            "Start Ollama (`ollama serve`), pull your model, and upload approved PDFs to enable grounded RAG answers."
        )
    return fallback, False, f"{settings.OLLAMA_CHAT_MODEL} (offline)"
