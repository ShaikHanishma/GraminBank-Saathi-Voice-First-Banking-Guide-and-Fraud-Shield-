import React, { useEffect, useState } from "react";
import { ExternalLink, MessageCircle, Sparkles, Volume2 } from "lucide-react";
import { API_BASE, useApp } from "../context/AppContext";
import { recommendSchemesOffline } from "../utils/offlineTools";
import { LeavingAppModal } from "./BanksPage";

export function SchemesPage() {
  const { t, lang, mode, isOnline, speak, navigate, setQueuedChatPrompt } = useApp();
  const [form, setForm] = useState({
    age: 32,
    occupation: "farmer",
    income_range: "below_1l",
    is_farmer: true,
    is_woman_entrepreneur: false,
  });
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pendingUrl, setPendingUrl] = useState(null);

  const runSearch = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      if (isOnline) {
        const res = await fetch(`${API_BASE}/api/tools/schemes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...form, age: Number(form.age) || 30, lang }),
        });
        if (res.ok) {
          const data = await res.json();
          setResults(data.schemes || []);
          setLoading(false);
          return;
        }
      }
    } catch {
      // fall back offline
    }
    const off = recommendSchemesOffline({ ...form, age: Number(form.age) || 30, lang });
    setResults(off);
    setLoading(false);
  };

  useEffect(() => {
    runSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  useEffect(() => {
    if (mode === "voice") {
      speak(`${t.schemes.title}. ${t.schemes.subtitle}`);
    }
  }, [mode, speak, t.schemes.subtitle, t.schemes.title]);

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <h1 className="text-2xl font-extrabold text-forest-900 flex items-center gap-2">
            <Sparkles className="w-7 h-7 text-forest-700" />
            <span>{t.schemes.title}</span>
          </h1>
          <button
            type="button"
            onClick={() => speak(`${t.schemes.title}. ${t.schemes.subtitle}`, { force: true })}
            className="touch-target px-4 rounded-xl bg-forest-50 text-forest-900 font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            <span>Listen</span>
          </button>
        </div>
        <p className="text-base text-slate-700 mb-5">{t.schemes.subtitle}</p>

        <form onSubmit={runSearch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block">
            <span className="block font-semibold text-base mb-1">{t.schemes.age}</span>
            <input
              type="number"
              min="1"
              max="100"
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              className="touch-target w-full rounded-xl border border-slate-300 px-3 text-base"
            />
          </label>

          <label className="block">
            <span className="block font-semibold text-base mb-1">{t.schemes.occupation}</span>
            <select
              value={form.occupation}
              onChange={(e) => setForm({ ...form, occupation: e.target.value })}
              className="touch-target w-full rounded-xl border border-slate-300 px-3 text-base bg-white"
            >
              <option value="farmer">Farmer / Cultivator</option>
              <option value="small_business">Small Business / Shop / Tailor</option>
              <option value="artisan">Artisan / Craft Worker</option>
              <option value="labourer">Daily Wage / Agricultural Labourer</option>
              <option value="homemaker">Homemaker / SHG Member</option>
              <option value="student">Student / Youth</option>
              <option value="salaried">Salaried / Other</option>
            </select>
          </label>

          <label className="block">
            <span className="block font-semibold text-base mb-1">{t.schemes.income}</span>
            <select
              value={form.income_range}
              onChange={(e) => setForm({ ...form, income_range: e.target.value })}
              className="touch-target w-full rounded-xl border border-slate-300 px-3 text-base bg-white"
            >
              <option value="below_1l">Below Rs 1 Lakh</option>
              <option value="1l_to_3l">Rs 1 Lakh – 3 Lakh</option>
              <option value="3l_to_5l">Rs 3 Lakh – 5 Lakh</option>
              <option value="above_5l">Above Rs 5 Lakh</option>
            </select>
          </label>

          <label className="touch-target flex items-center gap-3 rounded-xl border border-slate-300 px-4 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_farmer}
              onChange={(e) => setForm({ ...form, is_farmer: e.target.checked })}
              className="w-6 h-6 accent-forest-700"
            />
            <span className="font-semibold text-base">{t.schemes.farmer}</span>
          </label>

          <label className="touch-target flex items-center gap-3 rounded-xl border border-slate-300 px-4 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_woman_entrepreneur}
              onChange={(e) => setForm({ ...form, is_woman_entrepreneur: e.target.checked })}
              className="w-6 h-6 accent-forest-700"
            />
            <span className="font-semibold text-base">{t.schemes.woman_ent}</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="touch-target rounded-xl bg-forest-700 hover:bg-forest-800 text-white font-bold text-base px-5"
          >
            {loading ? "..." : t.schemes.find_btn}
          </button>
        </form>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="Recommended schemes">
        {results.map((s) => (
          <article key={s.id} className="bg-white rounded-3xl border-2 border-forest-700/15 p-5 shadow-sm flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-xl font-extrabold text-forest-900">{s.name}</h2>
                <button
                  type="button"
                  onClick={() => speak(`${s.name}. ${s.purpose}. ${s.eligibility}`, { force: true })}
                  aria-label={`Read ${s.name} aloud`}
                  className="touch-target px-3 rounded-xl bg-forest-50 text-forest-900 shrink-0"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>
              <p className="text-base text-slate-800"><strong>{t.schemes.purpose}:</strong> {s.purpose}</p>
              <p className="text-base text-slate-800"><strong>{t.schemes.eligibility}:</strong> {s.eligibility}</p>
              <div>
                <strong className="text-base text-slate-900">{t.schemes.documents}:</strong>
                <ul className="list-disc pl-5 text-base text-slate-700 mt-1 space-y-0.5">
                  {s.documents.map((doc, i) => <li key={i}>{doc}</li>)}
                </ul>
              </div>
              <p className="text-base text-slate-800"><strong>{t.schemes.how_to_apply}:</strong> {s.how_to_apply}</p>
              <p className="text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                {t.schemes.verify_note}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPendingUrl({ name: s.name, url: s.official_url })}
                className="touch-target px-4 rounded-xl bg-forest-700 text-white font-semibold text-base inline-flex items-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Official Site</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setQueuedChatPrompt(`Tell me more about ${s.name}`);
                  navigate("chat");
                }}
                className="touch-target px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold text-base inline-flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.nav.chat}</span>
              </button>
            </div>
          </article>
        ))}
      </section>

      <LeavingAppModal pending={pendingUrl} onClose={() => setPendingUrl(null)} />
    </div>
  );
}
