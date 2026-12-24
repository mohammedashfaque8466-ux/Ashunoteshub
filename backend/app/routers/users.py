from datetime import datetime, timezone
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.security import assert_can_manage_target, hash_password, require_roles
from app.db.models import RefreshToken, User
from app.db.session import get_db
from app.schemas.api_schemas import AdminCreateUserRequest, AdminResetPasswordRequest, UserOut, UserUpdateRequest
from app.services.audit import log_security_event

router = APIRouter(prefix="/api/users", tags=["User & RBAC Management"])


@router.get("", response_model=List[UserOut])
def list_users(
    current_user: User = Depends(require_roles("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    return db.query(User).order_by(User.created_at.desc()).all()


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: AdminCreateUserRequest,
    request: Request,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    """Only Super Admin can directly create users and assign elevated roles."""
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")

    initials = "".join(p[0].upper() for p in payload.full_name.split()[:2]) or "AS"
    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        status=payload.status,
        avatar_initials=initials,
        semester_label=payload.semester_label,
        is_protected=(payload.role == "super_admin"),
        approved_by=current_user.id if payload.status == "approved" else None,
        approved_at=datetime.now(timezone.utc) if payload.status == "approved" else None,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    log_security_event(
        db,
        action="USER_CREATED_BY_SUPER_ADMIN",
        actor=current_user,
        target_type="user",
        target_id=str(user.id),
        severity="warning" if payload.role != "student" else "info",
        request=request,
        details={"role": payload.role, "status": payload.status},
    )
    return user


@router.patch("/{user_id}", response_model=UserOut)
def update_user(
    user_id: UUID,
    payload: UserUpdateRequest,
    request: Request,
    current_user: User = Depends(require_roles("super_admin", "admin")),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    # Enforce strict RBAC protection: Admin/Moderator cannot touch Super Admin
    assert_can_manage_target(current_user, target)

    if payload.role is not None and current_user.role != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Super Admin can change user roles or permissions.",
        )

    if payload.role is not None:
        if target.id == current_user.id and payload.role != "super_admin":
            raise HTTPException(status_code=400, detail="Super Admin cannot demote themselves.")
        target.role = payload.role
        target.is_protected = payload.role == "super_admin"

    if payload.status is not None:
        if target.role == "super_admin" and payload.status != "approved":
            raise HTTPException(status_code=400, detail="Super Admin account cannot be suspended.")
        target.status = payload.status
        if payload.status == "approved":
            target.approved_by = current_user.id
            target.approved_at = datetime.now(timezone.utc)

    if payload.semester_label is not None:
        target.semester_label = payload.semester_label

    db.commit()
    db.refresh(target)

    log_security_event(
        db,
        action="USER_UPDATED",
        actor=current_user,
        target_type="user",
        target_id=str(target.id),
        severity="warning" if payload.role else "info",
        request=request,
        details=payload.model_dump(exclude_none=True),
    )
    return target


@router.delete("/{user_id}")
def delete_user(
    user_id: UUID,
    request: Request,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if target.id == current_user.id or target.is_protected:
        raise HTTPException(status_code=400, detail="Protected Super Admin account cannot be deleted.")

    email = target.email
    db.delete(target)
    db.commit()

    log_security_event(
        db,
        action="USER_DELETED",
        actor=current_user,
        target_type="user",
        target_id=str(user_id),
        severity="critical",
        request=request,
        details={"deleted_email": email},
    )
    return {"message": "User removed."}


@router.post("/{user_id}/reset-password")
def reset_user_password(
    user_id: UUID,
    payload: AdminResetPasswordRequest,
    request: Request,
    current_user: User = Depends(require_roles("super_admin")),
    db: Session = Depends(get_db),
):
    """Super Admin-only endpoint to reset a member's password and unlock their account."""
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")

    target.password_hash = hash_password(payload.new_password)
    target.failed_attempts = 0
    target.locked_until = None

    # Revoke active refresh tokens so old sessions are invalidated
    db.query(RefreshToken).filter(RefreshToken.user_id == target.id, RefreshToken.revoked.is_(False)).update(
        {"revoked": True}
    )
    db.commit()

    log_security_event(
        db,
        action="USER_PASSWORD_RESET_BY_SUPER_ADMIN",
        actor=current_user,
        target_type="user",
        target_id=str(target.id),
        severity="warning",
        request=request,
        details={"target_email": target.email},
    )
    return {"message": f"Password updated for {target.email}."}
