import React, { useEffect, useState } from "react";
import { Award, Flame, Mic, ShieldAlert, ShieldCheck, Volume2 } from "lucide-react";
import scenariosData from "@data/scenarios.json";
import { API_BASE, useApp } from "../context/AppContext";
import { idbGet, idbSet } from "../utils/indexedDb";

export function SecurityPage() {
  const { t, lang, mode, isOnline, speak, startListening } = useApp();
  const scenarios = scenariosData.scenarios;
  const [idx, setIdx] = useState(0);
  const [selectedAction, setSelectedAction] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [rehearsalText, setRehearsalText] = useState("");
  const [rehearsalFeedback, setRehearsalFeedback] = useState("");

  useEffect(() => {
    (async () => {
      const s = await idbGet("scam_score", 0);
      const st = await idbGet("scam_streak", 0);
      setScore(Number(s) || 0);
      setStreak(Number(st) || 0);
    })();
  }, []);

  const current = scenarios[idx];
  const goldenRule = scenariosData.golden_rule[lang] || scenariosData.golden_rule.en;
  const rehearsalPhrase = scenariosData.rehearsal_phrase[lang] || scenariosData.rehearsal_phrase.en;

  useEffect(() => {
    if (mode === "voice") {
      speak(`${current.title[lang]}. ${current.prompt[lang]}. Choose Share, Ignore, or Report.`);
    }
  }, [current, lang, mode, speak]);

  const handleChoice = async (action) => {
    if (selectedAction) return;
    setSelectedAction(action);
    const isCorrect = current.acceptable_actions.includes(action);
    const nextScore = isCorrect ? score + 10 : score;
    const nextStreak = isCorrect ? streak + 1 : 0;
    setScore(nextScore);
    setStreak(nextStreak);
    await idbSet("scam_score", nextScore);
    await idbSet("scam_streak", nextStreak);

    const localMistakes = await idbGet("local_mistakes", []);
    if (!isCorrect) {
      const filtered = localMistakes.filter((m) => !(m.source_type === "scam" && m.item_id === current.id));
      filtered.unshift({ source_type: "scam", topic: current.topic, item_id: current.id });
      await idbSet("local_mistakes", filtered.slice(0, 10));
    }

    if (isOnline) {
      fetch(`${API_BASE}/api/memory/record`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_type: "scam",
          topic: current.topic,
          item_id: current.id,
          correct: isCorrect,
        }),
      }).catch(() => {});
      fetch(`${API_BASE}/api/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scam_score: nextScore, scam_streak: nextStreak }),
      }).catch(() => {});
    }

    const exp = current.explanation[lang] || current.explanation.en;
    if (mode === "voice") {
      speak(`${isCorrect ? "Good choice!" : "Careful!"} ${exp}`);
    }
  };

  const evaluateRehearsal = (spoken) => {
    const clean = (spoken || "").toLowerCase();
    setRehearsalText(spoken);
    if (
      clean.includes("call my bank") ||
      clean.includes("bank myself") ||
      clean.includes("బ్యాంకుకు") ||
      clean.includes("ఫోన్ చేస్తాను") ||
      clean.includes("बैंक को फोन")
    ) {
      setRehearsalFeedback("Well done! Clear, firm boundary — hanging up and calling your bank yourself stops social engineering.");
      if (mode === "voice") speak("Well done! Always call your bank yourself.");
    } else {
      setRehearsalFeedback(`Try saying clearly: "${rehearsalPhrase}"`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Golden Rule Permanent Card */}
      <section className="rounded-3xl bg-amber-100 border-2 border-amber-500 p-5 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-8 h-8 text-amber-900 shrink-0 mt-0.5" />
          <p className="text-lg font-extrabold text-amber-950">{goldenRule}</p>
        </div>
        <button
          type="button"
          onClick={() => speak(goldenRule, { force: true })}
          aria-label="Read Golden Rule aloud"
          className="touch-target px-3 rounded-xl bg-white/80 text-amber-950 shrink-0"
        >
          <Volume2 className="w-5 h-5" />
        </button>
      </section>

      {/* Score & Streak */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-forest-900 flex items-center gap-2">
          <ShieldCheck className="w-7 h-7 text-forest-700" />
          <span>{t.security.title} ({idx + 1} / {scenarios.length})</span>
        </h1>
        <div className="flex gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-4 py-2 font-bold text-base">
            <Award className="w-5 h-5 text-forest-700" />
            {t.security.score}: {score}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-4 py-2 font-bold text-base">
            <Flame className="w-5 h-5 text-saffron-600" />
            {t.security.streak}: {streak}
          </span>
        </div>
      </div>

      {/* Scenario Card */}
      <section className="bg-white rounded-3xl border-2 border-forest-700/20 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-slate-900">{current.title[lang] || current.title.en}</h2>
          <button
            type="button"
            onClick={() => speak(`${current.title[lang]}. ${current.prompt[lang]}`, { force: true })}
            className="touch-target px-4 rounded-xl bg-forest-50 text-forest-900 font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            <span>Read Aloud</span>
          </button>
        </div>

        <p className="text-lg text-slate-800 bg-slate-50 rounded-2xl p-4 border border-slate-200 leading-relaxed">
          {current.prompt[lang] || current.prompt.en}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => handleChoice("share")}
            disabled={!!selectedAction}
            className="touch-target py-3 px-4 rounded-xl border-2 border-red-300 bg-red-50 hover:bg-red-100 text-red-950 font-bold text-base"
          >
            {t.security.share}
          </button>
          <button
            type="button"
            onClick={() => handleChoice("ignore")}
            disabled={!!selectedAction}
            className="touch-target py-3 px-4 rounded-xl border-2 border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-base"
          >
            {t.security.ignore}
          </button>
          <button
            type="button"
            onClick={() => handleChoice("report")}
            disabled={!!selectedAction}
            className="touch-target py-3 px-4 rounded-xl border-2 border-forest-700 bg-forest-700 hover:bg-forest-800 text-white font-bold text-base"
          >
            {t.security.report}
          </button>
        </div>

        {selectedAction && (
          <div
            className={`rounded-2xl p-4 border-2 space-y-3 ${
              current.acceptable_actions.includes(selectedAction)
                ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                : "bg-red-50 border-red-500 text-red-950"
            }`}
          >
            <p className="font-extrabold text-lg">
              {current.acceptable_actions.includes(selectedAction) ? "✓ Safe Choice!" : "✕ Risky Choice!"}
            </p>
            <p className="text-base">{current.explanation[lang] || current.explanation.en}</p>
            <button
              type="button"
              onClick={() => {
                setSelectedAction(null);
                setIdx((i) => (i + 1) % scenarios.length);
              }}
              className="touch-target px-5 rounded-xl bg-slate-900 text-white font-bold text-base"
            >
              {t.security.next_scenario}
            </button>
          </div>
        )}
      </section>

      {/* Voice Rehearsal Card */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3">
        <h2 className="text-xl font-extrabold text-forest-900">{t.security.voice_rehearsal_title}</h2>
        <p className="text-base text-slate-700">{t.security.voice_rehearsal_desc}</p>
        <p className="text-xl font-extrabold text-forest-800 bg-forest-50 border border-forest-200 rounded-2xl p-4">
          "{rehearsalPhrase}"
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => startListening((spoken) => evaluateRehearsal(spoken))}
            className="touch-target px-5 rounded-xl bg-saffron-600 text-white font-bold inline-flex items-center gap-2"
          >
            <Mic className="w-5 h-5" />
            <span>Speak Phrase</span>
          </button>
          <input
            type="text"
            value={rehearsalText}
            onChange={(e) => setRehearsalText(e.target.value)}
            placeholder={`Or type: "${rehearsalPhrase}"`}
            aria-label="Practice typing safety phrase"
            className="touch-target flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3 text-base"
          />
          <button
            type="button"
            onClick={() => evaluateRehearsal(rehearsalText)}
            className="touch-target px-5 rounded-xl bg-forest-700 text-white font-bold"
          >
            Check
          </button>
        </div>

        {rehearsalFeedback && (
          <p className="text-base font-semibold text-forest-900 bg-forest-50 rounded-xl p-3">{rehearsalFeedback}</p>
        )}
      </section>
    </div>
  );
}
