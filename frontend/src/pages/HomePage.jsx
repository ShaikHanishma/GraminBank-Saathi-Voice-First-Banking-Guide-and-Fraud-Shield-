import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Building2,
  Calculator,
  FileCheck2,
  Info,
  Landmark,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { API_BASE, useApp } from "../context/AppContext";
import { idbGet } from "../utils/indexedDb";

export function HomePage() {
  const { t, mode, isOnline, navigate, speak, setQueuedChatPrompt } = useApp();
  const [mistakes, setMistakes] = useState([]);
  const [quickQuery, setQuickQuery] = useState("");

  useEffect(() => {
    if (mode === "voice") {
      speak(`${t.home.welcome} Say open scheme finder, calculate EMI, check this link, start scam practice, or read today's tip.`);
    }
  }, [mode, speak, t.home.welcome]);

  useEffect(() => {
    (async () => {
      const localM = await idbGet("local_mistakes", []);
      setMistakes(localM);
      if (isOnline) {
        try {
          const r = await fetch(`${API_BASE}/api/memory/mistakes`);
          if (r.ok) {
            const d = await r.json();
            if (d.mistakes && d.mistakes.length > 0) setMistakes(d.mistakes);
          }
        } catch {
          // keep local
        }
      }
    })();
  }, [isOnline]);

  const cards = [
    { id: "schemes", title: t.nav.schemes, desc: t.schemes.subtitle, icon: Sparkles, color: "bg-forest-50 border-forest-200 text-forest-900" },
    { id: "calculators", title: t.nav.calculators, desc: "EMI, FD, RD, Simple & Compound Interest", icon: Calculator, color: "bg-sky-50 border-sky-200 text-sky-950" },
    { id: "fraud", title: t.nav.fraud, desc: t.fraud.subtitle, icon: ShieldAlert, color: "bg-red-50 border-red-200 text-red-950" },
    { id: "security", title: t.nav.security, desc: "12 Scam Scenarios + Voice Rehearsal + 1930", icon: ShieldCheck, color: "bg-amber-50 border-amber-200 text-amber-950" },
    { id: "kyc", title: t.nav.kyc, desc: t.kyc.subtitle, icon: FileCheck2, color: "bg-emerald-50 border-emerald-200 text-emerald-950" },
    { id: "banks", title: t.nav.banks, desc: t.banks.title, icon: Building2, color: "bg-indigo-50 border-indigo-200 text-indigo-950" },
    { id: "tips", title: t.nav.tips, desc: t.tips.title, icon: BookOpen, color: "bg-teal-50 border-teal-200 text-teal-950" },
    { id: "chat", title: t.nav.chat, desc: t.chat.subtitle, icon: MessageCircle, color: "bg-forest-700 border-forest-800 text-white" },
    { id: "dashboard", title: t.nav.dashboard, desc: t.demo_dashboard_badge, icon: Landmark, color: "bg-slate-50 border-slate-300 text-slate-900" },
    { id: "about", title: t.nav.about, desc: "RBI Account Aggregator & Safety Guide", icon: Info, color: "bg-stone-50 border-stone-300 text-stone-900" },
  ];

  const handleQuickAsk = (e) => {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    setQueuedChatPrompt(quickQuery.trim());
    navigate("chat");
  };

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Ask Hero */}
      <section className="bg-white rounded-3xl border-2 border-forest-700/20 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest-900">{t.home.welcome}</h1>
          <button
            type="button"
            onClick={() => speak(t.home.welcome, { force: true })}
            className="touch-target px-4 rounded-xl bg-forest-50 border border-forest-200 text-forest-900 font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            <span>Listen</span>
          </button>
        </div>

        <form onSubmit={handleQuickAsk} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder={t.chat.placeholder}
            aria-label={t.home.quick_ask}
            className="touch-target flex-1 rounded-2xl border-2 border-slate-300 px-4 text-base"
          />
          <button
            type="submit"
            className="touch-target px-6 rounded-2xl bg-forest-700 hover:bg-forest-800 text-white font-bold text-base shrink-0"
          >
            {t.nav.chat}
          </button>
        </form>
      </section>

      {/* Memory-based Revision Banner */}
      {mistakes.length > 0 && (
        <section
          aria-label="Revision suggestion"
          className="rounded-2xl bg-amber-50 border-2 border-amber-400 p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-6 h-6 text-amber-800 shrink-0 mt-0.5" />
            <div>
              <p className="text-base font-bold text-amber-950">{t.home.revision_banner}</p>
              <p className="text-base text-amber-900">
                Topics: {mistakes.slice(0, 3).map((m) => String(m.topic || "").replace(/_/g, " ")).join(", ")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(mistakes[0]?.source_type === "scam" ? "security" : "tips")}
            className="touch-target px-4 rounded-xl bg-amber-700 text-white font-bold text-base"
          >
            {t.home.practice_now}
          </button>
        </section>
      )}

      {/* Large Icon Navigation Cards */}
      <section aria-label="Main banking features grid">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => navigate(card.id)}
                data-testid={`home-card-${card.id}`}
                className={`min-h-[124px] p-5 rounded-3xl border-2 text-left flex flex-col justify-between shadow-sm hover:shadow-md transition ${card.color}`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-12 h-12 rounded-2xl bg-white/80 text-forest-800 flex items-center justify-center shrink-0 shadow-sm">
                    <Icon className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <h2 className="text-xl font-extrabold">{card.title}</h2>
                </div>
                <p className="text-base opacity-90 line-clamp-2">{card.desc}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
