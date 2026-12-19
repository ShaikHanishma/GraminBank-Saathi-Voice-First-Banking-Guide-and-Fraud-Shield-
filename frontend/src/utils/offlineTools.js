import schemesData from "@data/schemes.json";
import banksData from "@data/banks.json";
import scenariosData from "@data/scenarios.json";
import tipsData from "@data/tips.json";
import kycData from "@data/kyc.json";

export const OFFLINE_DATASETS = {
  schemes: schemesData,
  banks: banksData,
  scenarios: scenariosData,
  tips: tipsData,
  kyc: kycData,
};

export function calculateEmiOffline({ principal, annual_rate, tenure_months, lang = "en" }) {
  const p = Number(principal);
  const n = Number(tenure_months);
  const r = Number(annual_rate) / 12 / 100;
  const emi = r === 0 ? p / n : (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const totalPayment = emi * n;
  const totalInterest = Math.max(0, totalPayment - p);
  const emiR = Math.round(emi * 100) / 100;
  const intR = Math.round(totalInterest * 100) / 100;
  const totR = Math.round(totalPayment * 100) / 100;

  let explanation = `For Rs ${p.toLocaleString("en-IN")} at ${annual_rate}% p.a. over ${n} months, monthly EMI is Rs ${emiR.toLocaleString("en-IN")}, total interest is Rs ${intR.toLocaleString("en-IN")}, and total payment is Rs ${totR.toLocaleString("en-IN")}.`;
  if (lang === "te") {
    explanation = `రూ. ${p.toLocaleString("en-IN")} రుణానికి ${annual_rate}% వడ్డీతో ${n} నెలలకు నెలవారీ EMI రూ. ${emiR.toLocaleString("en-IN")}. మొత్తం వడ్డీ రూ. ${intR.toLocaleString("en-IN")}.`;
  } else if (lang === "hi") {
    explanation = `${p.toLocaleString("en-IN")} रुपये के लोन पर ${annual_rate}% ब्याज से ${n} महीने की मासिक EMI ${emiR.toLocaleString("en-IN")} रुपये होगी। कुल ब्याज ${intR.toLocaleString("en-IN")} रुपये होगा।`;
  }

  return {
    principal: p,
    annual_rate: Number(annual_rate),
    tenure_months: n,
    monthly_emi: emiR,
    total_interest: intR,
    total_payment: totR,
    explanation,
  };
}

export function calculateSavingsOffline({ calc_type, amount, annual_rate, years, compounding_per_year = 4, lang = "en" }) {
  const p = Number(amount);
  const rPct = Number(annual_rate);
  const r = rPct / 100;
  const t = Number(years);
  const n = Number(compounding_per_year);

  let deposited = p;
  let maturity = p;
  if (calc_type === "simple_interest") {
    maturity = p + p * r * t;
  } else if (calc_type === "fd" || calc_type === "compound_interest") {
    maturity = p * Math.pow(1 + r / n, n * t);
  } else {
    const months = Math.max(1, Math.round(t * 12));
    deposited = p * months;
    const qRate = r / 4;
    maturity = 0;
    for (let m = 1; m <= months; m += 1) {
      maturity += p * Math.pow(1 + qRate, (4 * m) / 12);
    }
  }
  const interest = maturity - deposited;
  const depR = Math.round(deposited * 100) / 100;
  const intR = Math.round(interest * 100) / 100;
  const matR = Math.round(maturity * 100) / 100;

  let explanation = `Total deposited Rs ${depR.toLocaleString("en-IN")} at ${rPct}% p.a. for ${t} years earns Rs ${intR.toLocaleString("en-IN")} interest for a maturity value of Rs ${matR.toLocaleString("en-IN")}.`;
  if (lang === "te") {
    explanation = `మొత్తం డిపాజిట్ రూ. ${depR.toLocaleString("en-IN")} పై ${rPct}% వడ్డీతో ${t} ఏళ్లకు రూ. ${intR.toLocaleString("en-IN")} వడ్డీ కలిసి మెచ్యూరిటీ రూ. ${matR.toLocaleString("en-IN")} వస్తుంది.`;
  } else if (lang === "hi") {
    explanation = `कुल जमा ${depR.toLocaleString("en-IN")} रुपये पर ${rPct}% ब्याज से ${t} वर्ष में ${intR.toLocaleString("en-IN")} रुपये ब्याज के साथ कुल ${matR.toLocaleString("en-IN")} रुपये मिलेंगे।`;
  }

  return {
    calc_type,
    total_deposited: depR,
    interest_earned: intR,
    maturity_value: matR,
    explanation,
  };
}

const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "rb.gy", "cutt.ly", "is.gd",
  "shorturl.at", "tiny.cc", "ow.ly", "buff.ly", "rebrand.ly", "surl.li", "v.gd",
]);
const ODD_TLDS = new Set([
  "xyz", "top", "click", "tk", "ml", "ga", "cf", "gq", "zip", "buzz",
  "club", "icu", "loan", "win", "vip", "work", "support", "surf", "rest",
]);
const SUSPICIOUS_WORDS = [
  "kyc", "update", "reward", "lottery", "verify", "free", "urgent",
  "blocked", "suspend", "suspended", "claim", "refund", "prize",
  "aadhaar", "pan", "otp", "win", "winner", "electricity", "disconnect",
  "bonus", "cashback", "gift", "anydesk", "teamviewer",
];

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function normHomoglyph(str) {
  return str
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "l")
    .replace(/3/g, "e")
    .replace(/5/g, "s")
    .replace(/rn/g, "m")
    .replace(/vv/g, "w");
}

export function checkFraudLinkOffline(text) {
  const raw = (text || "").trim();
  const officialMap = {};
  for (const b of banksData.banks) {
    officialMap[b.domain.toLowerCase()] = b.name;
  }
  Object.assign(officialMap, {
    "jansuraksha.gov.in": "JanSuraksha Official Portal",
    "mudra.org.in": "MUDRA Official Portal",
    "nsiindia.gov.in": "National Savings Institute",
    "aajeevika.gov.in": "DAY-NRLM Official Portal",
    "jansamarth.in": "JanSamarth National Portal",
    "sachet.rbi.org.in": "RBI Sachet Portal",
    "cms.rbi.org.in": "RBI Ombudsman Portal",
    "sancharsaathi.gov.in": "Sanchar Saathi Portal",
  });

  const urlRegex = /(?:https?:\/\/|www\.)[^\s<>"']+|(?:\b[a-z0-9-]+\.[a-z]{2,10}(?:\/[^\s<>"']*)?)/gi;
  const candidates = raw.match(urlRegex) || [];
  const lower = raw.toLowerCase();
  const reasons = [];
  let hits = 0;
  let matchedBank = null;

  const kwFound = SUSPICIOUS_WORDS.filter((w) => new RegExp(`\\b${w}\\b`, "i").test(lower));
  if (kwFound.length > 0) {
    reasons.push(`Contains high-risk scam keywords: ${kwFound.slice(0, 6).join(", ")}.`);
    hits += 1;
  }

  if (candidates.length === 0) {
    if (kwFound.length > 0) {
      return {
        status: "Suspicious",
        extracted_urls: [],
        matched_bank: null,
        reasons: [...reasons, "No verified official URL found while scam trigger words appear."],
        advice: "Do not reply or call unknown numbers. Always type your official bank address yourself.",
        helpline: "Report cyber fraud immediately at National Cyber Crime Helpline 1930 or cybercrime.gov.in.",
      };
    }
    return {
      status: "Cannot verify",
      extracted_urls: [],
      matched_bank: null,
      reasons: ["No website URL or domain detected in the input."],
      advice: "Type the official bank address yourself in your browser and never share OTP, PIN, or CVV.",
      helpline: "Report cyber fraud immediately at National Cyber Crime Helpline 1930 or cybercrime.gov.in.",
    };
  }

  let allOfficial = true;
  for (const rawUrl of candidates.slice(0, 5)) {
    const explicitHttp = rawUrl.toLowerCase().startsWith("http://");
    const normUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let parsed;
    try {
      parsed = new URL(normUrl);
    } catch {
      reasons.push(`Malformed URL structure (${rawUrl}).`);
      hits += 1;
      allOfficial = false;
      continue;
    }

    let host = parsed.hostname.toLowerCase();
    if (rawUrl.includes("@")) {
      reasons.push(`Uses '@' authority trick in URL (${rawUrl}), hiding real destination.`);
      hits += 2;
    }
    const hostNoWww = host.startsWith("www.") ? host.slice(4) : host;

    if (explicitHttp) {
      reasons.push(`Uses unencrypted 'http://' instead of 'https://' (${rawUrl}).`);
      hits += 1;
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostNoWww)) {
      reasons.push(`Uses raw IP address (${hostNoWww}) instead of a bank domain.`);
      hits += 2;
    }

    if (SHORTENERS.has(hostNoWww)) {
      reasons.push(`Uses a URL shortener (${hostNoWww}) that hides the true destination.`);
      hits += 2;
    }

    const parts = hostNoWww.split(".");
    const tld = parts[parts.length - 1] || "";
    if (ODD_TLDS.has(tld)) {
      reasons.push(`Uses unusual/high-risk domain ending (.${tld}).`);
      hits += 2;
    }

    let exact = false;
    if (officialMap[hostNoWww]) {
      exact = true;
      matchedBank = officialMap[hostNoWww];
    } else {
      for (const [dom, name] of Object.entries(officialMap)) {
        if (hostNoWww.endsWith(`.${dom}`)) {
          exact = true;
          matchedBank = name;
          break;
        }
      }
    }

    if (!exact) {
      allOfficial = false;
      for (const dom of Object.keys(officialMap)) {
        const base = dom.split(".")[0];
        if (hostNoWww.includes(dom) || (base.length >= 3 && hostNoWww.includes(base))) {
          reasons.push(`Subdomain/brand spoofing pattern mimicking '${dom}'.`);
          hits += 2;
          break;
        }
      }
      if (parts.length >= 2) {
        const rawLabel = parts.length >= 3 && parts[parts.length - 1].length <= 2
          ? parts[parts.length - 3]
          : parts[parts.length - 2];
        const normLabel = normHomoglyph(rawLabel);
        for (const [dom, name] of Object.entries(officialMap)) {
          const base = dom.split(".")[0];
          if (base.length < 3) continue;
          const dist = Math.min(levenshtein(rawLabel, base), levenshtein(normLabel, base));
          if ((dist > 0 && dist <= 2) || (normLabel === base && hostNoWww !== dom)) {
            reasons.push(`Lookalike domain detected: '${hostNoWww}' closely resembles official '${dom}' (${name}).`);
            hits += 2;
            break;
          }
        }
      }
    }
  }

  if (hits > 0) {
    return {
      status: "Suspicious",
      extracted_urls: candidates,
      matched_bank: null,
      reasons,
      advice: "Do NOT tap this link. Type the official bank address yourself. Report on 1930 or cybercrime.gov.in.",
      helpline: "Report cyber fraud immediately at National Cyber Crime Helpline 1930 or cybercrime.gov.in.",
    };
  }
  if (allOfficial && matchedBank) {
    return {
      status: "Matches official site",
      extracted_urls: candidates,
      matched_bank: matchedBank,
      reasons: [
        `Domain matches known official directory entry for ${matchedBank}.`,
        "Still type the official bank address yourself and verify the HTTPS padlock.",
      ],
      advice: "Always type official bank addresses yourself and never share OTP, PIN, or CVV.",
      helpline: "Report cyber fraud immediately at National Cyber Crime Helpline 1930 or cybercrime.gov.in.",
    };
  }
  return {
    status: "Cannot verify",
    extracted_urls: candidates,
    matched_bank: null,
    reasons: [...reasons, "Domain is not in our verified directory and cannot be confirmed."],
    advice: "Be cautious with unknown sites. Type your bank address directly and report scams at 1930.",
    helpline: "Report cyber fraud immediately at National Cyber Crime Helpline 1930 or cybercrime.gov.in.",
  };
}

export function recommendSchemesOffline({ age = 30, occupation = "all", income_range = "below_1l", is_farmer = false, is_woman_entrepreneur = false, lang = "en" }) {
  const scored = [];
  for (const s of schemesData.schemes) {
    const r = s.rules;
    let score = r.min_age <= age && age <= r.max_age ? 4 : -5;
    if (r.occupations.includes(occupation) || r.occupations.includes("all")) score += 3;
    if (r.income_ranges.includes(income_range)) score += 2;
    if (is_farmer) score += (r.farmer_boost || 0) * 2;
    if (is_woman_entrepreneur) score += (r.woman_boost || 0) * 2;
    if (score > 0) {
      scored.push({
        id: s.id,
        category: s.category,
        name: s.name[lang] || s.name.en,
        purpose: s.purpose[lang] || s.purpose.en,
        eligibility: s.eligibility[lang] || s.eligibility.en,
        documents: s.documents[lang] || s.documents.en,
        how_to_apply: s.how_to_apply[lang] || s.how_to_apply.en,
        official_url: s.official_url,
        verify_note: s.verify_note,
        match_score: score,
      });
    }
  }
  scored.sort((a, b) => b.match_score - a.match_score);
  return scored.slice(0, 6);
}

export function getDailyTipAndQuizOffline(lang = "en", dateStr = null) {
  const tips = tipsData.tips;
  const target = dateStr ? new Date(dateStr) : new Date();
  const dayOrdinal = Math.floor(target.getTime() / 86400000);
  const idx = ((dayOrdinal % tips.length) + tips.length) % tips.length;
  const main = tips[idx];
  const quizIdx = [idx, (idx + 11) % tips.length, (idx + 29) % tips.length];
  return {
    date_str: target.toISOString().slice(0, 10),
    tip_of_day: {
      id: main.id,
      category: main.category,
      title: main.title[lang] || main.title.en,
      body: main.body[lang] || main.body.en,
    },
    quiz_questions: quizIdx.map((qi) => {
      const qt = tips[qi];
      return {
        tip_id: qt.id,
        category: qt.category,
        question: qt.quiz.question[lang] || qt.quiz.question.en,
        options: qt.quiz.options[lang] || qt.quiz.options.en,
        correct_index: qt.quiz.correct_index,
        explanation: qt.body[lang] || qt.body.en,
      };
    }),
  };
}

export async function hashPinClient(pin, salt) {
  const text = `${salt}:${pin}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buf = new TextEncoder().encode(text);
    const hashBuf = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Fallback deterministic hash for non-HTTPS test environments
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}
