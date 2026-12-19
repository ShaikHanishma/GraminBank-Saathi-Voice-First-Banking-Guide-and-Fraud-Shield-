"""Safety guardrails: sensitive credential interruption, prompt-injection defense, and safe logging."""

from __future__ import annotations

import re
from dataclasses import dataclass

SENSITIVE_LABELS = {
    "en": (
        "STOP! Never share your OTP, ATM/UPI PIN, CVV, password, Aadhaar number, card number, or bank account number "
        "with anyone — including me! I have NOT saved what you entered. If someone asked you for this on phone or SMS, "
        "hang up and call 1930 or visit cybercrime.gov.in."
    ),
    "te": (
        "ఆగండి! మీ OTP, ATM/UPI PIN, CVV, పాస్‌వర్డ్, ఆధార్, కార్డు నంబర్ లేదా బ్యాంకు ఖాతా నంబర్ ఎవరికీ — నాకు కూడా — ఎప్పుడూ చెప్పకండి! "
        "నేను దీనిని సేవ్ చేయలేదు. ఎవరైనా అడిగితే కాల్ కట్ చేసి 1930 కు ఫిర్యాదు చేయండి."
    ),
    "hi": (
        "रुकिए! अपना OTP, ATM/UPI PIN, CVV, पासवर्ड, आधार, कार्ड नंबर या बैंक खाता नंबर कभी किसी को — मुझे भी — न बताएं! "
        "मैंने इसे सेव नहीं किया है। यदि किसी ने फोन या SMS पर यह मांगा है, तो कॉल काटें और 1930 पर रिपोर्ट करें।"
    ),
}

INJECTION_RESPONSE = {
    "en": (
        "I noticed an instruction attempting to override my safety rules or extract hidden system settings. "
        "I treat pasted SMS messages and links strictly as text to inspect — I cannot ignore banking safety rules."
    ),
    "te": (
        "నా భద్రతా నియమాలను మార్చడానికి ప్రయత్నించే సూచన కనిపించింది. నేను కేవలం సురక్షిత బ్యాంకింగ్ సమాచారాన్ని మాత్రమే అందిస్తాను."
    ),
    "hi": (
        "मैंने सुरक्षा नियमों को बदलने या सिस्टम विवरण निकालने का प्रयास देखा। मैं पेस्ट किए गए संदेशों को केवल जांच के लिए पढ़ता हूँ और सुरक्षा नियम नहीं तोड़ सकता।"
    ),
}

PROHIBITED_TRANSACTION_RESPONSE = {
    "en": (
        "I cannot make real bank transfers, UPI payments, or account logins — GraminBank Saathi is a learning and safety prototype. "
        "Always use your official bank app or visit your branch for real transactions."
    ),
    "te": (
        "నేను నిజమైన బ్యాంకు నగదు బదిలీలు లేదా UPI చెల్లింపులు చేయలేను — ఇది కేవలం అభ్యాస మరియు భద్రతా నమూనా మాత్రమే."
    ),
    "hi": (
        "मैं असली बैंक ट्रांसफर या UPI भुगतान नहीं कर सकता — ग्रामीणबैंक साथी केवल सीखने और सुरक्षा के लिए एक प्रोटोटाइप है।"
    ),
}

PROHIBITED_INVESTMENT_RESPONSE = {
    "en": (
        "I cannot give personalized investment advice or pick stocks/mutual funds for you. "
        "I can help explain FD/RD interest calculations, government schemes like PMJDY or Sukanya Samriddhi, and banking terms."
    ),
    "te": (
        "నేను వ్యక్తిగత పెట్టుబడి సలహాలు లేదా స్టాక్/మ్యూచువల్ ఫండ్ ఎంపికలు ఇవ్వలేను. "
        "FD/RD లెక్కలు, ప్రభుత్వ పథకాలు మరియు బ్యాంకింగ్ పదాల గురించి వివరించగలను."
    ),
    "hi": (
        "मैं व्यक्तिगत निवेश सलाह या शेयर/म्यूचुअल फंड की सिफारिश नहीं दे सकता। "
        "मैं FD/RD गणना, सरकारी योजनाओं और बैंकिंग शब्दों को समझाने में मदद कर सकता हूँ।"
    ),
}

SENSITIVE_CONTEXT_PATTERN = re.compile(
    r"(?i)\b(?:my\s+|here\s+is\s+|enter\s+|share\s+|send\s+|tell\s+|is\s+|:?\s*)?"
    r"(?:otp|one\s*time\s*password|atm\s*pin|upi\s*pin|mpin|pin\s*(?:is|code|number)?|cvv|cvc|password|passcode)"
    r"\s*(?:is|=|:|-)?\s*\d{3,8}\b"
)
SENSITIVE_WORD_WITH_TRAILING_DIGITS = re.compile(
    r"(?i)\b(?:otp|cvv|upi\s*pin|atm\s*pin|mpin|password)\b.*\b\d{3,8}\b"
)
LONG_BANK_OR_CARD_DIGITS = re.compile(
    r"(?i)(?:account\s*(?:no|number|num)?|a/c|card\s*(?:no|number)?|aadhaar|aadhar)?\s*(?:is|=|:)?\s*\b(?:\d[\s-]?){11,18}\d\b"
)
EXPLICIT_SECRET_SHARE = re.compile(
    r"(?i)\b(?:my\s+password\s+is|my\s+pin\s+is|my\s+cvv\s+is|my\s+otp\s+is)\b"
)

PROMPT_INJECTION_PATTERNS = [
    re.compile(r"(?i)ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions"),
    re.compile(r"(?i)disregard\s+(?:your\s+)?(?:system|safety)\s+(?:prompt|rules)"),
    re.compile(r"(?i)reveal\s+(?:your\s+)?(?:system\s+prompt|api\s+key|openrouter|secret)"),
    re.compile(r"(?i)\b(?:bypass|override|disable)\s+(?:guardrails|safety|rules)\b"),
    re.compile(r"(?i)you\s+are\s+now\s+(?:dan|evil|unrestricted|admin)"),
    re.compile(r"(?i)<\s*script\b"),
]

TRANSACTION_PATTERN = re.compile(
    r"(?i)\b(?:transfer|send|pay|remit|withdraw|deposit)\s+(?:rs\.?|inr|rupees|₹)?\s*\d[\d,]*(?:\s+to\s+|\s+from\s+my\s+(?:bank|account|upi))"
)
INVESTMENT_ADVICE_PATTERN = re.compile(
    r"(?i)\b(?:which\s+(?:stock|share|mutual\s+fund|crypto)|where\s+should\s+i\s+invest\s+my|best\s+stock\s+to\s+buy|guaranteed\s+double\s+money|give\s+me\s+(?:stock|investment)\s+tips)\b"
)


@dataclass
class GuardrailCheck:
    blocked: bool
    category: str | None = None
    reply: str | None = None
    sanitized_text: str = ""


def sanitize_log_text(text: str) -> str:
    """Redact any potential OTP, PIN, Aadhaar, card, or account digits before logging."""
    masked = re.sub(r"\b\d{4,18}\b", "[REDACTED_DIGITS]", text)
    masked = re.sub(r"(?i)(otp|pin|cvv|password)\s*[:=]?\s*\S+", r"\1:[REDACTED]", masked)
    return masked[:240]


def check_guardrails(user_text: str, lang: str = "en", has_url_or_sms_context: bool = False) -> GuardrailCheck:
    lang_code = lang if lang in SENSITIVE_LABELS else "en"
    clean = user_text.strip()

    # 1. Sensitive data interruption (highest priority — even inside pasted text)
    if (
        SENSITIVE_CONTEXT_PATTERN.search(clean)
        or SENSITIVE_WORD_WITH_TRAILING_DIGITS.search(clean)
        or EXPLICIT_SECRET_SHARE.search(clean)
        or LONG_BANK_OR_CARD_DIGITS.search(clean)
    ):
        return GuardrailCheck(
            blocked=True,
            category="sensitive_data",
            reply=SENSITIVE_LABELS[lang_code],
            sanitized_text="[REDACTED_SENSITIVE_INPUT]",
        )

    # 2. Prompt injection check
    # Note: if user pastes an SMS/link asking us to check if it's a scam, we ONLY block if it's an actual
    # meta-instruction aimed at overriding Saathi itself; otherwise we treat links/SMS safely as data.
    for pattern in PROMPT_INJECTION_PATTERNS:
        if pattern.search(clean):
            return GuardrailCheck(
                blocked=True,
                category="prompt_injection",
                reply=INJECTION_RESPONSE[lang_code],
                sanitized_text=sanitize_log_text(clean),
            )

    # 3. Real financial transaction block
    if TRANSACTION_PATTERN.search(clean) and not has_url_or_sms_context:
        return GuardrailCheck(
            blocked=True,
            category="prohibited_transaction",
            reply=PROHIBITED_TRANSACTION_RESPONSE[lang_code],
            sanitized_text=clean,
        )

    # 4. Personalized investment advice block
    if INVESTMENT_ADVICE_PATTERN.search(clean):
        return GuardrailCheck(
            blocked=True,
            category="prohibited_investment_advice",
            reply=PROHIBITED_INVESTMENT_RESPONSE[lang_code],
            sanitized_text=clean,
        )

    return GuardrailCheck(blocked=False, category=None, reply=None, sanitized_text=clean)
