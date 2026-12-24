from datetime import datetime
from typing import Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

UserRole = Literal["super_admin", "admin", "student"]
AccountStatus = Literal["pending", "approved", "suspended", "rejected"]
ResourceStatus = Literal["pending_review", "approved", "rejected"]


# --- Auth ---
class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    semester_label: Optional[str] = Field(default="Semester 1", max_length=40)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=20)


class UserOut(BaseModel):
    id: UUID
    full_name: str
    email: EmailStr
    role: UserRole
    status: AccountStatus
    avatar_initials: str
    semester_label: Optional[str] = None
    is_protected: bool
    last_login_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserOut


# --- User Management ---
class AdminCreateUserRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: UserRole = "student"
    status: AccountStatus = "approved"
    semester_label: Optional[str] = Field(default=None, max_length=40)


class UserUpdateRequest(BaseModel):
    status: Optional[AccountStatus] = None
    role: Optional[UserRole] = None
    semester_label: Optional[str] = Field(default=None, max_length=40)


class AdminResetPasswordRequest(BaseModel):
    new_password: str = Field(min_length=8, max_length=128)


# --- Academics ---
class SemesterCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    code: str = Field(min_length=2, max_length=24)
    sort_order: int = Field(default=1, ge=1, le=20)


class SemesterUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    code: Optional[str] = Field(default=None, min_length=2, max_length=24)
    sort_order: Optional[int] = Field(default=None, ge=1, le=20)


class SemesterOut(BaseModel):
    id: UUID
    name: str
    code: str
    sort_order: int
    is_active: bool

    model_config = {"from_attributes": True}


class SubjectCreate(BaseModel):
    semester_id: UUID
    code: str = Field(min_length=2, max_length=24)
    title: str = Field(min_length=2, max_length=140)
    description: Optional[str] = None
    accent_color: str = Field(default="#7c3aed", pattern=r"^#[0-9a-fA-F]{6}$")
    credits: int = Field(default=4, ge=1, le=12)


class SubjectUpdate(BaseModel):
    semester_id: Optional[UUID] = None
    code: Optional[str] = Field(default=None, min_length=2, max_length=24)
    title: Optional[str] = Field(default=None, min_length=2, max_length=140)
    description: Optional[str] = None
    accent_color: Optional[str] = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    credits: Optional[int] = Field(default=None, ge=1, le=12)


class SubjectOut(BaseModel):
    id: UUID
    semester_id: UUID
    code: str
    title: str
    description: Optional[str] = None
    accent_color: str
    credits: int
    is_published: bool

    model_config = {"from_attributes": True}


class TopicCreate(BaseModel):
    subject_id: UUID
    title: str = Field(min_length=2, max_length=180)
    summary: Optional[str] = None
    markdown_notes: Optional[str] = None
    order_index: int = Field(default=1, ge=1)
    estimated_mins: int = Field(default=30, ge=5, le=300)


class TopicUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=180)
    summary: Optional[str] = None
    markdown_notes: Optional[str] = None
    estimated_mins: Optional[int] = Field(default=None, ge=5, le=300)


class TopicOut(BaseModel):
    id: UUID
    subject_id: UUID
    title: str
    summary: Optional[str] = None
    markdown_notes: Optional[str] = None
    order_index: int
    estimated_mins: int
    completed: bool = False


# --- Documents ---
class DocumentOut(BaseModel):
    id: UUID
    subject_id: UUID
    title: str
    original_filename: str
    file_size_bytes: int
    sha256_checksum: str
    status: ResourceStatus
    page_count: Optional[int] = None
    is_rag_indexed: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class DocumentModerateRequest(BaseModel):
    status: Literal["approved", "rejected"]


# --- AI Tutor ---
class AiAskRequest(BaseModel):
    question: str = Field(min_length=3, max_length=2000)
    subject_id: Optional[UUID] = None


class CitationOut(BaseModel):
    document_id: str
    title: str
    excerpt: str
    score: float


class AiAskResponse(BaseModel):
    answer: str
    model_name: str
    ollama_connected: bool
    citations: List[CitationOut]


# --- Mock Exams ---
class ExamSubmitRequest(BaseModel):
    answers: Dict[str, int]
    duration_seconds: Optional[int] = Field(default=None, ge=0, le=18000)


class QuestionFeedback(BaseModel):
    question_id: str
    correct_index: int
    selected_index: Optional[int] = None
    is_correct: bool
    explanation: Optional[str] = None


class ExamResultOut(BaseModel):
    attempt_id: UUID
    exam_id: UUID
    score: int
    total_questions: int
    percentage: float
    passed: bool
    feedback: List[QuestionFeedback]


# --- Security Settings (Super Admin Only) ---
class SecuritySettingsOut(BaseModel):
    allow_registration: bool
    require_admin_approval: bool
    allow_student_uploads: bool
    ai_tutor_enabled: bool
    maintenance_mode: bool
    max_login_attempts: int
    lockout_minutes: int
    session_timeout_mins: int
    max_upload_size_mb: int
    updated_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class SecuritySettingsUpdate(BaseModel):
    allow_registration: Optional[bool] = None
    require_admin_approval: Optional[bool] = None
    allow_student_uploads: Optional[bool] = None
    ai_tutor_enabled: Optional[bool] = None
    maintenance_mode: Optional[bool] = None
    max_login_attempts: Optional[int] = Field(default=None, ge=3, le=20)
    lockout_minutes: Optional[int] = Field(default=None, ge=1, le=180)
    session_timeout_mins: Optional[int] = Field(default=None, ge=10, le=1440)
    max_upload_size_mb: Optional[int] = Field(default=None, ge=1, le=100)


class AuditLogOut(BaseModel):
    id: UUID
    actor_email: Optional[str] = None
    actor_role: Optional[str] = None
    action: str
    target_type: Optional[str] = None
    target_id: Optional[str] = None
    severity: str
    ip_address: Optional[str] = None
    details: dict
    created_at: datetime

    model_config = {"from_attributes": True}
