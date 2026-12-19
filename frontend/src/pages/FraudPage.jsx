import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, PhoneCall, ShieldAlert, Volume2 } from "lucide-react";
import { API_BASE, useApp } from "../context/AppContext";
import { checkFraudLinkOffline } from "../utils/offlineTools";

const SAMPLE_LINKS = [
  "https://sbi.co.in",
  "http://bit.ly/sbi-kyc-update99",
  "https://hdfcbamk.com/verify-pan",
  "http://192.168.1.40/reward-claim",
  "https://sbi.co.in.verify-account.xyz",
];

export function FraudPage() {
  const { t, lang, mode, isOnline, speak } = useApp();
  const [input, setInput] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (mode === "voice") {
      speak(`${t.fraud.title}. ${t.fraud.subtitle}`);
    }
  }, [mode, speak, t.fraud.subtitle, t.fraud.title]);

  const runCheck = async (textOverride = null) => {
    const val = (textOverride !== null ? textOverride : input).trim();
    if (!val) return;
    if (textOverride !== null) setInput(val);
    setLoading(true);
    try {
      if (isOnline) {
        const res = await fetch(`${API_BASE}/api/tools/fraud-check`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: val, lang }),
        });
        if (res.ok) {
          const d = await res.json();
          setResult(d);
          if (mode === "voice") speak(`${d.status}. ${d.reasons[0] || ""} ${d.advice}`);
          setLoading(false);
          return;
        }
      }
    } catch {
      // fall through offline
    }
    const off = checkFraudLinkOffline(val);
    setResult(off);
    if (mode === "voice") speak(`${off.status}. ${off.reasons[0] || ""} ${off.advice}`);
    setLoading(false);
  };

  const statusStyle = (status) => {
    if (status === "Matches official site") {
      return {
        box: "bg-emerald-50 border-emerald-500 text-emerald-950",
        Icon: CheckCircle2,
      };
    }
    if (status === "Suspicious") {
      return {
        box: "bg-red-50 border-red-500 text-red-950",
        Icon: AlertTriangle,
      };
    }
    return {
      box: "bg-amber-50 border-amber-500 text-amber-950",
      Icon: HelpCircle,
    };
  };

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <h1 className="text-2xl font-extrabold text-forest-900 flex items-center gap-2">
          <ShieldAlert className="w-7 h-7 text-red-700" />
          <span>{t.fraud.title}</span>
        </h1>
        <p className="text-base text-slate-700">{t.fraud.subtitle}</p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runCheck();
          }}
          className="space-y-3"
        >
          <textarea
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.fraud.placeholder}
            aria-label={t.fraud.placeholder}
            data-testid="fraud-input"
            className="w-full rounded-2xl border-2 border-slate-300 p-4 text-base"
          />
          <div className="flex flex-wrap gap-2 items-center">
            <button
              type="submit"
              disabled={loading}
              data-testid="fraud-check-btn"
              className="touch-target px-6 rounded-xl bg-forest-700 hover:bg-forest-800 text-white font-bold text-base"
            >
              {loading ? "..." : t.fraud.check_btn}
            </button>
          </div>
        </form>

        <div className="pt-2">
          <p className="text-sm font-bold text-slate-600 mb-2">Try sample checks:</p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_LINKS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => runCheck(s)}
                className="touch-target px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-mono break-all text-left"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </section>

      {result && (() => {
        const { box, Icon } = statusStyle(result.status);
        return (
          <section className={`rounded-3xl border-2 p-5 sm:p-6 space-y-3 ${box}`} data-testid="fraud-result-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-2xl font-extrabold flex items-center gap-2">
                <Icon className="w-7 h-7 shrink-0" />
                <span>{result.status}</span>
              </h2>
              <button
                type="button"
                onClick={() => speak(`${result.status}. ${result.reasons.join(" ")}. ${result.advice}`, { force: true })}
                className="touch-target px-4 rounded-xl bg-white/80 font-semibold inline-flex items-center gap-2"
              >
                <Volume2 className="w-5 h-5" />
                <span>Listen</span>
              </button>
            </div>

            <ul className="list-disc pl-5 space-y-1.5 text-base font-medium">
              {result.reasons.map((r, i) => <li key={i}>{r}</li>)}
            </ul>

            <p className="text-base font-bold bg-white/80 rounded-2xl p-4">{result.advice}</p>
          </section>
        );
      })()}

      <section className="rounded-2xl bg-slate-900 text-white p-5 flex items-start gap-3">
        <PhoneCall className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
        <p className="text-base font-semibold">{t.fraud.helpline_note}</p>
      </section>
    </div>
  );
}
