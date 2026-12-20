export type UserRole = "super_admin" | "admin" | "student";
export type AccountStatus = "pending" | "approved" | "suspended" | "rejected";
export type ResourceStatus = "pending_review" | "approved" | "rejected";

export type PageId =
  | "dashboard"
  | "courses"
  | "library"
  | "ai-tutor"
  | "exams"
  | "users"
  | "security";

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  avatar_initials: string;
  semester_label?: string | null;
  is_protected: boolean;
  last_login_at?: string | null;
  created_at: string;
}

export interface Semester {
  id: string;
  name: string;
  code: string;
  sort_order: number;
  is_active: boolean;
}

export interface Subject {
  id: string;
  semester_id: string;
  code: string;
  title: string;
  description?: string | null;
  accent_color: string;
  credits: number;
  is_published: boolean;
}

export interface StudyTopic {
  id: string;
  subject_id: string;
  title: string;
  summary?: string | null;
  markdown_notes?: string | null;
  order_index: number;
  estimated_mins: number;
  completed: boolean;
}

export interface StudyDocument {
  id: string;
  subject_id: string;
  title: string;
  original_filename: string;
  file_size_bytes: number;
  sha256_checksum: string;
  status: ResourceStatus;
  page_count?: number | null;
  is_rag_indexed: boolean;
  uploaded_by_name?: string;
  created_at: string;
}

export interface Citation {
  document_id: string;
  title: string;
  excerpt: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  model_name?: string;
  citations?: Citation[];
  timestamp: string;
}

export interface ExamQuestion {
  id: string;
  prompt: string;
  options: string[];
  difficulty: "easy" | "medium" | "hard";
  // Stored only in preview seed for local grading; never sent by FastAPI before submit
  _correct_index?: number;
  _explanation?: string;
}

export interface MockExam {
  id: string;
  subject_id: string;
  title: string;
  description?: string | null;
  duration_minutes: number;
  pass_percentage: number;
  question_count: number;
  questions: ExamQuestion[];
}

export interface QuestionFeedback {
  question_id: string;
  correct_index: number;
  selected_index?: number | null;
  is_correct: boolean;
  explanation?: string | null;
}

export interface ExamResult {
  attempt_id: string;
  exam_id: string;
  score: number;
  total_questions: number;
  percentage: number;
  passed: boolean;
  feedback: QuestionFeedback[];
}

export interface SecuritySettings {
  allow_registration: boolean;
  require_admin_approval: boolean;
  allow_student_uploads: boolean;
  ai_tutor_enabled: boolean;
  maintenance_mode: boolean;
  max_login_attempts: number;
  lockout_minutes: number;
  session_timeout_mins: number;
  max_upload_size_mb: number;
  updated_at?: string | null;
}

export interface AuditLog {
  id: string;
  actor_email?: string | null;
  actor_role?: string | null;
  action: string;
  target_type?: string | null;
  target_id?: string | null;
  severity: "info" | "warning" | "critical";
  ip_address?: string | null;
  details: Record<string, unknown>;
  created_at: string;
}
