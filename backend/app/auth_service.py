"""Demo sign-in service: local salted PIN hash and 2-minute expiring Demo OTP with attempt limits."""

from __future__ import annotations

import secrets
import time
from typing import Literal

from pydantic import BaseModel, Field

from app.config import get_settings
from app.db import get_conn, hash_demo_pin, verify_demo_pin


class DemoPinVerifyInput(BaseModel):
    pin: str = Field(..., min_length=4, max_length=6, pattern=r"^\d{4,6}$")


class DemoPinSetInput(BaseModel):
    new_pin: str = Field(..., min_length=4, max_length=6, pattern=r"^\d{4,6}$")


class DemoOtpGenerateOutput(BaseModel):
    otp_id: str
    demo_otp: str
    expires_in_seconds: int
    attempts_left: int
    notice: str = "Demo OTP, never share a real OTP. No SMS is sent."


class DemoOtpVerifyInput(BaseModel):
    otp_id: str = Field(..., min_length=4)
    otp_code: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")


class AuthVerifyOutput(BaseModel):
    authenticated: bool
    method: Literal["pin", "otp"]
    message: str
    attempts_left: int | None = None
    expired: bool = False


def verify_pin(pin: str, db_path: str | None = None) -> AuthVerifyOutput:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT pin_hash, salt FROM demo_auth WHERE id = 1").fetchone()
        if not row:
            return AuthVerifyOutput(authenticated=False, method="pin", message="Demo PIN not initialized.")
        ok = verify_demo_pin(pin, row["pin_hash"], row["salt"])
        return AuthVerifyOutput(
            authenticated=ok,
            method="pin",
            message="Demo PIN verified." if ok else "Incorrect Demo PIN.",
        )


def set_demo_pin(new_pin: str, db_path: str | None = None) -> dict[str, str]:
    pin_hash, salt = hash_demo_pin(new_pin)
    now = time.time()
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO demo_auth (id, pin_hash, salt, updated_at)
            VALUES (1, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET pin_hash=excluded.pin_hash, salt=excluded.salt, updated_at=excluded.updated_at
            """,
            (pin_hash, salt, now),
        )
    return {"status": "updated", "message": "Demo PIN updated and stored locally as salted hash only."}


def generate_demo_otp(db_path: str | None = None, now_ts: float | None = None) -> DemoOtpGenerateOutput:
    settings = get_settings()
    now = now_ts if now_ts is not None else time.time()
    otp_id = f"otp_{secrets.token_hex(8)}"
    otp_code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = now + settings.demo_otp_ttl_seconds
    attempts = settings.demo_otp_max_attempts

    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO demo_otps (otp_id, otp_code, expires_at, attempts_left, used, created_at)
            VALUES (?, ?, ?, ?, 0, ?)
            """,
            (otp_id, otp_code, expires_at, attempts, now),
        )

    return DemoOtpGenerateOutput(
        otp_id=otp_id,
        demo_otp=otp_code,
        expires_in_seconds=settings.demo_otp_ttl_seconds,
        attempts_left=attempts,
    )


def verify_demo_otp(
    otp_id: str,
    otp_code: str,
    db_path: str | None = None,
    now_ts: float | None = None,
) -> AuthVerifyOutput:
    now = now_ts if now_ts is not None else time.time()
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM demo_otps WHERE otp_id = ?", (otp_id,)).fetchone()
        if not row:
            return AuthVerifyOutput(authenticated=False, method="otp", message="Demo OTP not found.", attempts_left=0)

        if row["used"]:
            return AuthVerifyOutput(authenticated=False, method="otp", message="Demo OTP already used.", attempts_left=0)

        if now > float(row["expires_at"]):
            return AuthVerifyOutput(
                authenticated=False,
                method="otp",
                message="Demo OTP expired (2-minute limit). Generate a new Demo OTP.",
                attempts_left=0,
                expired=True,
            )

        attempts_left = int(row["attempts_left"])
        if attempts_left <= 0:
            return AuthVerifyOutput(
                authenticated=False,
                method="otp",
                message="Maximum Demo OTP attempts exceeded. Generate a new Demo OTP.",
                attempts_left=0,
            )

        if secrets.compare_digest(otp_code, row["otp_code"]):
            conn.execute("UPDATE demo_otps SET used = 1 WHERE otp_id = ?", (otp_id,))
            return AuthVerifyOutput(
                authenticated=True,
                method="otp",
                message="Demo OTP verified (demo sign-in only).",
                attempts_left=attempts_left,
            )

        new_attempts = attempts_left - 1
        conn.execute("UPDATE demo_otps SET attempts_left = ? WHERE otp_id = ?", (new_attempts, otp_id))
        return AuthVerifyOutput(
            authenticated=False,
            method="otp",
            message=(
                "Incorrect Demo OTP. Maximum attempts reached; generate a new Demo OTP."
                if new_attempts == 0
                else f"Incorrect Demo OTP. {new_attempts} attempt(s) remaining."
            ),
            attempts_left=new_attempts,
        )
