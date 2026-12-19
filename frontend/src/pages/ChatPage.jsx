import React, { useEffect, useRef, useState } from "react";
import { Bot, Cpu, FileText, Mic, Send, ShieldAlert, Sparkles, Volume2 } from "lucide-react";
import { API_BASE, useApp } from "../context/AppContext";
import { checkFraudLinkOffline } from "../utils/offlineTools";

const SUGGESTED_PROMPTS = {
  en: [
    "Which scheme fits a woman entrepreneur?",
    "Calculate EMI for 1 lakh at 10% for 24 months",
    "Check link http://bit.ly/sbi-kyc-update",
    "What documents are needed for KYC update?",
    "Explain Repo Rate and CRR simply",
  ],
  te: [
    "రైతులకు ఏ పథకం బాగుంటుంది?",
    "1 లక్ష రుణానికి 10% వడ్డీతో 24 నెలల EMI ఎంత?",
    "ఈ లింక్ http://bit.ly/sbi-kyc-update తనిఖీ చేయి",
    "నేటి చిట్కా చదువు",
  ],
  hi: [
    "किसान के लिए सबसे अच्छी योजना कौन-सी है?",
    "1 लाख लोन पर 10% ब्याज से 24 महीने की EMI क्या होगी?",
    "इस लिंक http://bit.ly/sbi-kyc-update की जांच करें",
    "आज की टिप बताएं",
  ],
};

export function ChatPage() {
  const {
    t,
    lang,
    mode,
    isOnline,
    speak,
    startListening,
    queuedChatPrompt,
    setQueuedChatPrompt,
    setSensitiveAlert,
  } = useApp();

  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text:
        lang === "te"
          ? "నమస్తే! నేను సాథీ AI. పథకాలు, EMI, KYC, బ్యాంకు వెబ్‌సైట్లు లేదా అనుమానాస్పద లింకుల గురించి అడగండి."
          : lang === "hi"
          ? "नमस्ते! मैं साथी AI हूँ। योजनाओं, EMI, KYC, बैंक वेबसाइट या संदिग्ध लिंक के बारे में पूछें।"
          : "Namaste! I am Saathi AI. Ask me about government schemes, EMI/FD/RD math, KYC documents, official banks, or paste any suspicious SMS link.",
      tools_used: [],
      sources: [],
      provider: "saathi",
    },
  ]);
  const [input, setInput] = useState("");
  const [streamingSteps, setStreamingSteps] = useState([]);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingSteps]);

  const sendMessage = async (textOverride = null) => {
    const query = (textOverride !== null ? textOverride : input).trim();
    if (!query || sending) return;
    if (textOverride === null) setInput("");

    // Client-side instant guardrail warning if OTP/PIN typed
    if (/\b(?:otp|pin|cvv|password)\b.*\b\d{3,8}\b/i.test(query)) {
      const warn = "STOP! Never share your OTP, PIN, CVV, or password here or with anyone!";
      setSensitiveAlert(warn);
      setMessages((prev) => [
        ...prev,
        { role: "user", text: "[REDACTED SENSITIVE DIGITS]" },
        { role: "assistant", text: warn, tools_used: ["guardrails"], sources: ["safety:guardrails"], provider: "guardrails" },
      ]);
      speak(warn, { force: mode === "voice" });
      return;
    }

    setMessages((prev) => [...prev, { role: "user", text: query }]);
    setStreamingSteps([]);
    setSending(true);

    if (!isOnline) {
      // Offline resilient fallback for link checks & guidance
      const offFraud = checkFraudLinkOffline(query);
      const reply = query.includes(".") || query.toLowerCase().includes("http")
        ? `Offline Link Check — Status: ${offFraud.status}. ${offFraud.reasons.join(" ")} ${offFraud.advice}`
        : "You are offline right now. Live AI chat needs internet, but Schemes, Calculators, KYC, Bank Directory, Fraud Link Checker, Security Desk, and Daily Tips work offline from the menu!";
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: reply,
          tools_used: query.includes(".") ? ["fraud_link_checker (offline)"] : ["offline_guide"],
          sources: ["local-indexeddb"],
          provider: "offline",
        },
      ]);
      setSending(false);
      return;
    }

    try {
      const resp = await fetch(`${API_BASE}/api/agent/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: query, lang, use_llm: true }),
      });

      if (!resp.ok || !resp.body) {
        throw new Error(`HTTP ${resp.status}`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalPayload = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split(/\r?\n\r?\n/);
        buffer = chunks.pop() || "";

        for (const block of chunks) {
          let evtType = "message";
          let dataLine = "";
          for (const line of block.split(/\r?\n/)) {
            if (line.startsWith("event:")) evtType = line.slice(6).trim();
            if (line.startsWith("data:")) dataLine += line.slice(5).trim();
          }
          if (!dataLine) continue;
          try {
            const parsed = JSON.parse(dataLine);
            if (evtType === "step") {
              setStreamingSteps((prev) => [...prev, parsed]);
            } else if (evtType === "done") {
              finalPayload = parsed;
            }
          } catch {
            // ignore partial JSON
          }
        }
      }

      if (finalPayload) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: finalPayload.answer,
            tools_used: finalPayload.tools_used || [],
            sources: finalPayload.sources || [],
            provider: finalPayload.provider || "keyword_fallback",
          },
        ]);
        if (mode === "voice") {
          speak(finalPayload.answer);
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "Could not reach the backend server right now. Offline tools (Schemes, Calculators, Fraud Check, Tips) still work directly from the menu!",
          tools_used: ["offline_fallback"],
          sources: ["local"],
          provider: "fallback",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (queuedChatPrompt) {
      const q = queuedChatPrompt;
      setQueuedChatPrompt("");
      sendMessage(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedChatPrompt]);

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Main Chat Pane */}
      <section className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 shadow-sm flex flex-col min-h-[540px]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 mb-3">
          <div>
            <h1 className="text-2xl font-extrabold text-forest-900 flex items-center gap-2">
              <Bot className="w-7 h-7 text-forest-700" />
              <span>{t.chat.title}</span>
            </h1>
            <p className="text-sm text-slate-600">{t.chat.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => startListening((spoken) => sendMessage(spoken))}
            className="touch-target px-4 rounded-xl bg-saffron-600 text-white font-semibold inline-flex items-center gap-2"
          >
            <Mic className="w-5 h-5" />
            <span>{t.mic_start}</span>
          </button>
        </div>

        {/* Message List */}
        <div className="flex-1 space-y-4 overflow-y-auto max-h-[420px] pr-1 mb-4" data-testid="chat-messages">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`rounded-2xl p-4 ${
                m.role === "user"
                  ? "bg-forest-700 text-white ml-6 sm:ml-12"
                  : "bg-ivory border border-slate-200 text-slate-900 mr-2 sm:mr-8"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-base whitespace-pre-line leading-relaxed">{m.text}</p>
                {m.role === "assistant" && (
                  <button
                    type="button"
                    onClick={() => speak(m.text, { force: true })}
                    aria-label="Read message aloud"
                    className="touch-target px-2 rounded-lg text-forest-800 shrink-0"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                )}
              </div>

              {m.role === "assistant" && (m.tools_used?.length > 0 || m.sources?.length > 0) && (
                <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex flex-wrap gap-2 text-xs font-semibold">
                  {m.tools_used?.map((tool) => (
                    <span key={tool} className="inline-flex items-center gap-1 bg-forest-100 text-forest-900 px-2.5 py-1 rounded-full">
                      <Cpu className="w-3.5 h-3.5" />
                      {t.chat.tools_used}: {tool}
                    </span>
                  ))}
                  {m.sources?.map((src) => (
                    <span key={src} className="inline-flex items-center gap-1 bg-slate-200 text-slate-800 px-2.5 py-1 rounded-full">
                      <FileText className="w-3.5 h-3.5" />
                      {src}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}

          {sending && streamingSteps.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3 space-y-1" aria-live="polite">
              <strong className="text-sm text-amber-950 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 animate-spin" />
                {t.chat.live_steps}
              </strong>
              {streamingSteps.map((st, idx) => (
                <div key={idx} className="text-sm font-medium text-amber-900">
                  Step {st.step}/5: {st.message}
                </div>
              ))}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Quick Prompts */}
        <div className="flex flex-wrap gap-2 mb-3">
          {(SUGGESTED_PROMPTS[lang] || SUGGESTED_PROMPTS.en).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => sendMessage(p)}
              className="touch-target px-3 py-1.5 rounded-xl bg-forest-50 hover:bg-forest-100 text-forest-900 text-sm font-semibold border border-forest-200 text-left"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.chat.placeholder}
            aria-label={t.chat.placeholder}
            data-testid="chat-input"
            className="touch-target flex-1 rounded-xl border-2 border-slate-300 px-4 text-base"
          />
          <button
            type="submit"
            disabled={sending}
            data-testid="chat-send-btn"
            className="touch-target px-5 rounded-xl bg-forest-700 hover:bg-forest-800 text-white font-bold inline-flex items-center gap-2"
          >
            <Send className="w-5 h-5" />
            <span className="hidden sm:inline">{t.chat.send}</span>
          </button>
        </form>
      </section>

      {/* Desktop Two-Pane Context / Tools & Sources Inspector */}
      <aside className="lg:col-span-4 space-y-4">
        <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-lg font-extrabold text-forest-900">{t.chat.live_steps} (Max 5)</h2>
          {streamingSteps.length === 0 ? (
            <p className="text-sm text-slate-600">
              Ask Saathi a question to watch the 5-step tool-calling pipeline stream live via Server-Sent Events (SSE).
            </p>
          ) : (
            <ol className="space-y-2 text-sm">
              {streamingSteps.map((st, idx) => (
                <li key={idx} className="rounded-xl bg-forest-50 border border-forest-200 p-2.5 font-semibold text-forest-900">
                  {st.step}. {st.message}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-lg font-extrabold text-forest-900">{t.chat.tools_used} & {t.chat.sources}</h2>
          <p className="text-sm text-slate-700">
            <strong>Tools:</strong> {lastAssistant?.tools_used?.length ? lastAssistant.tools_used.join(", ") : "None yet"}
          </p>
          <p className="text-sm text-slate-700">
            <strong>Sources:</strong> {lastAssistant?.sources?.length ? lastAssistant.sources.join(", ") : "Local knowledge base"}
          </p>
          <p className="text-sm text-slate-700">
            <strong>AI Route:</strong> {lastAssistant?.provider || "ready"}
          </p>
        </section>

        <section className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-start gap-2.5 text-red-950">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-red-700" />
          <p className="text-sm font-semibold">
            Saathi never asks for OTP, PIN, CVV, or account numbers — and interrupts immediately if one is shared.
          </p>
        </section>
      </aside>
    </div>
  );
}
