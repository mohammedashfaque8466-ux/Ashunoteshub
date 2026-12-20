from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    create_refresh_token,
    get_current_user,
    hash_password,
    hash_token,
    verify_password,
)
from app.db.models import RefreshToken, SecuritySettings, User
from app.db.session import get_db
from app.schemas.api_schemas import LoginRequest, RefreshRequest, RegisterRequest, TokenResponse, UserOut
from app.services.audit import extract_client_ip, log_security_event

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _get_security_settings(db: Session) -> SecuritySettings:
    sec = db.query(SecuritySettings).filter(SecuritySettings.id == 1).first()
    if not sec:
        sec = SecuritySettings(id=1)
        db.add(sec)
        db.commit()
        db.refresh(sec)
    return sec


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    sec = _get_security_settings(db)
    if not sec.allow_registration:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="New registrations are currently disabled by the Super Admin.",
        )

    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")

    initials = "".join(p[0].upper() for p in payload.full_name.split()[:2]) or "ST"
    account_status = "pending" if sec.require_admin_approval else "approved"

    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        role="student",  # Self-registration can ONLY ever create Student accounts
        status=account_status,
        avatar_initials=initials,
        semester_label=payload.semester_label,
        is_protected=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    log_security_event(
        db,
        action="USER_REGISTERED",
        actor=user,
        target_type="user",
        target_id=str(user.id),
        severity="info",
        request=request,
        details={"status": account_status},
    )

    msg = (
        "Account request submitted! Waiting for Super Admin / Admin approval."
        if account_status == "pending"
        else "Account created successfully. You can now sign in."
    )
    return {"message": msg, "status": account_status, "user_id": str(user.id)}


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    sec = _get_security_settings(db)
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()

    if not user:
        log_security_event(
            db,
            action="LOGIN_FAILED_UNKNOWN_EMAIL",
            actor_email=email,
            severity="warning",
            request=request,
        )
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    now = datetime.now(timezone.utc)
    if user.locked_until and user.locked_until > now:
        mins = max(1, int((user.locked_until - now).total_seconds() // 60))
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail=f"Account temporarily locked due to repeated failed attempts. Try again in {mins} min.",
        )

    if not verify_password(payload.password, user.password_hash):
        user.failed_attempts += 1
        if user.failed_attempts >= sec.max_login_attempts:
            user.locked_until = now + timedelta(minutes=sec.lockout_minutes)
            log_security_event(
                db,
                action="ACCOUNT_LOCKED_BRUTE_FORCE",
                actor=user,
                target_type="user",
                target_id=str(user.id),
                severity="critical",
                request=request,
                details={"failed_attempts": user.failed_attempts},
            )
        else:
            log_security_event(
                db,
                action="LOGIN_FAILED_BAD_PASSWORD",
                actor=user,
                severity="warning",
                request=request,
                details={"failed_attempts": user.failed_attempts},
            )
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    if sec.maintenance_mode and user.role != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Ashustudy Hub is currently in maintenance mode. Only Super Admin can sign in.",
        )

    if user.status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Your account status is '{user.status}'. Admin approval is required before signing in.",
        )

    user.failed_attempts = 0
    user.locked_until = None
    user.last_login_at = now

    access_token = create_access_token(user.id, user.role, expires_minutes=sec.session_timeout_mins)
    raw_refresh, refresh_hash, refresh_exp = create_refresh_token()

    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=refresh_hash,
            ip_address=extract_client_ip(request),
            user_agent=(request.headers.get("user-agent") or "")[:255],
            expires_at=refresh_exp,
        )
    )
    db.commit()

    log_security_event(
        db,
        action="LOGIN_SUCCESS",
        actor=user,
        severity="info",
        request=request,
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        expires_in_minutes=sec.session_timeout_mins,
        user=UserOut.model_validate(user),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_session(payload: RefreshRequest, request: Request, db: Session = Depends(get_db)):
    sec = _get_security_settings(db)
    token_hash = hash_token(payload.refresh_token)
    stored = db.query(RefreshToken).filter(RefreshToken.token_hash == token_hash).first()

    if not stored or stored.revoked or stored.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token invalid or expired.")

    user = db.query(User).filter(User.id == stored.user_id).first()
    if not user or user.status != "approved":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account no longer authorized.")

    # Rotate refresh token
    stored.revoked = True
    new_access = create_access_token(user.id, user.role, expires_minutes=sec.session_timeout_mins)
    new_raw, new_hash, new_exp = create_refresh_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=new_hash,
            ip_address=extract_client_ip(request),
            user_agent=(request.headers.get("user-agent") or "")[:255],
            expires_at=new_exp,
        )
    )
    db.commit()

    return TokenResponse(
        access_token=new_access,
        refresh_token=new_raw,
        expires_in_minutes=sec.session_timeout_mins,
        user=UserOut.model_validate(user),
    )


@router.post("/logout")
def logout(payload: RefreshRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    token_hash = hash_token(payload.refresh_token)
    stored = db.query(RefreshToken).filter(RefreshToken.token_hash == token_hash, RefreshToken.user_id == current_user.id).first()
    if stored:
        stored.revoked = True
        db.commit()
    return {"message": "Signed out securely."}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)
