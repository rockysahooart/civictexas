#!/usr/bin/env python3
"""Enable login for the restricted roles and store their connection strings.

Reads SUPABASE_SESSION_URL and SUPABASE_TRANSACTION_URL (admin connection
strings) from .env.production.local, generates new random passwords for
civictexas_ingest and civictexas_web, and writes:

    INGEST_DATABASE_URL  session pooler, for the sync job (GitHub secret)
    WEB_DATABASE_URL     transaction pooler, for the web app (Vercel env)

back into .env.production.local. Passwords are never printed. Re-running
rotates both passwords (update the GitHub secret and Vercel afterwards).

    ingestion/.venv/bin/python scripts/create_prod_credentials.py            # both roles
    ingestion/.venv/bin/python scripts/create_prod_credentials.py civictexas_web
"""
import os
import secrets
import stat
import sys
import urllib.parse
from pathlib import Path

import psycopg
from psycopg import sql

ENV_FILE = Path(__file__).resolve().parent.parent / ".env.production.local"
ROLES = {
    "civictexas_ingest": ("SUPABASE_SESSION_URL", "INGEST_DATABASE_URL", 5),
    "civictexas_web": ("SUPABASE_TRANSACTION_URL", "WEB_DATABASE_URL", 20),
}


def read_env() -> dict:
    values = {}
    for line in ENV_FILE.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def with_user(url: str, role: str, password: str) -> str:
    parts = urllib.parse.urlsplit(url)
    project_ref = (parts.username or "").split(".", 1)[1]  # pooler usernames are role.project_ref
    netloc = f"{role}.{project_ref}:{urllib.parse.quote(password, safe='')}@{parts.hostname}:{parts.port}"
    return urllib.parse.urlunsplit((parts.scheme, netloc, parts.path, parts.query, parts.fragment))


def main() -> int:
    env = read_env()
    missing = [k for k in ("SUPABASE_SESSION_URL", "SUPABASE_TRANSACTION_URL") if not env.get(k)]
    if missing:
        print(f"Missing in {ENV_FILE.name}: {', '.join(missing)}", file=sys.stderr)
        return 2

    selected = sys.argv[1:] or list(ROLES)
    unknown = [r for r in selected if r not in ROLES]
    if unknown:
        print(f"Unknown role(s): {', '.join(unknown)}. Choose from {', '.join(ROLES)}.", file=sys.stderr)
        return 2

    new_lines = {}
    with psycopg.connect(env["SUPABASE_SESSION_URL"], autocommit=True) as conn:
        for role in selected:
            source_key, target_key, limit = ROLES[role]
            if not conn.execute("select 1 from pg_roles where rolname = %s", (role,)).fetchone():
                print(f"Role {role} does not exist. Apply supabase/migrations first.", file=sys.stderr)
                return 1
            password = secrets.token_urlsafe(32)
            conn.execute(sql.SQL("alter role {} with login password {} connection limit {}").format(
                sql.Identifier(role), sql.Literal(password), sql.Literal(limit)))
            new_lines[target_key] = with_user(env[source_key], role, password)
            print(f"{role}: login enabled, new password stored as {target_key}")

    kept = [line for line in ENV_FILE.read_text().splitlines()
            if line.split("=", 1)[0].strip() not in new_lines]
    ENV_FILE.write_text("\n".join(kept + [f"{k}={v}" for k, v in new_lines.items()]) + "\n")
    os.chmod(ENV_FILE, stat.S_IRUSR | stat.S_IWUSR)
    return 0


if __name__ == "__main__":
    sys.exit(main())
