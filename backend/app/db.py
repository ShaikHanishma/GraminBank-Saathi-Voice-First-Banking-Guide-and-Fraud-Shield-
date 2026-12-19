"""SQLite database helpers and schema initialization."""

from __future__ import annotations

import hashlib
import secrets
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from app.config import get_settings


def get_db_path(override_path: str | None = None) -> str:
    return override_path or get_settings().sqlite_db_path


@contextmanager
def get_conn(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    path = get_db_path(db_path)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def hash_demo_pin(pin: str, salt: str | None = None) -> tuple[str, str]:
    """Hash a demo PIN locally using salted PBKDF2-HMAC-SHA256."""
    actual_salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", pin.encode("utf-8"), actual_salt.encode("utf-8"), 100_000).hex()
    return digest, actual_salt


def verify_demo_pin(pin: str, expected_hash: str, salt: str) -> bool:
    digest, _ = hash_demo_pin(pin, salt)
    return secrets.compare_digest(digest, expected_hash)


def init_schema(db_path: str | None = None) -> None:
    with get_conn(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS demo_auth (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                pin_hash TEXT NOT NULL,
                salt TEXT NOT NULL,
                updated_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS demo_otps (
                otp_id TEXT PRIMARY KEY,
                otp_code TEXT NOT NULL,
                expires_at REAL NOT NULL,
                attempts_left INTEGER NOT NULL,
                used INTEGER NOT NULL DEFAULT 0,
                created_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS learning_mistakes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                source_type TEXT NOT NULL,
                topic TEXT NOT NULL,
                item_id TEXT NOT NULL,
                wrong_count INTEGER NOT NULL DEFAULT 1,
                last_missed_at REAL NOT NULL,
                resolved INTEGER NOT NULL DEFAULT 0,
                UNIQUE(source_type, topic, item_id)
            );

            CREATE TABLE IF NOT EXISTS user_progress (
                metric_key TEXT PRIMARY KEY,
                metric_value TEXT NOT NULL,
                updated_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS demo_accounts (
                id TEXT PRIMARY KEY,
                label TEXT NOT NULL,
                institution_label TEXT NOT NULL,
                account_type TEXT NOT NULL,
                masked_number TEXT NOT NULL,
                balance_inr REAL NOT NULL,
                note TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS demo_transactions (
                id TEXT PRIMARY KEY,
                account_id TEXT NOT NULL,
                tx_date TEXT NOT NULL,
                description TEXT NOT NULL,
                tx_type TEXT NOT NULL,
                amount_inr REAL NOT NULL,
                FOREIGN KEY(account_id) REFERENCES demo_accounts(id)
            );
            """
        )
