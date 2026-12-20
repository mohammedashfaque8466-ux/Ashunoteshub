# Ashustudy Hub

An obsidian cosmic dark-theme **Study Command Center** with strict **Admin-Controlled RBAC**, **PostgreSQL** storage, **FastAPI** hardened API, and **Ollama + RAG** AI Study Tutor — ready to upload to **Vercel**.

---

## Project Structure

| Folder | Stack | Purpose |
| :--- | :--- | :--- |
| [`frontend/`](./frontend) | React + TypeScript + Vite + Tailwind CSS v4 | Extraordinary premium dark UI, RBAC dashboards, PDF validator, AI Tutor, timed mock exams, Security Center |
| [`backend/`](./backend) | Python + FastAPI + SQLAlchemy + Ollama + RAG | Hardened REST API, bcrypt (12 rounds), JWT rotation, rate limiting, PDF magic-byte validation, audit logs |
| [`database/`](./database) | PostgreSQL 15+ | Complete schema (`schema.sql`), starter seed (`seed.sql`), and secure Super Admin provisioning script |
| [`vercel.json`](./vercel.json) | Vercel | SPA rewrites + strict HTTP security headers (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy) |
| [`render.yaml`](./render.yaml) | Docker / Render | Optional 1-click hosting blueprint for the FastAPI backend |

---

## Role-Based Access Control (Admin-Controlled)

1. **Super Admin – You** (`Full control`): Create users, approve accounts, assign roles/permissions, manage subjects, semesters, backups, and security policies. Protected by database constraints (`is_protected = TRUE`) and server-side guards.
2. **Admin / Moderator**: Manage approved users, organize shared study resources, and moderate uploaded PDFs. **Zero control over Super Admin.**
3. **Student**: Access assigned courses, upload permitted PDFs (placed into moderation queue), study topics, ask Ollama + RAG questions, and take timed mock exams.

---

## Built-In Security Measures

- **Authentication**: `bcrypt` password hashing (12 rounds), short-lived JWT access tokens + SHA-256 hashed rotating refresh tokens.
- **Brute-Force Protection**: Configurable failed-login lockout + sliding-window API rate limiting middleware.
- **Privilege Escalation Guard**: `assert_can_manage_target()` guarantees Admin/Moderator can never edit, suspend, or delete a Super Admin.
- **Account Approval Gate**: Self-registration always creates a `student` account in `pending` status when approval mode is enabled.
- **Hardened PDF Uploads**: Extension check + size cap + `%PDF-` magic-byte verification (client AND server) + SHA-256 checksum + random UUID filename isolation + path-traversal prevention.
- **HTTP Security Headers**: Configured in both `vercel.json` and FastAPI middleware (`CSP`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`).
- **Audit Logging**: Immutable security event log (`audit_logs`) with `REVOKE DELETE, UPDATE FROM PUBLIC`.

---

## 1. Upload & Deploy to Vercel (Instant Live Site)

1. Push this entire folder to a **GitHub** repository.
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your repo.
3. Leave Root Directory as `.` (our root `vercel.json` automatically builds `frontend/` and outputs `frontend/dist`) — **or** set Root Directory to `frontend`.
4. Click **Deploy**!
   - Right away, your site runs cleanly in **Interactive Preview Mode** so you can explore Super Admin, Admin/Moderator, and Student dashboards immediately.
   - Once your FastAPI backend is live, add `VITE_API_URL=https://your-api.onrender.com` in **Vercel → Settings → Environment Variables** and redeploy to switch automatically into **Live FastAPI Mode**.

---

## 2. Run Locally (Full Stack)

### Database (PostgreSQL)
```bash
createdb ashustudy_hub
psql "$DATABASE_URL" -f database/schema.sql
psql "$DATABASE_URL" -f database/seed.sql
```

### Backend (FastAPI + Ollama + RAG)
```bash
cd backend
cp .env.example .env
# Edit backend/.env with your DATABASE_URL and a strong JWT_SECRET_KEY
pip install -r requirements.txt
python ../database/create_super_admin.py
uvicorn main:app --reload --port 8000
```

### Ollama (Local AI Models)
```bash
ollama pull llama3.2:3b
ollama pull nomic-embed-text
ollama serve
```

### Frontend (React + TypeScript)
```bash
cd frontend
npm install
npm run dev
# Open http://localhost:5173
```
