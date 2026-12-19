import React, { useState } from "react";
import { HelpCircle, Volume2, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { idbSet } from "../utils/indexedDb";

const GUIDE_STEPS = {
  en: [
    {
      title: "1. Voice Mode or Text Mode Anytime",
      body: "Use the top bar toggle to switch between hands-free Voice Mode and quiet Text Mode without losing your screen.",
    },
    {
      title: "2. Find Schemes & Calculate Fairly",
      body: "Use Scheme Finder to match government schemes like PMJDY, KCC, and MUDRA, and Calculators for plain-language EMI, FD, and RD math.",
    },
    {
      title: "3. Check Links & Rehearse Scam Defense",
      body: "Paste suspicious SMS links into Fraud Check and practice resisting fake KYC or OTP calls on the Security Desk. Remember Helpline 1930!",
    },
    {
      title: "4. Works Offline & Protects Your Privacy",
      body: "Schemes, calculators, tips, KYC checklists, and the bank directory work offline. This is a learning prototype — never share real OTPs or PINs.",
    },
  ],
  te: [
    {
      title: "1. ఎప్పుడైనా వాయిస్ లేదా టెక్స్ట్ మోడ్",
      body: "పైన ఉన్న బటన్ ద్వారా మీరు ఉన్న పేజీని కోల్పోకుండా వాయిస్ మోడ్ మరియు టెక్స్ట్ మోడ్ మధ్య మారవచ్చు.",
    },
    {
      title: "2. ప్రభుత్వ పథకాలు & లెక్కలు",
      body: "PMJDY, KCC, ముద్రా పథకాలు కనుగొనండి మరియు EMI, FD, RD లెక్కలను సులభంగా తెలుసుకోండి.",
    },
    {
      title: "3. లింక్ తనిఖీ & మోసాల సాధన",
      body: "అనుమానాస్పద SMS లింకులను తనిఖీ చేయండి మరియు భద్రతా డెస్క్‌లో నకిలీ కాల్స్‌ను ఎలా ఎదుర్కోవాలో సాధన చేయండి. హెల్ప్‌లైన్ 1930 గుర్తుంచుకోండి!",
    },
    {
      title: "4. ఆఫ్‌లైన్ సదుపాయం & గోప్యత",
      body: "ఇది అభ్యాస నమూనా మాత్రమే — ఆఫ్‌లైన్‌లోనూ పనిచేస్తుంది. నిజమైన OTP లేదా PIN ఎప్పుడూ చెప్పకండి.",
    },
  ],
  hi: [
    {
      title: "1. कभी भी वॉयस या टेक्स्ट मोड बदलें",
      body: "ऊपर दिए बटन से आप बिना अपना पेज छोड़े वॉयस मोड और टेक्स्ट मोड के बीच स्विच कर सकते हैं।",
    },
    {
      title: "2. सरकारी योजनाएं और आसान गणना",
      body: "PMJDY, KCC, मुद्रा जैसी योजनाएं खोजें और EMI, FD, RD की सरल गणना करें।",
    },
    {
      title: "3. लिंक जांच और स्कैम अभ्यास",
      body: "संदिग्ध लिंक की जांच करें और सुरक्षा डेस्क पर फर्जी कॉल से बचने का अभ्यास करें। हेल्पलाइन 1930 याद रखें!",
    },
    {
      title: "4. ऑफ़लाइन उपयोग और पूर्ण सुरक्षा",
      body: "यह सीखने का प्रोटोटाइप है और बिना इंटरनेट भी चलता है। कभी भी असली OTP या PIN साझा न करें।",
    },
  ],
};

const SCREEN_HELP = {
  home: {
    en: "Tap any large card to open Schemes, Calculators, Fraud Check, Security Desk, Daily Tips, or Ask Saathi. In Voice Mode, say things like 'open scheme finder' or 'calculate EMI'.",
    te: "పథకాలు, క్యాలిక్యులేటర్లు, లింక్ తనిఖీ, భద్రతా డెస్క్ లేదా సాథీని అడగండి కార్డులపై నొక్కండి.",
    hi: "योजनाएं, कैलकुलेटर, लिंक जांच, सुरक्षा डेस्क या साथी चैट खोलने के लिए किसी भी बड़े कार्ड पर टैप करें।",
  },
  schemes: {
    en: "Enter your age, occupation, income range, and whether you are a farmer or woman entrepreneur to see matching schemes. Always verify final terms on official sites.",
    te: "మీ వయస్సు, వృత్తి మరియు ఆదాయ వివరాలు ఇచ్చి మీకు సరిపోయే పథకాలు చూడండి.",
    hi: "अपनी आयु, व्यवसाय और आय चुनें और अपने लिए उपयुक्त सरकारी योजनाएं देखें।",
  },
  calculators: {
    en: "Choose Loan EMI, FD, RD, Simple or Compound Interest, type amount/rate/duration, and tap Calculate to read a plain-language explanation.",
    te: "రుణ EMI, FD, RD లలో ఒకదానిని ఎంచుకుని సంఖ్యలు నమోదు చేసి లెక్కించండి.",
    hi: "लोन EMI, FD, RD या ब्याज चुनें और सरल भाषा में परिणाम देखने के लिए गणना करें।",
  },
  kyc: {
    en: "Pick Savings Account, Loan, or KYC Update and tick off documents privately on your device before going to the bank.",
    te: "బ్యాంకుకు వెళ్ళే ముందు మీకు అవసరమైన KYC పత్రాలను టిక్ చేసుకోండి.",
    hi: "बैंक जाने से पहले बचत खाता, लोन या री-केवाईसी के जरूरी कागजात पर निशान लगाएं।",
  },
  banks: {
    en: "Search Indian public, private, small finance, RRB, and regulator portals. Tapping any website warns you before leaving the app.",
    te: "అధికారిక బ్యాంకు వెబ్‌సైట్లను వెతకండి. బయటి లింక్ తెరిచే ముందు హెచ్చరిక కనిపిస్తుంది.",
    hi: "आधिकारिक बैंक और नियामक वेबसाइट खोजें। बाहर जाने से पहले सुरक्षा चेतावनी दिखेगी।",
  },
  fraud: {
    en: "Paste any suspicious URL or SMS message to check for lookalike spelling, URL shorteners, IP links, missing HTTPS, and scam keywords.",
    te: "అనుమానాస్పద లింక్ లేదా SMS ఇక్కడ పేస్ట్ చేసి భద్రతను తనిఖీ చేయండి.",
    hi: "संदिग्ध लिंक या SMS यहां पेस्ट करके नकली डोमेन, शॉर्ट लिंक और फ्रॉड संकेतों की जांच करें।",
  },
  security: {
    en: "Read or listen to a scam scenario, choose Share, Ignore, or Report, and practice speaking 'I will call my bank myself' out loud.",
    te: "మోసపూరిత కాల్ లేదా SMS చదివి Share, Ignore లేదా Report ఎంచుకుని సాధన చేయండి.",
    hi: "स्कैम परिस्थिति पढ़ें, सही प्रतिक्रिया चुनें और जोर से बोलकर सुरक्षा वाक्य का अभ्यास करें।",
  },
  tips: {
    en: "Read today's banking tip and answer the 3-question quiz. Any missed topic is remembered so Saathi helps you revise it.",
    te: "నేటి బ్యాంకింగ్ చిట్కా చదివి 3 ప్రశ్నల క్విజ్ రాయండి.",
    hi: "आज की बैंकिंग टिप पढ़ें और 3 प्रश्नों का क्विज़ हल करें।",
  },
  chat: {
    en: "Ask Saathi in English, Telugu, or Hindi. Watch live tool steps stream in real time along with the exact tools and sources used.",
    te: "ఇంగ్లీష్, తెలుగు లేదా హిందీలో సాథీని ప్రశ్నలు అడగండి.",
    hi: "अंग्रेजी, तेलुगु या हिंदी में साथी से सवाल पूछें और लाइव टूल चरण देखें।",
  },
  dashboard: {
    en: "This is a DEMO view with sample accounts and transactions only—not connected to any real bank.",
    te: "ఇది కేవలం నమూనా డేటాతో డెమో మాత్రమే, ఏ నిజమైన బ్యాంకుతోనూ కలపబడలేదు.",
    hi: "यह केवल सैंपल डेटा वाला डेमो दृश्य है—किसी असली बैंक से जुड़ा नहीं है।",
  },
  about: {
    en: "Read how real multi-bank linking works in India via RBI's Account Aggregator framework, plus AI provider and safety details.",
    te: "RBI అకౌంట్ అగ్రిగేటర్ విధానం మరియు యాప్ భద్రతా వివరాలను ఇక్కడ చూడండి.",
    hi: "RBI अकाउंट एग्रीगेटर ढांचे और ऐप के सुरक्षा नियमों के बारे में पढ़ें।",
  },
};

export function WalkthroughModal() {
  const { guideOpen, setGuideOpen, lang, t, speak } = useApp();
  const [stepIdx, setStepIdx] = useState(0);

  if (!guideOpen) return null;
  const steps = GUIDE_STEPS[lang] || GUIDE_STEPS.en;
  const current = steps[stepIdx];

  const closeTour = () => {
    idbSet("guide_seen", true);
    setGuideOpen(false);
    setStepIdx(0);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
    >
      <div className="w-full max-w-lg bg-white rounded-3xl border-2 border-forest-700 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-4">
          <span className="text-sm font-bold uppercase tracking-wide text-forest-700">
            {stepIdx + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={closeTour}
            className="touch-target px-3 rounded-xl text-slate-700 hover:bg-slate-100 font-semibold"
          >
            {t.guide_skip}
          </button>
        </div>

        <h2 id="guide-title" className="text-2xl font-extrabold text-forest-900 mb-3">
          {current.title}
        </h2>
        <p className="text-base text-slate-800 leading-relaxed mb-6">{current.body}</p>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => speak(`${current.title}. ${current.body}`, { force: true })}
            className="touch-target px-4 rounded-xl border border-forest-700/30 bg-forest-50 text-forest-900 font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            <span>Listen</span>
          </button>

          {stepIdx < steps.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIdx((i) => i + 1)}
              className="touch-target px-6 rounded-xl bg-forest-700 text-white font-bold text-base"
            >
              {t.guide_next}
            </button>
          ) : (
            <button
              type="button"
              onClick={closeTour}
              className="touch-target px-6 rounded-xl bg-forest-700 text-white font-bold text-base"
            >
              {t.guide_done}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function HelpDrawer() {
  const { helpOpen, setHelpOpen, route, lang, t, speak, setGuideOpen } = useApp();
  if (!helpOpen) return null;
  const desc = (SCREEN_HELP[route] || SCREEN_HELP.home)[lang] || SCREEN_HELP.home.en;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl border-2 border-forest-700 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h2 id="help-modal-title" className="text-xl font-extrabold text-forest-900 flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-forest-700" />
            <span>{t.how_to_use}</span>
          </h2>
          <button
            type="button"
            onClick={() => setHelpOpen(false)}
            aria-label="Close help"
            className="touch-target rounded-xl hover:bg-slate-100 flex items-center justify-center"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <p className="text-base text-slate-800 leading-relaxed mb-5">{desc}</p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => speak(desc, { force: true })}
            className="touch-target px-4 rounded-xl bg-forest-700 text-white font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            <span>Listen</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setHelpOpen(false);
              setGuideOpen(true);
            }}
            className="touch-target px-4 rounded-xl border border-slate-300 text-slate-900 font-semibold"
          >
            Replay Full Tour
          </button>
        </div>
      </div>
    </div>
  );
}
