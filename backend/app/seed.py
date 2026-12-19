"""Idempotent seed script so GraminBank Saathi works immediately on first run."""

from __future__ import annotations

import json
import time
from pathlib import Path

from app.config import get_settings
from app.db import get_conn, hash_demo_pin, init_schema


def validate_data_files(data_dir: Path | None = None) -> dict[str, int]:
    d = data_dir or get_settings().data_dir
    schemes = json.loads((d / "schemes.json").read_text(encoding="utf-8"))["schemes"]
    banks = json.loads((d / "banks.json").read_text(encoding="utf-8"))["banks"]
    scenarios = json.loads((d / "scenarios.json").read_text(encoding="utf-8"))["scenarios"]
    tips = json.loads((d / "tips.json").read_text(encoding="utf-8"))["tips"]
    kyc = json.loads((d / "kyc.json").read_text(encoding="utf-8"))["services"]
    return {
        "schemes": len(schemes),
        "banks": len(banks),
        "scenarios": len(scenarios),
        "tips": len(tips),
        "kyc_services": len(kyc),
    }


def seed_database(db_path: str | None = None) -> dict[str, int]:
    init_schema(db_path)
    now = time.time()
    with get_conn(db_path) as conn:
        existing_auth = conn.execute("SELECT id FROM demo_auth WHERE id = 1").fetchone()
        if not existing_auth:
            pin_hash, salt = hash_demo_pin("1234")
            conn.execute(
                "INSERT INTO demo_auth (id, pin_hash, salt, updated_at) VALUES (1, ?, ?, ?)",
                (pin_hash, salt, now),
            )

        existing_accounts = conn.execute("SELECT COUNT(*) AS c FROM demo_accounts").fetchone()["c"]
        if existing_accounts == 0:
            accounts = [
                (
                    "demo_acc_1",
                    "Sample Jan Dhan Savings",
                    "Sample Rural Bank A (DEMO)",
                    "Savings",
                    "DEMO-••0001",
                    14850.00,
                    "Zero-balance basic savings demo account",
                ),
                (
                    "demo_acc_2",
                    "Sample Kisan Credit Account",
                    "Sample Gramin Cooperative (DEMO)",
                    "Crop Credit",
                    "DEMO-••0002",
                    -22000.00,
                    "Sample seasonal crop limit Rs 50,000 (DEMO)",
                ),
                (
                    "demo_acc_3",
                    "Sample Mahila Recurring Deposit",
                    "Sample Post / SFB Demo (DEMO)",
                    "Recurring Deposit",
                    "DEMO-••0003",
                    12600.00,
                    "Sample Rs 1,000/month savings goal (DEMO)",
                ),
            ]
            conn.executemany(
                """
                INSERT INTO demo_accounts (id, label, institution_label, account_type, masked_number, balance_inr, note)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                accounts,
            )

            txs = [
                ("tx_01", "demo_acc_1", "2026-12-16", "Sample DBT Subsidy Credit", "credit", 2000.0),
                ("tx_02", "demo_acc_1", "2026-12-14", "Sample Fertilizer Shop (UPI)", "debit", 850.0),
                ("tx_03", "demo_acc_1", "2026-12-10", "Sample Milk Dairy Payout", "credit", 1450.0),
                ("tx_04", "demo_acc_1", "2026-12-05", "Sample Monthly RD Transfer", "debit", 1000.0),
                ("tx_05", "demo_acc_2", "2026-12-01", "Sample Seeds & Drip Input", "debit", 6500.0),
                ("tx_06", "demo_acc_3", "2026-12-05", "Sample Monthly RD Deposit", "credit", 1000.0),
            ]
            conn.executemany(
                """
                INSERT INTO demo_transactions (id, account_id, tx_date, description, tx_type, amount_inr)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                txs,
            )

        defaults = {
            "scam_score": "0",
            "scam_streak": "0",
            "completed_tips_dates": "[]",
        }
        for key, val in defaults.items():
            conn.execute(
                "INSERT OR IGNORE INTO user_progress (metric_key, metric_value, updated_at) VALUES (?, ?, ?)",
                (key, val, now),
            )

    return validate_data_files()


if __name__ == "__main__":
    counts = seed_database()
    print("Seeded GraminBank Saathi DB successfully:", counts)
