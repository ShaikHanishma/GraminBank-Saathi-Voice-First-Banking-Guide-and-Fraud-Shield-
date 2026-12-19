import React, { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, Search, Volume2 } from "lucide-react";
import tipsData from "@data/tips.json";
import { API_BASE, useApp } from "../context/AppContext";
import { idbGet, idbSet } from "../utils/indexedDb";
import { getDailyTipAndQuizOffline } from "../utils/offlineTools";

export function TipsPage() {
  const { t, lang, mode, isOnline, routeParams, speak } = useApp();
  const [daily, setDaily] = useState(() => getDailyTipAndQuizOffline(lang));
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [completedDates, setCompletedDates] = useState([]);
  const [catFilter, setCatFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const off = getDailyTipAndQuizOffline(lang);
    setDaily(off);
    setAnswers({});
    setSubmitted(false);
    idbGet("completed_tips_dates", []).then((d) => setCompletedDates(d || []));
  }, [lang]);

  useEffect(() => {
    if (mode === "voice" || routeParams?.autoRead) {
      speak(`${t.tips.tip_of_day}: ${daily.tip_of_day.title}. ${daily.tip_of_day.body}`, { force: !!routeParams?.autoRead });
    }
  }, [daily.tip_of_day.body, daily.tip_of_day.title, mode, routeParams, speak, t.tips.tip_of_day]);

  const handleSubmitQuiz = async (e) => {
    e.preventDefault();
    setSubmitted(true);

    const localMistakes = await idbGet("local_mistakes", []);
    let updatedMistakes = [...localMistakes];

    for (let i = 0; i < daily.quiz_questions.length; i++) {
      const q = daily.quiz_questions[i];
      const chosen = answers[i];
      const isCorrect = chosen === q.correct_index;

      if (!isCorrect) {
        updatedMistakes = updatedMistakes.filter((m) => !(m.source_type === "quiz" && m.item_id === q.tip_id));
        updatedMistakes.unshift({ source_type: "quiz", topic: q.category, item_id: q.tip_id });
      }
      if (isOnline) {
        fetch(`${API_BASE}/api/memory/record`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source_type: "quiz",
            topic: q.category,
            item_id: q.tip_id,
            correct: isCorrect,
          }),
        }).catch(() => {});
      }
    }
    await idbSet("local_mistakes", updatedMistakes.slice(0, 12));

    if (!completedDates.includes(daily.date_str)) {
      const nextDates = [...completedDates, daily.date_str];
      setCompletedDates(nextDates);
      await idbSet("completed_tips_dates", nextDates);
      if (isOnline) {
        fetch(`${API_BASE}/api/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed_tip_date: daily.date_str }),
        }).catch(() => {});
      }
    }
  };

  const filteredTips = tipsData.tips.filter((item) => {
    if (catFilter !== "all" && item.category !== catFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      (item.title[lang] || item.title.en).toLowerCase().includes(q) ||
      (item.body[lang] || item.body.en).toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const isCompletedToday = completedDates.includes(daily.date_str);

  return (
    <div className="space-y-6">
      {/* Tip of the Day */}
      <section className="bg-forest-700 text-white rounded-3xl p-5 sm:p-7 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            {t.tips.tip_of_day} • {daily.date_str}
          </span>
          <div className="flex items-center gap-2">
            {isCompletedToday && (
              <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-950 font-bold text-sm px-3 py-1 rounded-full">
                <CheckCircle2 className="w-4 h-4" />
                {t.tips.completed_today}
              </span>
            )}
            <button
              type="button"
              onClick={() => speak(`${daily.tip_of_day.title}. ${daily.tip_of_day.body}`, { force: true })}
              className="touch-target px-4 rounded-xl bg-white text-forest-900 font-bold inline-flex items-center gap-2"
            >
              <Volume2 className="w-5 h-5" />
              <span>Listen</span>
            </button>
          </div>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">{daily.tip_of_day.title}</h1>
        <p className="text-lg text-forest-50 leading-relaxed">{daily.tip_of_day.body}</p>
      </section>

      {/* 3-Question Daily Quiz */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
        <h2 className="text-2xl font-extrabold text-forest-900">{t.tips.quiz_title}</h2>
        <form onSubmit={handleSubmitQuiz} className="space-y-5">
          {daily.quiz_questions.map((q, qIdx) => (
            <fieldset key={q.tip_id} className="rounded-2xl border border-slate-200 p-4 space-y-3">
              <legend className="font-bold text-lg text-slate-900 px-1">
                {qIdx + 1}. {q.question}
              </legend>
              <div className="space-y-2">
                {q.options.map((opt, oIdx) => {
                  const chosen = answers[qIdx] === oIdx;
                  const showRight = submitted && oIdx === q.correct_index;
                  const showWrong = submitted && chosen && oIdx !== q.correct_index;
                  return (
                    <label
                      key={oIdx}
                      className={`touch-target flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer ${
                        showRight
                          ? "bg-emerald-50 border-emerald-500"
                          : showWrong
                          ? "bg-red-50 border-red-400"
                          : chosen
                          ? "bg-forest-50 border-forest-700"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q_${qIdx}`}
                        checked={chosen}
                        onChange={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        className="w-5 h-5 accent-forest-700 shrink-0"
                      />
                      <span className="text-base font-medium">{opt}</span>
                    </label>
                  );
                })}
              </div>
              {submitted && (
                <p className="text-sm font-semibold text-forest-900 bg-forest-50 rounded-xl p-3">
                  {q.explanation}
                </p>
              )}
            </fieldset>
          ))}
          <button
            type="submit"
            className="touch-target px-6 rounded-xl bg-forest-700 hover:bg-forest-800 text-white font-bold text-base"
          >
            {t.tips.submit_quiz}
          </button>
        </form>
      </section>

      {/* 66-Tip Knowledge Explorer */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-forest-900 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-forest-700" />
            <span>{t.tips.browse_all} ({tipsData.total_tips})</span>
          </h2>
          <span className="text-sm font-semibold text-slate-600">
            Days completed offline/online: {completedDates.length}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search repo rate, NPA, CRR, SLR, UPI, NEFT, RTGS, IMPS..."
              aria-label="Search banking tips"
              className="touch-target w-full rounded-xl border border-slate-300 pl-11 pr-3 text-base"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="Filter topic category"
            className="touch-target rounded-xl border border-slate-300 px-3 text-base bg-white"
          >
            <option value="all">All Categories ({tipsData.tips.length})</option>
            {tipsData.categories.map((c) => (
              <option key={c} value={c}>{c.replace("_", " ").toUpperCase()}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
          {filteredTips.map((item) => (
            <article key={item.id} className="rounded-2xl border border-slate-200 p-4 bg-ivory space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-forest-100 text-forest-900">
                  {item.category.replace("_", " ")}
                </span>
                <button
                  type="button"
                  onClick={() => speak(`${item.title[lang]}. ${item.body[lang]}`, { force: true })}
                  aria-label={`Listen to ${item.title.en}`}
                  className="touch-target px-2 rounded-lg text-forest-800"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">{item.title[lang] || item.title.en}</h3>
              <p className="text-base text-slate-700">{item.body[lang] || item.body.en}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
