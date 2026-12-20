from typing import Any, Optional

from fastapi import Request
from sqlalchemy.orm import Session

from app.db.models import AuditLog, User


def extract_client_ip(request: Optional[Request]) -> Optional[str]:
    if not request:
        return None
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return request.client.host if request.client else None


def log_security_event(
    db: Session,
    *,
    action: str,
    actor: Optional[User] = None,
    actor_email: Optional[str] = None,
    actor_role: Optional[str] = None,
    target_type: Optional[str] = None,
    target_id: Optional[str] = None,
    severity: str = "info",
    request: Optional[Request] = None,
    details: Optional[dict[str, Any]] = None,
) -> None:
    entry = AuditLog(
        actor_id=actor.id if actor else None,
        actor_email=actor.email if actor else actor_email,
        actor_role=actor.role if actor else actor_role,
        action=action,
        target_type=target_type,
        target_id=str(target_id) if target_id else None,
        severity=severity if severity in ("info", "warning", "critical") else "info",
        ip_address=extract_client_ip(request),
        details=details or {},
    )
    db.add(entry)
    db.commit()
