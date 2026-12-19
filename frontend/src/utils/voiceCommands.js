export function parseModeChoice(transcript) {
  const t = (transcript || "").toLowerCase().trim();
  if (!t) return null;
  if (
    /\bvoice\b/.test(t) ||
    t.includes("speak") ||
    t.includes("వాయిస్") ||
    t.includes("మాట్లాడు") ||
    t.includes("वॉयस") ||
    t.includes("आवाज़") ||
    t.includes("बोलकर")
  ) {
    return "voice";
  }
  if (
    /\btext\b/.test(t) ||
    t.includes("type") ||
    t.includes("టెక్స్ట్") ||
    t.includes("టైప్") ||
    t.includes("टेक्स्ट") ||
    t.includes("टाइप")
  ) {
    return "text";
  }
  return null;
}

export function routeVoiceCommand(transcript) {
  const raw = (transcript || "").trim();
  const t = raw.toLowerCase();
  if (!t) return { type: "noop" };

  // Global control commands
  if (/^(stop|quiet|silence|mute)\b/.test(t) || t.includes("ఆపు") || t.includes("ఆపండి") || t.includes("रोको") || t.includes("रुक")) {
    return { type: "stop" };
  }
  if (/^(repeat|say again|read again)\b/.test(t) || t.includes("మళ్ళీ చెప్పు") || t.includes("दोबारा बोल")) {
    return { type: "repeat" };
  }
  if (/^(back|go back|previous)\b/.test(t) || t.includes("వెనక్కి") || t.includes("पीछे")) {
    return { type: "back" };
  }
  if (/\b(go home|open home|home screen|^home$)\b/.test(t) || t.includes("హోమ్") || t.includes("होम")) {
    return { type: "navigate", target: "home", confirmRequired: false };
  }

  // Confirmations
  if (/^(yes|confirm|continue|ok|okay|proceed|हाँ|అవును)\b/.test(t)) {
    return { type: "confirm_yes" };
  }
  if (/^(no|cancel|abort|వద్దు|नहीं|रद्द)\b/.test(t)) {
    return { type: "confirm_no" };
  }

  // Mode toggles
  if (t.includes("switch to text") || t.includes("text mode") || t.includes("టెక్స్ట్ మోడ్") || t.includes("टेक्स्ट मोड")) {
    return { type: "set_mode", mode: "text", confirmRequired: true };
  }
  if (t.includes("switch to voice") || t.includes("voice mode") || t.includes("వాయిస్ మోడ్") || t.includes("वॉयस मोड")) {
    return { type: "set_mode", mode: "voice", confirmRequired: false };
  }

  // Language switches
  if (t.includes("telugu") || t.includes("తెలుగు")) {
    return { type: "set_lang", lang: "te" };
  }
  if (t.includes("hindi") || t.includes("हिन्दी") || t.includes("हिंदी")) {
    return { type: "set_lang", lang: "hi" };
  }
  if (t.includes("english") || t.includes("ఇంగ్లీష్") || t.includes("अंग्रेजी")) {
    return { type: "set_lang", lang: "en" };
  }

  // Feature navigation commands
  if (t.includes("scheme") || t.includes("yojana") || t.includes("పథక") || t.includes("योजना")) {
    return { type: "navigate", target: "schemes", confirmRequired: true };
  }
  if (t.includes("calculate emi") || t.includes("emi") || t.includes("calculator") || t.includes("fd") || t.includes("rd") || t.includes("interest") || t.includes("ఈఎంఐ") || t.includes("ईएमआई")) {
    const sub = /\bfd\b/.test(t) ? "fd" : /\brd\b/.test(t) ? "rd" : "emi";
    return { type: "navigate", target: "calculators", param: sub, confirmRequired: true };
  }
  if (t.includes("check this link") || t.includes("fraud") || t.includes("link check") || t.includes("phishing") || t.includes("లింక్") || t.includes("लिंक")) {
    return { type: "navigate", target: "fraud", confirmRequired: true };
  }
  if (t.includes("scam practice") || t.includes("scam rehearsal") || t.includes("security desk") || t.includes("మోసాల") || t.includes("स्कैम")) {
    return { type: "navigate", target: "security", confirmRequired: true };
  }
  if (t.includes("today's tip") || t.includes("todays tip") || t.includes("daily tip") || t.includes("quiz") || t.includes("నేటి చిట్కా") || t.includes("आज की टिप")) {
    return { type: "navigate", target: "tips", autoRead: true, confirmRequired: true };
  }
  if (t.includes("kyc") || t.includes("documents") || t.includes("పత్రాల") || t.includes("दस्तावेज़")) {
    return { type: "navigate", target: "kyc", confirmRequired: true };
  }
  if (t.includes("bank directory") || t.includes("banks") || t.includes("official bank") || t.includes("బ్యాంక్") || t.includes("बैंक सूची")) {
    return { type: "navigate", target: "banks", confirmRequired: true };
  }
  if (t.includes("dashboard") || t.includes("demo bank") || t.includes("accounts")) {
    return { type: "navigate", target: "dashboard", confirmRequired: true };
  }
  if (t.includes("about") || t.includes("account aggregator")) {
    return { type: "navigate", target: "about", confirmRequired: false };
  }
  if (t.includes("help") || t.includes("how to use")) {
    return { type: "open_help" };
  }
  if (t.includes("ask saathi") || t.includes("open chat") || t.includes("chatbot")) {
    return { type: "navigate", target: "chat", confirmRequired: false };
  }

  return { type: "ask_agent", query: raw };
}
