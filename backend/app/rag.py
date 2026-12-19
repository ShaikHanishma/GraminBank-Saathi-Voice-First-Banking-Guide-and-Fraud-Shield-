"""Local TF-IDF RAG index over GraminBank Saathi datasets using scikit-learn."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.config import get_settings


@dataclass
class KnowledgeDoc:
    doc_id: str
    source: str
    category: str
    title: str
    text_en: str
    text_te: str
    text_hi: str
    combined_search_text: str


class LocalTfidfRAG:
    """In-memory TF-IDF knowledge retriever over /data JSON files."""

    def __init__(self, data_dir: Path | None = None) -> None:
        self.data_dir = data_dir or get_settings().data_dir
        self.docs: list[KnowledgeDoc] = []
        # Preserves Telugu and Devanagari combining characters accurately
        self.vectorizer = TfidfVectorizer(
            token_pattern=r"[^\s.,!?;:\"'()\[\]{}<>/\\|@#$%^&*_+=~`]+",
            lowercase=True,
            ngram_range=(1, 2),
        )
        self.matrix: Any = None
        self._build_index()

    def _build_index(self) -> None:
        docs: list[KnowledgeDoc] = []

        # 1. Schemes
        schemes_raw = json.loads((self.data_dir / "schemes.json").read_text(encoding="utf-8"))["schemes"]
        for s in schemes_raw:
            en_txt = f"{s['name']['en']}. {s['purpose']['en']} Eligibility: {s['eligibility']['en']} How to apply: {s['how_to_apply']['en']}"
            te_txt = f"{s['name']['te']}. {s['purpose']['te']} {s['eligibility']['te']}"
            hi_txt = f"{s['name']['hi']}. {s['purpose']['hi']} {s['eligibility']['hi']}"
            docs.append(
                KnowledgeDoc(
                    doc_id=f"scheme:{s['id']}",
                    source=f"schemes.json#{s['id']}",
                    category="scheme",
                    title=s["name"]["en"],
                    text_en=en_txt,
                    text_te=te_txt,
                    text_hi=hi_txt,
                    combined_search_text=f"{en_txt} {te_txt} {hi_txt} {s['id']} scheme yojana loan insurance",
                )
            )

        # 2. Banks
        banks_raw = json.loads((self.data_dir / "banks.json").read_text(encoding="utf-8"))["banks"]
        for b in banks_raw:
            txt = f"{b['name']} ({b['short_code']}) - category {b['category']}, official domain {b['domain']}, official URL {b['official_url']}. {b['helpline_note']}"
            docs.append(
                KnowledgeDoc(
                    doc_id=f"bank:{b['id']}",
                    source=f"banks.json#{b['id']}",
                    category="bank",
                    title=b["name"],
                    text_en=txt,
                    text_te=txt,
                    text_hi=txt,
                    combined_search_text=f"{txt} bank official website directory",
                )
            )

        # 3. KYC
        kyc_raw = json.loads((self.data_dir / "kyc.json").read_text(encoding="utf-8"))["services"]
        for k in kyc_raw:
            items_en = "; ".join(item["label"]["en"] for item in k["items"])
            items_te = "; ".join(item["label"]["te"] for item in k["items"])
            items_hi = "; ".join(item["label"]["hi"] for item in k["items"])
            docs.append(
                KnowledgeDoc(
                    doc_id=f"kyc:{k['id']}",
                    source=f"kyc.json#{k['id']}",
                    category="kyc",
                    title=k["name"]["en"],
                    text_en=f"{k['name']['en']}: {k['summary']['en']} Documents: {items_en}. {k['safety_note']['en']}",
                    text_te=f"{k['name']['te']}: {k['summary']['te']} {items_te}",
                    text_hi=f"{k['name']['hi']}: {k['summary']['hi']} {items_hi}",
                    combined_search_text=f"kyc documents checklist {k['name']['en']} {k['name']['te']} {k['name']['hi']} {items_en} {items_te} {items_hi}",
                )
            )

        # 4. Scam Scenarios
        scen_raw = json.loads((self.data_dir / "scenarios.json").read_text(encoding="utf-8"))
        for sc in scen_raw["scenarios"]:
            en_txt = f"{sc['title']['en']}: {sc['prompt']['en']} Advice: {sc['explanation']['en']}"
            te_txt = f"{sc['title']['te']}: {sc['explanation']['te']}"
            hi_txt = f"{sc['title']['hi']}: {sc['explanation']['hi']}"
            docs.append(
                KnowledgeDoc(
                    doc_id=f"scam:{sc['id']}",
                    source=f"scenarios.json#{sc['id']}",
                    category="security",
                    title=sc["title"]["en"],
                    text_en=en_txt,
                    text_te=te_txt,
                    text_hi=hi_txt,
                    combined_search_text=f"scam fraud security {sc['topic']} {en_txt} {te_txt} {hi_txt}",
                )
            )

        # 5. Tips (66 banking literacy items)
        tips_raw = json.loads((self.data_dir / "tips.json").read_text(encoding="utf-8"))["tips"]
        for t in tips_raw:
            en_txt = f"{t['title']['en']}: {t['body']['en']}"
            te_txt = f"{t['title']['te']}: {t['body']['te']}"
            hi_txt = f"{t['title']['hi']}: {t['body']['hi']}"
            docs.append(
                KnowledgeDoc(
                    doc_id=f"tip:{t['id']}",
                    source=f"tips.json#{t['id']}",
                    category=t["category"],
                    title=t["title"]["en"],
                    text_en=en_txt,
                    text_te=te_txt,
                    text_hi=hi_txt,
                    combined_search_text=f"{t['category']} {en_txt} {te_txt} {hi_txt}",
                )
            )

        # 6. Core platform & RBI Account Aggregator reference docs
        docs.append(
            KnowledgeDoc(
                doc_id="ref:rbi_aa",
                source="about#rbi-account-aggregator",
                category="regulation",
                title="RBI Account Aggregator (AA) Framework",
                text_en=(
                    "Real multi-bank account linking in India requires RBI's Account Aggregator (AA) framework "
                    "with explicit, time-bound, revocable user consent between FIPs and FIUs. "
                    "GraminBank Saathi uses demo sample data only and is not connected to any bank."
                ),
                text_te=(
                    "భారతదేశంలో నిజమైన మల్టీ-బ్యాంక్ ఖాతాల అనుసంధానానికి RBI అకౌంట్ అగ్రిగేటర్ (AA) విధానం మరియు వినియోగదారు అనుమతి అవసరం."
                ),
                text_hi=(
                    "भारत में असली मल्टी-बैंक अकाउंट लिंकिंग के लिए RBI के अकाउंट एग्रीगेटर (AA) ढांचे और स्पष्ट उपयोगकर्ता सहमति की आवश्यकता होती है।"
                ),
                combined_search_text="account aggregator rbi multi bank linking consent fip fiu demo dashboard",
            )
        )
        docs.append(
            KnowledgeDoc(
                doc_id="ref:cyber_1930",
                source="safety#helpline-1930",
                category="safety",
                title="National Cyber Crime Helpline 1930",
                text_en=(
                    "For any online banking fraud, phishing link, UPI scam, or OTP theft, dial 1930 immediately "
                    "and file a complaint at cybercrime.gov.in. Golden Rule: no bank ever asks for OTP, PIN, CVV, or password."
                ),
                text_te="ఆన్‌లైన్ బ్యాంకింగ్ మోసం జరిగితే వెంటనే 1930 కు కాల్ చేసి cybercrime.gov.in లో ఫిర్యాదు చేయండి.",
                text_hi="ऑनलाइन बैंकिंग धोखाधड़ी होने पर तुरंत 1930 पर कॉल करें और cybercrime.gov.in पर शिकायत दर्ज करें।",
                combined_search_text="1930 cybercrime cyber crime helpline report fraud complaint golden hour",
            )
        )

        self.docs = docs
        corpus = [d.combined_search_text for d in docs]
        self.matrix = self.vectorizer.fit_transform(corpus)

    def search(self, query: str, lang: str = "en", top_k: int = 4) -> list[dict[str, Any]]:
        if not query.strip() or self.matrix is None:
            return []
        q_vec = self.vectorizer.transform([query])
        scores = cosine_similarity(q_vec, self.matrix).flatten()
        ranked_indices = scores.argsort()[::-1][:top_k]
        results: list[dict[str, Any]] = []
        for idx in ranked_indices:
            score = float(scores[idx])
            if score <= 0.01:
                continue
            doc = self.docs[int(idx)]
            localized_text = doc.text_te if lang == "te" else doc.text_hi if lang == "hi" else doc.text_en
            results.append(
                {
                    "doc_id": doc.doc_id,
                    "source": doc.source,
                    "category": doc.category,
                    "title": doc.title,
                    "snippet": localized_text,
                    "score": round(score, 4),
                }
            )
        return results


_RAG_INSTANCE: LocalTfidfRAG | None = None


def get_rag() -> LocalTfidfRAG:
    global _RAG_INSTANCE
    if _RAG_INSTANCE is None:
        _RAG_INSTANCE = LocalTfidfRAG()
    return _RAG_INSTANCE
