#!/usr/bin/env python3
"""Print KC_DB_* lines from KEYCLOAK_DATABASE_URL (postgres://user:pass@host:port/db)."""

from __future__ import annotations

import os
import sys
from urllib.parse import unquote, urlparse


def emit(key: str, value: str) -> None:
    escaped = value.replace("\\", "\\\\").replace('"', '\\"')
    sys.stdout.write(f'{key}="{escaped}"\n')


def main() -> None:
    raw = os.environ.get("KEYCLOAK_DATABASE_URL", "").strip()
    if not raw:
        raise SystemExit("Missing KEYCLOAK_DATABASE_URL")

    parsed = urlparse(raw)
    if parsed.scheme not in {"postgres", "postgresql"}:
        raise SystemExit("KEYCLOAK_DATABASE_URL must be a postgres:// URL")

    host = parsed.hostname
    database = unquote((parsed.path or "").lstrip("/").split("/")[0])
    user = unquote(parsed.username or "")
    password = unquote(parsed.password or "")
    port = str(parsed.port or 5432)

    if not host or not database or not user:
        raise SystemExit("KEYCLOAK_DATABASE_URL must include user, host, and database")

    emit("KC_DB_URL_HOST", host)
    emit("KC_DB_URL_PORT", port)
    emit("KC_DB_URL_DATABASE", database)
    emit("KC_DB_USERNAME", user)
    emit("KC_DB_PASSWORD", password)


if __name__ == "__main__":
    main()
