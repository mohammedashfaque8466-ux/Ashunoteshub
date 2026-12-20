-- ============================================================================
-- Ashustudy Hub - PostgreSQL Database Schema (PostgreSQL 15+)
-- Access Model: Admin-Controlled RBAC (Super Admin, Admin/Moderator, Student)
-- AI Layer: RAG Document Chunks + Embeddings (Ollama-compatible)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
-- Optional: enable pgvector when running on pgvector-enabled PostgreSQL (Neon, Supabase, local pgvector)
-- CREATE EXTENSION IF NOT EXISTS "vector";

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('super_admin', 'admin', 'student');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE account_status AS ENUM ('pending', 'approved', 'suspended', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE resource_status AS ENUM ('pending_review', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE difficulty_level AS ENUM ('easy', 'medium', 'hard');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- Helper trigger function for updated_at timestamps
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 1. Users & Authentication
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name         VARCHAR(120) NOT NULL,
    email             VARCHAR(255) NOT NULL UNIQUE,
    password_hash     TEXT NOT NULL,
    role              user_role NOT NULL DEFAULT 'student',
    status            account_status NOT NULL DEFAULT 'pending',
    avatar_initials   VARCHAR(4) NOT NULL DEFAULT 'AS',
    semester_label    VARCHAR(40),
    is_protected      BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE for Super Admin; blocks Admin modification
    failed_attempts   INT NOT NULL DEFAULT 0,
    locked_until      TIMESTAMPTZ,
    last_login_at     TIMESTAMPTZ,
    approved_by       UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at       TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_super_admin_protected CHECK (role <> 'super_admin' OR is_protected = TRUE)
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Refresh token store (hashed tokens only - never store raw JWTs)
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash   CHAR(64) NOT NULL UNIQUE, -- SHA-256 hex digest
    ip_address   VARCHAR(64),
    user_agent   VARCHAR(255),
    expires_at   TIMESTAMPTZ NOT NULL,
    revoked      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);

-- ----------------------------------------------------------------------------
-- 2. Academic Structure: Semesters -> Subjects -> Study Topics
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS semesters (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name         VARCHAR(80) NOT NULL UNIQUE,
    code         VARCHAR(24) NOT NULL UNIQUE,
    sort_order   INT NOT NULL DEFAULT 1,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    created_by   UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_semesters_updated_at ON semesters;
CREATE TRIGGER trg_semesters_updated_at
    BEFORE UPDATE ON semesters
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS subjects (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    semester_id  UUID NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
    code         VARCHAR(24) NOT NULL UNIQUE,
    title        VARCHAR(140) NOT NULL,
    description  TEXT,
    accent_color VARCHAR(20) NOT NULL DEFAULT '#6366f1',
    credits      INT NOT NULL DEFAULT 3 CHECK (credits BETWEEN 1 AND 12),
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subjects_semester ON subjects(semester_id);

DROP TRIGGER IF EXISTS trg_subjects_updated_at ON subjects;
CREATE TRIGGER trg_subjects_updated_at
    BEFORE UPDATE ON subjects
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Student <-> Subject assignment table (Students only access assigned courses)
CREATE TABLE IF NOT EXISTS enrollments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id  UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, subject_id)
);

CREATE TABLE IF NOT EXISTS study_topics (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subject_id       UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    title            VARCHAR(180) NOT NULL,
    summary          TEXT,
    markdown_notes   TEXT,
    order_index      INT NOT NULL DEFAULT 1,
    estimated_mins   INT NOT NULL DEFAULT 30,
    is_completed     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_topics_subject ON study_topics(subject_id, order_index);

DROP TRIGGER IF EXISTS trg_topics_updated_at ON study_topics;
CREATE TRIGGER trg_topics_updated_at
    BEFORE UPDATE ON study_topics
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Per-student topic progress tracking
CREATE TABLE IF NOT EXISTS topic_progress (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id     UUID NOT NULL REFERENCES study_topics(id) ON DELETE CASCADE,
    completed    BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    UNIQUE (user_id, topic_id)
);

-- ----------------------------------------------------------------------------
-- 3. Secure Study Documents (PDF Library) & RAG Chunks
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS study_documents (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subject_id        UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    uploaded_by       UUID REFERENCES users(id) ON DELETE SET NULL,
    title             VARCHAR(200) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    stored_filename   VARCHAR(255) NOT NULL UNIQUE, -- UUID-based filename on disk
    mime_type         VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
    file_size_bytes   BIGINT NOT NULL CHECK (file_size_bytes > 0),
    sha256_checksum   CHAR(64) NOT NULL,
    status            resource_status NOT NULL DEFAULT 'pending_review',
    moderated_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    moderated_at      TIMESTAMPTZ,
    page_count        INT,
    is_rag_indexed    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_docs_subject_status ON study_documents(subject_id, status);

-- Stores chunked text + JSONB embedding vector (portable across all PostgreSQL hosts).
-- If pgvector is enabled, you can add: embedding_vec vector(768) and an HNSW index.
CREATE TABLE IF NOT EXISTS document_chunks (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id  UUID NOT NULL REFERENCES study_documents(id) ON DELETE CASCADE,
    subject_id   UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    chunk_index  INT NOT NULL,
    content      TEXT NOT NULL,
    embedding    JSONB, -- Array of floats from Ollama embedding model (e.g. nomic-embed-text)
    token_count  INT NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_chunks_subject ON document_chunks(subject_id);

-- ----------------------------------------------------------------------------
-- 4. AI RAG Conversation Logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_chat_history (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id   UUID REFERENCES subjects(id) ON DELETE SET NULL,
    question     TEXT NOT NULL,
    answer       TEXT NOT NULL,
    model_name   VARCHAR(100),
    citations    JSONB DEFAULT '[]'::jsonb,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_history_user ON ai_chat_history(user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. Mock Exams & Student Attempts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mock_exams (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subject_id       UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    title            VARCHAR(180) NOT NULL,
    description      TEXT,
    duration_minutes INT NOT NULL DEFAULT 20 CHECK (duration_minutes BETWEEN 5 AND 240),
    pass_percentage  INT NOT NULL DEFAULT 60 CHECK (pass_percentage BETWEEN 1 AND 100),
    is_published     BOOLEAN NOT NULL DEFAULT TRUE,
    created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS exam_questions (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id       UUID NOT NULL REFERENCES mock_exams(id) ON DELETE CASCADE,
    prompt        TEXT NOT NULL,
    options       JSONB NOT NULL, -- ["Option A", "Option B", "Option C", "Option D"]
    correct_index INT NOT NULL CHECK (correct_index BETWEEN 0 AND 10),
    explanation   TEXT,
    difficulty    difficulty_level NOT NULL DEFAULT 'medium',
    order_index   INT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS exam_attempts (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id          UUID NOT NULL REFERENCES mock_exams(id) ON DELETE CASCADE,
    user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    answers          JSONB NOT NULL, -- {"question_id": selected_index}
    score            INT NOT NULL,
    total_questions  INT NOT NULL,
    percentage       NUMERIC(5,2) NOT NULL,
    passed           BOOLEAN NOT NULL,
    duration_seconds INT,
    submitted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attempts_user ON exam_attempts(user_id, submitted_at DESC);

-- ----------------------------------------------------------------------------
-- 6. Super Admin Security Settings & Immutable Audit Logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS security_settings (
    id                    INT PRIMARY KEY DEFAULT 1 CHECK (id = 1), -- Singleton row
    allow_registration    BOOLEAN NOT NULL DEFAULT TRUE,
    require_admin_approval BOOLEAN NOT NULL DEFAULT TRUE,
    allow_student_uploads BOOLEAN NOT NULL DEFAULT TRUE,
    ai_tutor_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
    maintenance_mode      BOOLEAN NOT NULL DEFAULT FALSE,
    max_login_attempts    INT NOT NULL DEFAULT 5 CHECK (max_login_attempts BETWEEN 3 AND 20),
    lockout_minutes       INT NOT NULL DEFAULT 15 CHECK (lockout_minutes BETWEEN 1 AND 180),
    session_timeout_mins  INT NOT NULL DEFAULT 30 CHECK (session_timeout_mins BETWEEN 10 AND 1440),
    max_upload_size_mb    INT NOT NULL DEFAULT 15 CHECK (max_upload_size_mb BETWEEN 1 AND 100),
    updated_by            UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id    UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_email VARCHAR(255),
    actor_role  VARCHAR(30),
    action      VARCHAR(100) NOT NULL,
    target_type VARCHAR(60),
    target_id   VARCHAR(120),
    severity    VARCHAR(16) NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
    ip_address  VARCHAR(64),
    details     JSONB DEFAULT '{}'::jsonb,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_severity ON audit_logs(severity);

-- Guard rail: prevent Admin/Moderator roles from deleting audit logs
REVOKE DELETE, UPDATE ON audit_logs FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- 7. Useful Analytics View
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_subject_overview AS
SELECT
    s.id,
    s.code,
    s.title,
    sem.name AS semester_name,
    s.credits,
    s.accent_color,
    COUNT(DISTINCT t.id) AS topic_count,
    COUNT(DISTINCT d.id) FILTER (WHERE d.status = 'approved') AS approved_doc_count,
    COUNT(DISTINCT e.id) AS mock_exam_count
FROM subjects s
JOIN semesters sem ON sem.id = s.semester_id
LEFT JOIN study_topics t ON t.subject_id = s.id
LEFT JOIN study_documents d ON d.subject_id = s.id
LEFT JOIN mock_exams e ON e.subject_id = s.id
GROUP BY s.id, s.code, s.title, sem.name, s.credits, s.accent_color;
