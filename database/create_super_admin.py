"""
Securely initialize or reset the Super Admin account in PostgreSQL.

Usage:
    cd backend
    python ../database/create_super_admin.py
"""
import getpass
import os
import sys
from pathlib import Path

# Allow importing backend modules
BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from dotenv import load_dotenv

load_dotenv(BACKEND_DIR / ".env")

import bcrypt
from sqlalchemy import create_engine, text


def main() -> None:
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        print("ERROR: DATABASE_URL is not set in backend/.env")
        sys.exit(1)

    print("=== Ashustudy Hub | Create Super Admin Account ===")
    full_name = input("Full Name [Ashu - Super Admin]: ").strip() or "Ashu - Super Admin"
    email = input("Super Admin Email: ").strip().lower()
    if "@" not in email:
        print("ERROR: Please enter a valid email address.")
        sys.exit(1)

    password = getpass.getpass("Strong Password (min 12 chars): ")
    confirm = getpass.getpass("Confirm Password: ")
    if password != confirm:
        print("ERROR: Passwords do not match.")
        sys.exit(1)
    if len(password) < 12:
        print("ERROR: Use at least 12 characters for the Super Admin password.")
        sys.exit(1)

    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")
    initials = "".join(part[0].upper() for part in full_name.split()[:2]) or "SA"

    engine = create_engine(database_url, pool_pre_ping=True)
    with engine.begin() as conn:
        conn.execute(
            text(
                """
                INSERT INTO users (full_name, email, password_hash, role, status, avatar_initials, is_protected, approved_at)
                VALUES (:name, :email, :pw_hash, 'super_admin', 'approved', :initials, TRUE, NOW())
                ON CONFLICT (email) DO UPDATE SET
                    full_name = EXCLUDED.full_name,
                    password_hash = EXCLUDED.password_hash,
                    role = 'super_admin',
                    status = 'approved',
                    is_protected = TRUE,
                    failed_attempts = 0,
                    locked_until = NULL
                """
            ),
            {"name": full_name, "email": email, "pw_hash": password_hash, "initials": initials},
        )
        conn.execute(
            text(
                """
                INSERT INTO audit_logs (actor_email, actor_role, action, target_type, severity, details)
                VALUES (:email, 'super_admin', 'SUPER_ADMIN_PROVISIONED', 'user', 'critical', '{"source":"cli"}'::jsonb)
                """
            ),
            {"email": email},
        )

    print(f"SUCCESS: Protected Super Admin account ready for {email}")


if __name__ == "__main__":
    main()
