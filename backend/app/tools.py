"""Pydantic-validated deterministic banking & safety tools for GraminBank Saathi."""

from __future__ import annotations

import datetime as dt
import ipaddress
import json
import math
import re
import time
from pathlib import Path
from typing import Any, Literal
from urllib.parse import urlparse

from pydantic import BaseModel, Field, field_validator
from rapidfuzz.distance import Levenshtein

from app.config import get_settings
from app.db import get_conn
from app.rag import get_rag


def _load_json(filename: str) -> dict[str, Any]:
    path = get_settings().data_dir / filename
    return json.loads(path.read_text(encoding="utf-8"))


# ---------------------------------------------------------------------------
# 1. scheme_finder
# ---------------------------------------------------------------------------

class SchemeFinderInput(BaseModel):
    age: int = Field(default=30, ge=1, le=100)
    occupation: str = Field(default="all")
    income_range: Literal["below_1l", "1l_to_3l", "3l_to_5l", "above_5l"] = "below_1l"
    is_farmer: bool = False
    is_woman_entrepreneur: bool = False
    query: str = ""
    lang: Literal["en", "te", "hi"] = "en"


class SchemeRecommendation(BaseModel):
    id: str
    category: str
    name: str
    purpose: str
    eligibility: str
    documents: list[str]
    how_to_apply: str
    official_url: str
    verify_note: str
    match_score: int


class SchemeFinderOutput(BaseModel):
    schemes: list[SchemeRecommendation]
    source: str = "data/schemes.json"
    disclaimer: str = "Verify latest terms on the official website."


def scheme_finder(params: SchemeFinderInput) -> SchemeFinderOutput:
    raw = _load_json("schemes.json")["schemes"]
    lang = params.lang
    q = params.query.lower().strip()
    scored: list[tuple[int, dict[str, Any]]] = []

    for s in raw:
        rules = s["rules"]
        score = 0
        if rules["min_age"] <= params.age <= rules["max_age"]:
            score += 4
        else:
            score -= 5

        occ_list = rules["occupations"]
        if params.occupation in occ_list or "all" in occ_list:
            score += 3
        if params.income_range in rules["income_ranges"]:
            score += 2
        if params.is_farmer:
            score += int(rules.get("farmer_boost", 0)) * 2
        if params.is_woman_entrepreneur:
            score += int(rules.get("woman_boost", 0)) * 2

        if q:
            hay = f"{s['id']} {s['category']} {s['name']['en']} {s['purpose']['en']} {s['name'].get('te','')} {s['name'].get('hi','')}".lower()
            for tok in re.findall(r"[^\s,]+", q):
                if len(tok) >= 2 and tok in hay:
                    score += 5

        if score > 0:
            scored.append((score, s))

    scored.sort(key=lambda item: item[0], reverse=True)
    results = [
        SchemeRecommendation(
            id=s["id"],
            category=s["category"],
            name=s["name"][lang],
            purpose=s["purpose"][lang],
            eligibility=s["eligibility"][lang],
            documents=s["documents"][lang],
            how_to_apply=s["how_to_apply"][lang],
            official_url=s["official_url"],
            verify_note=s["verify_note"],
            match_score=sc,
        )
        for sc, s in scored[:6]
    ]
    return SchemeFinderOutput(schemes=results)


# ---------------------------------------------------------------------------
# 2. emi_calculator
# ---------------------------------------------------------------------------

class EmiInput(BaseModel):
    principal: float = Field(..., gt=0, le=1_000_000_000)
    annual_rate: float = Field(..., ge=0, le=100)
    tenure_months: int = Field(..., ge=1, le=600)
    lang: Literal["en", "te", "hi"] = "en"


class EmiOutput(BaseModel):
    principal: float
    annual_rate: float
    tenure_months: int
    monthly_emi: float
    total_interest: float
    total_payment: float
    explanation: str
    source: str = "calculator:emi"


def emi_calculator(params: EmiInput) -> EmiOutput:
    p = params.principal
    n = params.tenure_months
    r = params.annual_rate / 12.0 / 100.0
    if r == 0:
        emi = p / n
    else:
        factor = (1 + r) ** n
        emi = p * r * factor / (factor - 1)
    total_payment = emi * n
    total_interest = max(0.0, total_payment - p)

    emi_r = round(emi, 2)
    int_r = round(total_interest, 2)
    tot_r = round(total_payment, 2)

    if params.lang == "te":
        exp = (
            f"మీరు రూ. {p:,.0f} రుణాన్ని {params.annual_rate}% వార్షిక వడ్డీతో {n} నెలలకు తీసుకుంటే, "
            f"నెలవారీ EMI రూ. {emi_r:,.2f} అవుతుంది. మొత్తం వడ్డీ రూ. {int_r:,.2f} మరియు మొత్తం చెల్లింపు రూ. {tot_r:,.2f}."
        )
    elif params.lang == "hi":
        exp = (
            f"यदि आप {p:,.0f} रुपये का लोन {params.annual_rate}% सालाना ब्याज पर {n} महीनों के लिए लेते हैं, "
            f"तो मासिक EMI {emi_r:,.2f} रुपये होगी। कुल ब्याज {int_r:,.2f} रुपये और कुल भुगतान {tot_r:,.2f} रुपये होगा।"
        )
    else:
        exp = (
            f"For a loan of Rs {p:,.0f} at {params.annual_rate}% per year for {n} months, "
            f"your monthly EMI is Rs {emi_r:,.2f}. Over the full tenure you pay Rs {int_r:,.2f} in interest "
            f"and Rs {tot_r:,.2f} in total."
        )

    return EmiOutput(
        principal=round(p, 2),
        annual_rate=params.annual_rate,
        tenure_months=n,
        monthly_emi=emi_r,
        total_interest=int_r,
        total_payment=tot_r,
        explanation=exp,
    )


# ---------------------------------------------------------------------------
# 3. fd_rd_calculator
# ---------------------------------------------------------------------------

class SavingsCalcInput(BaseModel):
    calc_type: Literal["fd", "rd", "simple_interest", "compound_interest"] = "fd"
    amount: float = Field(..., gt=0, le=1_000_000_000)
    annual_rate: float = Field(..., ge=0, le=100)
    years: float = Field(..., gt=0, le=50)
    compounding_per_year: int = Field(default=4, ge=1, le=12)
    lang: Literal["en", "te", "hi"] = "en"


class SavingsCalcOutput(BaseModel):
    calc_type: str
    total_deposited: float
    interest_earned: float
    maturity_value: float
    explanation: str
    source: str = "calculator:savings"


def fd_rd_calculator(params: SavingsCalcInput) -> SavingsCalcOutput:
    p = params.amount
    r_pct = params.annual_rate
    r = r_pct / 100.0
    t = params.years
    n = params.compounding_per_year

    if params.calc_type == "simple_interest":
        deposited = p
        interest = p * r * t
        maturity = deposited + interest
    elif params.calc_type in ("fd", "compound_interest"):
        deposited = p
        maturity = p * ((1.0 + r / n) ** (n * t))
        interest = maturity - deposited
    else:
        # Recurring Deposit (RD): monthly installment p for months = round(t * 12), quarterly compounding
        months = max(1, int(round(t * 12)))
        deposited = p * months
        q_rate = r / 4.0
        maturity = sum(p * ((1.0 + q_rate) ** (4.0 * m / 12.0)) for m in range(1, months + 1))
        interest = maturity - deposited

    dep_r = round(deposited, 2)
    int_r = round(interest, 2)
    mat_r = round(maturity, 2)

    if params.lang == "te":
        exp = (
            f"మొత్తం డిపాజిట్ రూ. {dep_r:,.2f} పై {r_pct}% వడ్డీతో {t:g} సంవత్సరాలకు "
            f"మీకు రూ. {int_r:,.2f} వడ్డీ లభించి మొత్తం మెచ్యూరిటీ విలువ రూ. {mat_r:,.2f} అవుతుంది."
        )
    elif params.lang == "hi":
        exp = (
            f"कुल जमा {dep_r:,.2f} रुपये पर {r_pct}% ब्याज दर से {t:g} वर्ष में "
            f"आपको {int_r:,.2f} रुपये ब्याज मिलेगा और कुल परिपक्वता राशि {mat_r:,.2f} रुपये होगी।"
        )
    else:
        kind_name = {
            "fd": "Fixed Deposit (quarterly compounded)",
            "rd": "Recurring Deposit (monthly deposit, quarterly compounded)",
            "simple_interest": "Simple Interest",
            "compound_interest": f"Compound Interest ({n}x/year)",
        }[params.calc_type]
        exp = (
            f"Under {kind_name}, total deposited is Rs {dep_r:,.2f} at {r_pct}% p.a. for {t:g} years. "
            f"You earn Rs {int_r:,.2f} interest for a maturity value of Rs {mat_r:,.2f}."
        )

    return SavingsCalcOutput(
        calc_type=params.calc_type,
        total_deposited=dep_r,
        interest_earned=int_r,
        maturity_value=mat_r,
        explanation=exp,
    )


# ---------------------------------------------------------------------------
# 4. fraud_link_checker
# ---------------------------------------------------------------------------

SHORTENER_DOMAINS = {
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "rb.gy", "cutt.ly", "is.gd",
    "shorturl.at", "tiny.cc", "ow.ly", "buff.ly", "rebrand.ly", "surl.li", "v.gd",
}
ODD_TLDS = {
    "xyz", "top", "click", "tk", "ml", "ga", "cf", "gq", "zip", "buzz",
    "club", "icu", "loan", "win", "vip", "work", "support", "surf", "rest",
}
SUSPICIOUS_WORDS = {
    "kyc", "update", "reward", "lottery", "verify", "free", "urgent",
    "blocked", "suspend", "suspended", "claim", "refund", "prize",
    "aadhaar", "pan", "otp", "win", "winner", "electricity", "disconnect",
    "disconnection", "bonus", "cashback", "gift", "anydesk", "teamviewer",
}

URL_REGEX = re.compile(r"(?i)\b(?:https?://|www\.)[^\s<>\"']+|(?:\b[a-z0-9-]+\.(?:[a-z]{2,10})(?:/[^\s<>\"']*)?)")


def _normalize_homoglyphs(label: str) -> str:
    return (
        label.lower()
        .replace("0", "o")
        .replace("1", "l")
        .replace("3", "e")
        .replace("5", "s")
        .replace("rn", "m")
        .replace("vv", "w")
    )


class FraudCheckInput(BaseModel):
    text: str = Field(..., min_length=2, max_length=2000)
    lang: Literal["en", "te", "hi"] = "en"


class FraudCheckOutput(BaseModel):
    status: Literal["Matches official site", "Suspicious", "Cannot verify"]
    extracted_urls: list[str]
    matched_bank: str | None = None
    reasons: list[str]
    advice: str
    helpline: str = "Report cyber fraud immediately at National Cyber Crime Helpline 1930 or cybercrime.gov.in."
    source: str = "data/banks.json + security_heuristics"


def fraud_link_checker(params: FraudCheckInput) -> FraudCheckOutput:
    raw_text = params.text.strip()
    banks = _load_json("banks.json")["banks"]
    official_domains: dict[str, str] = {b["domain"].lower(): b["name"] for b in banks}
    # Add core government official portals mentioned in schemes/helplines
    official_domains.update({
        "jansuraksha.gov.in": "JanSuraksha Official Portal",
        "mudra.org.in": "MUDRA Official Portal",
        "nsiindia.gov.in": "National Savings Institute",
        "aajeevika.gov.in": "DAY-NRLM Official Portal",
        "jansamarth.in": "JanSamarth National Portal",
        "sachet.rbi.org.in": "RBI Sachet Portal",
        "cms.rbi.org.in": "RBI Ombudsman Portal",
        "uidai.gov.in": "UIDAI Official Portal",
        "incometax.gov.in": "Income Tax Official Portal",
        "sancharsaathi.gov.in": "Sanchar Saathi Official Portal",
    })

    candidates = URL_REGEX.findall(raw_text)
    lower_text = raw_text.lower()
    reasons: list[str] = []
    suspicious_hits = 0
    matched_official: str | None = None

    found_keywords = sorted({w for w in SUSPICIOUS_WORDS if re.search(rf"\b{re.escape(w)}\b", lower_text)})
    if found_keywords:
        reasons.append(f"Contains high-risk scam keywords: {', '.join(found_keywords[:6])}.")
        suspicious_hits += 1

    if not candidates:
        # No URL present — evaluate message text only
        if found_keywords:
            return FraudCheckOutput(
                status="Suspicious",
                extracted_urls=[],
                reasons=reasons + ["No verified official URL found in message, while urgent/scam trigger words appear."],
                advice="Do not reply or call unknown numbers in this message. Type your official bank address yourself to verify.",
            )
        return FraudCheckOutput(
            status="Cannot verify",
            extracted_urls=[],
            reasons=["No website link or domain was detected in the input text."],
            advice="Always verify by typing the official bank website address directly in your browser. Never share OTP, PIN, or CVV.",
        )

    all_official_match = True
    for raw_url in candidates[:5]:
        normalized_url = raw_url if re.match(r"(?i)^https?://", raw_url) else f"https://{raw_url}"
        explicit_http = raw_url.lower().startswith("http://")
        parsed = urlparse(normalized_url)
        netloc = (parsed.netloc or "").lower()
        # Check @ userinfo spoofing trick: e.g. https://sbi.co.in@evil.com
        if "@" in netloc:
            reasons.append(f"Uses '@' credential/authority trick in URL ({raw_url}), which hides the true destination host.")
            suspicious_hits += 2
            host = netloc.split("@")[-1].split(":")[0]
        else:
            host = netloc.split(":")[0]

        host_no_www = host[4:] if host.startswith("www.") else host

        if explicit_http:
            reasons.append(f"Uses unencrypted 'http://' instead of 'https://' ({raw_url}).")
            suspicious_hits += 1

        # IP-address check
        is_ip = False
        try:
            ipaddress.ip_address(host_no_www)
            is_ip = True
        except ValueError:
            if re.match(r"^(?:0x[0-9a-f]+|\d{8,12})$", host_no_www):
                is_ip = True
        if is_ip:
            reasons.append(f"Uses raw IP address instead of a bank domain name ({host_no_www}).")
            suspicious_hits += 2

        # Shortened URL check
        if host_no_www in SHORTENER_DOMAINS:
            reasons.append(f"Uses a URL shortener ({host_no_www}) that hides the real destination website.")
            suspicious_hits += 2

        # Odd TLD check
        parts = host_no_www.split(".")
        tld = parts[-1] if parts else ""
        if tld in ODD_TLDS:
            reasons.append(f"Uses an unusual/high-risk domain ending (.{tld}) rarely used by Indian banks.")
            suspicious_hits += 2

        # Exact official domain match check
        exact_match = False
        if host_no_www in official_domains:
            exact_match = True
            matched_official = official_domains[host_no_www]
        else:
            # Check legitimate subdomain of an official domain (e.g., retail.sbi.co.in) ONLY if no suspicious tricks
            for off_dom, off_name in official_domains.items():
                if host_no_www.endswith(f".{off_dom}"):
                    exact_match = True
                    matched_official = off_name
                    break

        if not exact_match:
            all_official_match = False
            # Subdomain tricks: official domain embedded inside non-official host (e.g. sbi.co.in.verify.xyz)
            for off_dom in official_domains:
                base = off_dom.split(".")[0]
                if off_dom in host_no_www or (len(base) >= 3 and base in host_no_www):
                    reasons.append(
                        f"Subdomain/brand spoofing pattern: '{host_no_www}' mimics official '{off_dom}' without ending on '{off_dom}'."
                    )
                    suspicious_hits += 2
                    break

            # Lookalike edit distance check on primary label
            if not is_ip and len(parts) >= 2:
                candidate_label = _normalize_homoglyphs(parts[-2] if len(parts[-1]) > 2 else (parts[-3] if len(parts) >= 3 else parts[0]))
                raw_label = parts[-2] if len(parts[-1]) > 2 else (parts[-3] if len(parts) >= 3 else parts[0])
                for off_dom, off_name in official_domains.items():
                    off_base = off_dom.split(".")[0]
                    if len(off_base) < 3:
                        continue
                    dist = min(
                        Levenshtein.distance(raw_label, off_base),
                        Levenshtein.distance(candidate_label, off_base),
                    )
                    if 0 < dist <= 2 or (candidate_label == off_base and host_no_www != off_dom):
                        reasons.append(
                            f"Lookalike domain detected: '{host_no_www}' closely imitates official '{off_dom}' ({off_name})."
                        )
                        suspicious_hits += 2
                        break

    if suspicious_hits > 0:
        return FraudCheckOutput(
            status="Suspicious",
            extracted_urls=candidates,
            matched_bank=None,
            reasons=reasons,
            advice=(
                "Do NOT open this link or enter any details. Always type the official bank web address yourself in your browser. "
                "Report scam messages on 1930 or cybercrime.gov.in."
            ),
        )

    if all_official_match and matched_official:
        return FraudCheckOutput(
            status="Matches official site",
            extracted_urls=candidates,
            matched_bank=matched_official,
            reasons=[
                f"Domain matches known official directory entry for {matched_official}.",
                "Even when a domain matches, always check for HTTPS padlock and verify by typing the official address yourself.",
            ],
            advice=(
                "Remember: no checker guarantees complete safety against spoofed SMS/redirect pages. "
                "Type the official bank address yourself in your browser and never share OTP, PIN, or CVV."
            ),
        )

    return FraudCheckOutput(
        status="Cannot verify",
        extracted_urls=candidates,
        matched_bank=None,
        reasons=reasons + [
            "This domain is not in our verified Indian bank/regulator directory.",
            "No direct spoof indicator was triggered, so it cannot be verified as an official bank site.",
        ],
        advice=(
            "Treat unknown links with caution. Type your official bank address yourself from your passbook or official directory. "
            "Report suspected fraud on 1930 or cybercrime.gov.in."
        ),
    )


# ---------------------------------------------------------------------------
# 5. bank_directory_lookup
# ---------------------------------------------------------------------------

class BankLookupInput(BaseModel):
    query: str = ""
    category: str = "all"


class BankLookupOutput(BaseModel):
    banks: list[dict[str, Any]]
    notice: str = "You are leaving this app. Never share OTP, PIN or password."
    source: str = "data/banks.json"


def bank_directory_lookup(params: BankLookupInput) -> BankLookupOutput:
    banks = _load_json("banks.json")["banks"]
    q = params.query.lower().strip()
    cat = params.category.lower().strip()

    filtered = []
    for b in banks:
        if cat and cat != "all" and b["category"] != cat:
            continue
        if q:
            hay = f"{b['name']} {b['short_code']} {b['domain']} {b['category']}".lower()
            if q not in hay and not any(tok in hay for tok in q.split() if len(tok) >= 2):
                continue
        filtered.append(b)

    return BankLookupOutput(banks=filtered)


# ---------------------------------------------------------------------------
# 6. kyc_checklist
# ---------------------------------------------------------------------------

class KycChecklistInput(BaseModel):
    service_id: Literal["savings_account", "loan", "kyc_update"] = "savings_account"
    lang: Literal["en", "te", "hi"] = "en"


class KycChecklistOutput(BaseModel):
    service_id: str
    service_name: str
    summary: str
    items: list[dict[str, Any]]
    safety_note: str
    source: str = "data/kyc.json"


def kyc_checklist(params: KycChecklistInput) -> KycChecklistOutput:
    services = _load_json("kyc.json")["services"]
    svc = next((s for s in services if s["id"] == params.service_id), services[0])
    lang = params.lang
    return KycChecklistOutput(
        service_id=svc["id"],
        service_name=svc["name"][lang],
        summary=svc["summary"][lang],
        items=[
            {"id": item["id"], "required": item["required"], "label": item["label"][lang]}
            for item in svc["items"]
        ],
        safety_note=svc["safety_note"][lang],
    )


# ---------------------------------------------------------------------------
# 7. daily_tip_and_quiz
# ---------------------------------------------------------------------------

class DailyTipInput(BaseModel):
    date_str: str | None = None
    topic: str | None = None
    lang: Literal["en", "te", "hi"] = "en"


class DailyTipOutput(BaseModel):
    date_str: str
    tip_of_day: dict[str, Any]
    quiz_questions: list[dict[str, Any]]
    revision_topics: list[str]
    source: str = "data/tips.json"


def _fetch_revision_topics(source_type: str | None = None) -> list[str]:
    try:
        with get_conn() as conn:
            if source_type:
                rows = conn.execute(
                    "SELECT topic FROM learning_mistakes WHERE resolved = 0 AND source_type = ? ORDER BY wrong_count DESC, last_missed_at DESC LIMIT 3",
                    (source_type,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT topic FROM learning_mistakes WHERE resolved = 0 ORDER BY wrong_count DESC, last_missed_at DESC LIMIT 3"
                ).fetchall()
            return [r["topic"] for r in rows]
    except Exception:
        return []


def daily_tip_and_quiz(params: DailyTipInput) -> DailyTipOutput:
    tips = _load_json("tips.json")["tips"]
    lang = params.lang
    target_date = params.date_str or dt.date.today().isoformat()
    try:
        parsed_date = dt.date.fromisoformat(target_date)
    except ValueError:
        parsed_date = dt.date.today()
        target_date = parsed_date.isoformat()

    if params.topic:
        matching = [t for t in tips if t["category"] == params.topic.lower() or params.topic.lower() in t["title"]["en"].lower()]
        pool = matching or tips
        idx = parsed_date.toordinal() % len(pool)
        main_tip = pool[idx]
    else:
        idx = parsed_date.toordinal() % len(tips)
        main_tip = tips[idx]

    main_global_idx = next((i for i, t in enumerate(tips) if t["id"] == main_tip["id"]), 0)
    quiz_indices = [
        main_global_idx,
        (main_global_idx + 11) % len(tips),
        (main_global_idx + 29) % len(tips),
    ]

    quiz_questions = []
    for qi in quiz_indices:
        qt = tips[qi]
        quiz_questions.append(
            {
                "tip_id": qt["id"],
                "category": qt["category"],
                "question": qt["quiz"]["question"][lang],
                "options": qt["quiz"]["options"][lang],
                "correct_index": qt["quiz"]["correct_index"],
                "explanation": qt["body"][lang],
            }
        )

    return DailyTipOutput(
        date_str=target_date,
        tip_of_day={
            "id": main_tip["id"],
            "category": main_tip["category"],
            "title": main_tip["title"][lang],
            "body": main_tip["body"][lang],
        },
        quiz_questions=quiz_questions,
        revision_topics=_fetch_revision_topics(),
    )


# ---------------------------------------------------------------------------
# 8. security_rehearsal_starter
# ---------------------------------------------------------------------------

class SecurityRehearsalInput(BaseModel):
    scenario_id: str | None = None
    topic: str | None = None
    lang: Literal["en", "te", "hi"] = "en"


class SecurityRehearsalOutput(BaseModel):
    golden_rule: str
    rehearsal_phrase: str
    scenario: dict[str, Any]
    weak_topics: list[str]
    source: str = "data/scenarios.json"


def security_rehearsal_starter(params: SecurityRehearsalInput) -> SecurityRehearsalOutput:
    data = _load_json("scenarios.json")
    lang = params.lang
    scenarios = data["scenarios"]
    weak = _fetch_revision_topics("scam")

    chosen = None
    if params.scenario_id:
        chosen = next((s for s in scenarios if s["id"] == params.scenario_id), None)
    if chosen is None and params.topic:
        chosen = next((s for s in scenarios if params.topic.lower() in s["topic"].lower() or params.topic.lower() in s["title"]["en"].lower()), None)
    if chosen is None and weak:
        chosen = next((s for s in scenarios if s["topic"] == weak[0]), None)
    if chosen is None:
        chosen = scenarios[0]

    return SecurityRehearsalOutput(
        golden_rule=data["golden_rule"][lang],
        rehearsal_phrase=data["rehearsal_phrase"][lang],
        scenario={
            "id": chosen["id"],
            "topic": chosen["topic"],
            "title": chosen["title"][lang],
            "prompt": chosen["prompt"][lang],
            "correct_action": chosen["correct_action"],
            "acceptable_actions": chosen["acceptable_actions"],
            "explanation": chosen["explanation"][lang],
        },
        weak_topics=weak,
    )


# ---------------------------------------------------------------------------
# 9. rag_search
# ---------------------------------------------------------------------------

class RagSearchInput(BaseModel):
    query: str = Field(..., min_length=1, max_length=1000)
    lang: Literal["en", "te", "hi"] = "en"
    top_k: int = Field(default=4, ge=1, le=8)


class RagSearchOutput(BaseModel):
    results: list[dict[str, Any]]
    top_score: float
    confident: bool
    source: str = "rag:tfidf"


def rag_search(params: RagSearchInput) -> RagSearchOutput:
    hits = get_rag().search(params.query, lang=params.lang, top_k=params.top_k)
    top_score = hits[0]["score"] if hits else 0.0
    return RagSearchOutput(
        results=hits,
        top_score=top_score,
        confident=top_score >= 0.10,
    )
