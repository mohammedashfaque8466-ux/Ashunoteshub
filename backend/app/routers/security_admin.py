from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.models import AuditLog, SecuritySettings, Semester, StudyDocument, Subject, User
from app.db.session import get_db
from app.schemas.api_schemas import AuditLogOut, SecuritySettingsOut, SecuritySettingsUpdate
from app.services.audit import log_security_event

router = APIRouter(prefix="/api/security", tags=["Super Admin Security Center"])


@router.get("/settings", response_model=SecuritySettingsOut)
def get_security_settings(
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    sec = db.query(SecuritySettings).filter(SecuritySettings.id == 1).first()
    if not sec:
        sec = SecuritySettings(id=1)
        db.add(sec)
        db.commit()
        db.refresh(sec)
    return sec


@router.patch("/settings", response_model=SecuritySettingsOut)
def update_security_settings(
    payload: SecuritySettingsUpdate,
    request: Request,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    sec = db.query(SecuritySettings).filter(SecuritySettings.id == 1).first()
    if not sec:
        sec = SecuritySettings(id=1)
        db.add(sec)

    changes = payload.model_dump(exclude_none=True)
    for field, value in changes.items():
        setattr(sec, field, value)
    sec.updated_by = current_user.id
    sec.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(sec)

    log_security_event(
        db,
        action="SECURITY_SETTINGS_UPDATED",
        actor=current_user,
        target_type="security_settings",
        target_id="1",
        severity="critical",
        request=request,
        details=changes,
    )
    return sec


@router.get("/audit-logs", response_model=List[AuditLogOut])
def get_audit_logs(
    limit: int = 80,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    safe_limit = max(1, min(limit, 300))
    return db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(safe_limit).all()


@router.get("/backup-summary")
def export_backup_metadata(
    request: Request,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    """Exports a safe JSON snapshot summary (no password hashes or tokens)."""
    summary = {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "exported_by": current_user.email,
        "counts": {
            "users": db.query(User).count(),
            "semesters": db.query(Semester).count(),
            "subjects": db.query(Subject).count(),
            "documents": db.query(StudyDocument).count(),
            "audit_logs": db.query(AuditLog).count(),
        },
        "note": "For full database snapshots, run: pg_dump $DATABASE_URL -Fc -f ashustudy_backup.dump",
    }
    log_security_event(
        db,
        action="BACKUP_SNAPSHOT_REQUESTED",
        actor=current_user,
        severity="warning",
        request=request,
    )
    return summary
