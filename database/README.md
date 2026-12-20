# Ashustudy Hub — PostgreSQL Database Layer

This folder contains the complete standalone PostgreSQL database design for **Ashustudy Hub**.

## Files
- [`schema.sql`](./schema.sql) — Full PostgreSQL 15+ schema with enums (`user_role`, `account_status`, `resource_status`, `difficulty_level`), `users`, `refresh_tokens`, `semesters`, `subjects`, `enrollments`, `study_topics`, `topic_progress`, `study_documents`, `document_chunks` (RAG vectors), `ai_chat_history`, `mock_exams`, `exam_questions`, `exam_attempts`, singleton `security_settings`, immutable `audit_logs`, and the `v_subject_overview` view.
- [`seed.sql`](./seed.sql) — Safe, idempotent seed data (default security settings, semesters, subjects, study topics, and a sample DSA mock exam). Contains **no plaintext passwords**.
- [`create_super_admin.py`](./create_super_admin.py) — Interactive CLI script to securely hash your Super Admin password with `bcrypt` (12 rounds) and create your protected `super_admin` account.

## Quick Setup (Local PostgreSQL, Neon, or Supabase)

```bash
# 1. Create the database (local example)
createdb ashustudy_hub

# 2. Apply schema
psql "$DATABASE_URL" -f database/schema.sql

# 3. Load starter study data & security defaults
psql "$DATABASE_URL" -f database/seed.sql

# 4. Provision your protected Super Admin account
python database/create_super_admin.py
```

## Backups & Restore (Super Admin)
```bash
# Create compressed timestamped backup
pg_dump "$DATABASE_URL" -Fc -f backup_ashustudy_$(date +%Y%m%d).dump

# Restore backup
pg_restore --clean --if-exists -d "$DATABASE_URL" backup_ashustudy_YYYYMMDD.dump
```

## Optional: Enable `pgvector` for Large RAG Libraries
`document_chunks.embedding` uses `JSONB` by default so it works on every PostgreSQL instance with zero extra setup. If your database supports `pgvector`, uncomment `CREATE EXTENSION IF NOT EXISTS "vector";` in `schema.sql` and add a `vector(768)` column with an HNSW index for faster semantic search at scale.
