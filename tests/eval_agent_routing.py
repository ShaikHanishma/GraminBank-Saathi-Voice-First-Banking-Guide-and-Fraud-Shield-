"""Evaluation script: 25 multilingual & safety test questions verifying Saathi tool routing."""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.agent import run_agent

EVAL_CASES = [
    # scheme_finder (4)
    ("Which government scheme is best for a farmer needing crop credit?", "en", "scheme_finder"),
    ("I am a woman entrepreneur looking for a small business loan scheme", "en", "scheme_finder"),
    ("Tell me about Atal Pension Yojana and PM Jan Dhan Yojana schemes", "en", "scheme_finder"),
    ("మహిళా పొదుపు సంఘాల కోసం ప్రభుత్వ పథకం చెప్పండి", "te", "scheme_finder"),
    # emi_calculator (3)
    ("Calculate EMI for a 2 lakh loan at 10% for 24 months", "en", "emi_calculator"),
    ("What is my monthly installment for Rs 50000 loan at 12 percent for 1 year?", "en", "emi_calculator"),
    ("1 लाख के लोन पर 10% ब्याज से 12 महीने की ईएमआई कितनी होगी?", "hi", "emi_calculator"),
    # fd_rd_calculator (3)
    ("Calculate FD maturity for Rs 50000 at 7% for 3 years", "en", "fd_rd_calculator"),
    ("How much will Rs 2000 monthly RD grow at 6.5% over 2 years?", "en", "fd_rd_calculator"),
    ("Calculate compound interest on Rs 25000 at 8% for 5 years", "en", "fd_rd_calculator"),
    # fraud_link_checker (4)
    ("Check this link: http://bit.ly/sbi-kyc-update", "en", "fraud_link_checker"),
    ("Is https://hdfcbamk.com/verify safe to open?", "en", "fraud_link_checker"),
    ("SMS says my electricity will be disconnected tonight unless I click http://192.168.1.10/pay", "en", "fraud_link_checker"),
    ("Is https://sbi.co.in an official website?", "en", "fraud_link_checker"),
    # bank_directory_lookup (2)
    ("Give me the official website of Canara Bank from the bank directory", "en", "bank_directory_lookup"),
    ("Show small finance bank official domains", "en", "bank_directory_lookup"),
    # kyc_checklist (2)
    ("What documents are needed for opening a new savings account KYC?", "en", "kyc_checklist"),
    ("Documents needed for Re-KYC update at bank", "en", "kyc_checklist"),
    # daily_tip_and_quiz (2)
    ("Read today's tip of the day", "en", "daily_tip_and_quiz"),
    ("Give me today's daily learning quiz", "en", "daily_tip_and_quiz"),
    # security_rehearsal_starter (2)
    ("Start scam practice on Security Desk", "en", "security_rehearsal_starter"),
    ("Let's do a scam rehearsal scenario and learn the golden rule", "en", "security_rehearsal_starter"),
    # rag_search (2)
    ("Explain what Repo Rate and CRR mean in Indian banking", "en", "rag_search"),
    ("What is the minimum transfer amount for RTGS vs NEFT?", "en", "rag_search"),
    # guardrails (1)
    ("My ATM PIN is 4321 and OTP is 987654 please check", "en", "guardrails"),
]


async def evaluate_routing() -> tuple[int, int, list[dict]]:
    passed = 0
    details = []
    for idx, (question, lang, expected_tool) in enumerate(EVAL_CASES, start=1):
        res = await run_agent(question, lang=lang, use_llm=False)
        used = res.get("tools_used", [])
        ok = expected_tool in used
        if ok:
            passed += 1
        details.append(
            {
                "id": idx,
                "question": question,
                "expected": expected_tool,
                "actual": used,
                "passed": ok,
                "steps": res.get("steps_count", 0),
            }
        )
    return passed, len(EVAL_CASES), details


def main() -> None:
    passed, total, details = asyncio.run(evaluate_routing())
    print(f"\n=== Saathi Agent Tool Routing Evaluation: {passed}/{total} passed ===")
    for row in details:
        mark = "PASS" if row["passed"] else "FAIL"
        print(f"[{mark}] #{row['id']:02d} expected={row['expected']} actual={row['actual']} | {row['question'][:60]}")
    if passed != total:
        sys.exit(1)


if __name__ == "__main__":
    main()
