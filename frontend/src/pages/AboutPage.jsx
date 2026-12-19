import React, { useEffect, useState } from "react";
import { Cpu, Info, Lock, ShieldCheck, Volume2 } from "lucide-react";
import { API_BASE, useApp } from "../context/AppContext";

export function AboutPage() {
  const { t, mode, isOnline, speechRate, setSpeechRate, speak } = useApp();
  const [aiStatus, setAiStatus] = useState(null);

  useEffect(() => {
    if (mode === "voice") {
      speak(`${t.about.title}. ${t.about.aa_body}`);
    }
  }, [mode, speak, t.about.aa_body, t.about.title]);

  useEffect(() => {
    if (!isOnline) return;
    fetch(`${API_BASE}/api/health`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ai_routing) setAiStatus(d.ai_routing);
      })
      .catch(() => {});
  }, [isOnline]);

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-extrabold text-forest-900 flex items-center gap-2">
            <Info className="w-7 h-7 text-forest-700" />
            <span>{t.about.title}</span>
          </h1>
          <button
            type="button"
            onClick={() => speak(`${t.about.aa_title}. ${t.about.aa_body}`, { force: true })}
            className="touch-target px-4 rounded-xl bg-forest-50 text-forest-900 font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            <span>Listen</span>
          </button>
        </div>

        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 font-bold text-amber-950 text-base">
          {t.disclaimer_global} No bank logos, no implied affiliation, no real money handling, and no personal customer data is stored.
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-extrabold text-forest-900">{t.about.aa_title}</h2>
          <p className="text-base text-slate-800 leading-relaxed">{t.about.aa_body}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-lg font-extrabold text-forest-900 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-forest-700" />
            <span>Cost-Aware AI Routing Status</span>
          </h2>
          <ul className="text-base text-slate-700 space-y-1.5">
            <li>1. Local Ollama (first priority, private & zero cloud cost)</li>
            <li>2. OpenRouter cloud fallback (via <code>OPENROUTER_API_KEY</code> env var)</li>
            <li>3. Local TF-IDF RAG + deterministic keyword fallback (always available)</li>
          </ul>
          {aiStatus && (
            <div className="rounded-xl bg-forest-50 border border-forest-200 p-3 text-sm font-semibold text-forest-950">
              Active Route: <strong>{aiStatus.active_provider}</strong> | Ollama:{" "}
              {aiStatus.ollama_available ? "Running" : "Not running"} | OpenRouter Key:{" "}
              {aiStatus.openrouter_configured ? "Configured" : "Not set"}
            </div>
          )}
        </section>

        <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-lg font-extrabold text-forest-900 flex items-center gap-2">
            <Lock className="w-5 h-5 text-forest-700" />
            <span>Accessibility & Voice Speed</span>
          </h2>
          <label className="block space-y-2">
            <span className="font-semibold text-base text-slate-800">
              {t.speech_speed}: {speechRate.toFixed(1)}x
            </span>
            <input
              type="range"
              min="0.7"
              max="1.3"
              step="0.1"
              value={speechRate}
              onChange={(e) => setSpeechRate(e.target.value)}
              className="w-full accent-forest-700"
            />
          </label>
          <p className="text-sm text-slate-700 flex items-start gap-2">
            <ShieldCheck className="w-5 h-5 text-forest-700 shrink-0 mt-0.5" />
            <span>Demo PINs are stored only as salted SHA-256 / PBKDF2 hashes locally.</span>
          </p>
        </section>
      </div>
    </div>
  );
}
