from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.models import AiChatHistory, SecuritySettings, User
from app.db.session import get_db
from app.schemas.api_schemas import AiAskRequest, AiAskResponse, CitationOut
from app.services.rag_service import ask_ollama_with_rag, retrieve_relevant_chunks

router = APIRouter(prefix="/api/ai", tags=["Ollama + RAG Study Tutor"])


@router.post("/ask", response_model=AiAskResponse)
async def ask_ai_tutor(
    payload: AiAskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sec = db.query(SecuritySettings).filter(SecuritySettings.id == 1).first()
    if sec and not sec.ai_tutor_enabled and current_user.role != "super_admin":
        raise HTTPException(status_code=403, detail="AI Tutor is currently paused by the Super Admin.")

    chunks = await retrieve_relevant_chunks(db, payload.question, subject_id=payload.subject_id, top_k=4)
    answer, connected, model_name = await ask_ollama_with_rag(payload.question, chunks)

    citations = [
        CitationOut(
            document_id=c["document_id"],
            title=c["title"],
            excerpt=c["excerpt"],
            score=c["score"],
        )
        for c in chunks
    ]

    db.add(
        AiChatHistory(
            user_id=current_user.id,
            subject_id=payload.subject_id,
            question=payload.question.strip(),
            answer=answer,
            model_name=model_name,
            citations=[c.model_dump() for c in citations],
        )
    )
    db.commit()

    return AiAskResponse(
        answer=answer,
        model_name=model_name,
        ollama_connected=connected,
        citations=citations,
    )
