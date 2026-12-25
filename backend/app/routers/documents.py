import uuid
from datetime import datetime, timezone
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user, require_roles, safe_storage_path, validate_pdf_bytes
from app.db.models import SecuritySettings, StudyDocument, Subject, User
from app.db.session import get_db
from app.schemas.api_schemas import DocumentModerateRequest, DocumentOut
from app.services.audit import log_security_event
from app.services.rag_service import index_document_for_rag

settings = get_settings()
router = APIRouter(prefix="/api/documents", tags=["Secure PDF Library"])


@router.get("", response_model=List[DocumentOut])
def list_documents(
    subject_id: UUID | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(StudyDocument)
    if subject_id:
        q = q.filter(StudyDocument.subject_id == subject_id)
    if current_user.role == "student":
        # Students only see approved PDFs plus their own pending uploads
        q = q.filter((StudyDocument.status == "approved") | (StudyDocument.uploaded_by == current_user.id))
    return q.order_by(StudyDocument.created_at.desc()).all()


@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_pdf(
    request: Request,
    subject_id: UUID = Form(...),
    title: str = Form(..., min_length=2, max_length=200),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sec = db.query(SecuritySettings).filter(SecuritySettings.id == 1).first()
    max_mb = sec.max_upload_size_mb if sec else 15
    if current_user.role == "student" and sec and not sec.allow_student_uploads:
        raise HTTPException(status_code=403, detail="Student PDF uploads are currently disabled by Super Admin.")

    if not db.query(Subject).filter(Subject.id == subject_id).first():
        raise HTTPException(status_code=404, detail="Selected subject does not exist.")

    pdf_bytes = await file.read()
    checksum = validate_pdf_bytes(pdf_bytes, file.filename or "", max_mb)

    # Store using random UUID filename to eliminate filename collisions & traversal attacks
    stored_filename = f"{uuid.uuid4().hex}.pdf"
    target_path = safe_storage_path(settings.upload_path, stored_filename)
    target_path.write_bytes(pdf_bytes)

    initial_status = "approved" if current_user.role in ("super_admin", "admin") else "pending_review"
    doc = StudyDocument(
        subject_id=subject_id,
        uploaded_by=current_user.id,
        title=title.strip(),
        original_filename=(file.filename or "document.pdf")[:255],
        stored_filename=stored_filename,
        mime_type="application/pdf",
        file_size_bytes=len(pdf_bytes),
        sha256_checksum=checksum,
        status=initial_status,
        moderated_by=current_user.id if initial_status == "approved" else None,
        moderated_at=datetime.now(timezone.utc) if initial_status == "approved" else None,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # Extract text & index chunks into RAG knowledge base when approved
    if initial_status == "approved":
        try:
            await index_document_for_rag(db, doc, pdf_bytes)
        except Exception:
            pass

    log_security_event(
        db,
        action="PDF_UPLOADED",
        actor=current_user,
        target_type="document",
        target_id=str(doc.id),
        severity="info",
        request=request,
        details={"sha256": checksum[:16], "status": initial_status, "bytes": len(pdf_bytes)},
    )
    return doc


@router.patch("/{doc_id}/moderate", response_model=DocumentOut)
async def moderate_document(
    doc_id: UUID,
    payload: DocumentModerateRequest,
    request: Request,
    current_user: User = Depends(require_roles("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    doc = db.query(StudyDocument).filter(StudyDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    doc.status = payload.status
    doc.moderated_by = current_user.id
    doc.moderated_at = datetime.now(timezone.utc)
    db.commit()

    if payload.status == "approved" and not doc.is_rag_indexed:
        file_path = safe_storage_path(settings.upload_path, doc.stored_filename)
        if file_path.exists():
            try:
                await index_document_for_rag(db, doc, file_path.read_bytes())
            except Exception:
                pass

    log_security_event(
        db,
        action=f"PDF_{payload.status.upper()}",
        actor=current_user,
        target_type="document",
        target_id=str(doc.id),
        severity="info",
        request=request,
    )
    return doc


@router.get("/{doc_id}/download")
def download_document(
    doc_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(StudyDocument).filter(StudyDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    if current_user.role == "student" and doc.status != "approved" and doc.uploaded_by != current_user.id:
        raise HTTPException(status_code=403, detail="This document is awaiting moderator approval.")

    file_path = safe_storage_path(settings.upload_path, doc.stored_filename)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Stored PDF file not found on server.")

    return FileResponse(
        path=str(file_path),
        media_type="application/pdf",
        filename=doc.original_filename,
        headers={"X-Content-Type-Options": "nosniff"},
    )


@router.delete("/{doc_id}")
def delete_document(
    doc_id: UUID,
    request: Request,
    current_user: User = Depends(require_roles("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    doc = db.query(StudyDocument).filter(StudyDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    title = doc.title
    file_path = safe_storage_path(settings.upload_path, doc.stored_filename)
    if file_path.exists():
        try:
            file_path.unlink()
        except OSError:
            pass

    db.delete(doc)
    db.commit()

    log_security_event(
        db,
        action="PDF_DELETED",
        actor=current_user,
        target_type="document",
        target_id=str(doc_id),
        severity="warning",
        request=request,
        details={"title": title},
    )
    return {"message": "Document deleted."}
