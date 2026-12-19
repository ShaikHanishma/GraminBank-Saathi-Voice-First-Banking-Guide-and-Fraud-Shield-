import React, { useEffect, useState } from "react";
import { Calculator, Volume2 } from "lucide-react";
import { API_BASE, useApp } from "../context/AppContext";
import { calculateEmiOffline, calculateSavingsOffline } from "../utils/offlineTools";

export function CalculatorsPage() {
  const { t, lang, mode, isOnline, routeParams, speak } = useApp();
  const [tab, setTab] = useState(routeParams?.initialTab || "emi");
  const [amount, setAmount] = useState("100000");
  const [rate, setRate] = useState("10");
  const [duration, setDuration] = useState("24"); // months for EMI, years for FD/RD/SI/CI
  const [compounding, setCompounding] = useState("4");
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (routeParams?.initialTab) setTab(routeParams.initialTab);
  }, [routeParams]);

  useEffect(() => {
    if (mode === "voice") {
      speak(`${t.calc.title}. Currently on ${tab.toUpperCase()} calculator.`);
    }
  }, [mode, speak, t.calc.title, tab]);

  const compute = async (e) => {
    if (e) e.preventDefault();
    const numAmt = Math.max(1, Number(amount) || 1000);
    const numRate = Math.max(0, Math.min(100, Number(rate) || 0));
    const numDur = Math.max(1, Number(duration) || 1);

    if (tab === "emi") {
      if (isOnline) {
        try {
          const r = await fetch(`${API_BASE}/api/tools/calculate/emi`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ principal: numAmt, annual_rate: numRate, tenure_months: Math.round(numDur), lang }),
          });
          if (r.ok) {
            const d = await r.json();
            setResult({ kind: "emi", ...d });
            if (mode === "voice") speak(d.explanation);
            return;
          }
        } catch {
          // offline fallback
        }
      }
      const off = calculateEmiOffline({ principal: numAmt, annual_rate: numRate, tenure_months: Math.round(numDur), lang });
      setResult({ kind: "emi", ...off });
      if (mode === "voice") speak(off.explanation);
    } else {
      const years = tab === "rd" && numDur > 10 ? numDur / 12 : numDur;
      if (isOnline) {
        try {
          const r = await fetch(`${API_BASE}/api/tools/calculate/savings`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              calc_type: tab,
              amount: numAmt,
              annual_rate: numRate,
              years,
              compounding_per_year: Number(compounding),
              lang,
            }),
          });
          if (r.ok) {
            const d = await r.json();
            setResult({ kind: "savings", ...d });
            if (mode === "voice") speak(d.explanation);
            return;
          }
        } catch {
          // offline fallback
        }
      }
      const off = calculateSavingsOffline({
        calc_type: tab,
        amount: numAmt,
        annual_rate: numRate,
        years,
        compounding_per_year: Number(compounding),
        lang,
      });
      setResult({ kind: "savings", ...off });
      if (mode === "voice") speak(off.explanation);
    }
  };

  useEffect(() => {
    compute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, lang]);

  const tabs = [
    { id: "emi", label: t.calc.emi, defaultDur: "24", defaultAmt: "100000", defaultRate: "10" },
    { id: "fd", label: t.calc.fd, defaultDur: "3", defaultAmt: "50000", defaultRate: "7" },
    { id: "rd", label: t.calc.rd, defaultDur: "2", defaultAmt: "2000", defaultRate: "6.5" },
    { id: "simple_interest", label: t.calc.si, defaultDur: "2", defaultAmt: "25000", defaultRate: "8" },
    { id: "compound_interest", label: t.calc.ci, defaultDur: "3", defaultAmt: "25000", defaultRate: "8" },
  ];

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm">
        <h1 className="text-2xl font-extrabold text-forest-900 flex items-center gap-2 mb-4">
          <Calculator className="w-7 h-7 text-forest-700" />
          <span>{t.calc.title}</span>
        </h1>

        <div className="flex flex-wrap gap-2 mb-6" role="tablist">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => {
                setTab(item.id);
                setAmount(item.defaultAmt);
                setRate(item.defaultRate);
                setDuration(item.defaultDur);
              }}
              className={`touch-target px-4 rounded-xl font-semibold text-base border ${
                tab === item.id
                  ? "bg-forest-700 text-white border-forest-700"
                  : "bg-slate-50 text-slate-900 border-slate-300 hover:bg-forest-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form onSubmit={compute} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <label className="block">
            <span className="block font-semibold text-base mb-1">
              {tab === "rd" ? "Monthly Deposit (Rs)" : "Principal / Amount (Rs)"}
            </span>
            <input
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              data-testid="calc-amount-input"
              className="touch-target w-full rounded-xl border border-slate-300 px-3 text-base"
            />
          </label>

          <label className="block">
            <span className="block font-semibold text-base mb-1">Annual Interest Rate (%)</span>
            <input
              type="number"
              min="0"
              max="50"
              step="0.1"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              data-testid="calc-rate-input"
              className="touch-target w-full rounded-xl border border-slate-300 px-3 text-base"
            />
          </label>

          <label className="block">
            <span className="block font-semibold text-base mb-1">
              {tab === "emi" ? "Tenure (Months)" : "Duration (Years)"}
            </span>
            <input
              type="number"
              min="1"
              step={tab === "emi" ? "1" : "0.5"}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              data-testid="calc-duration-input"
              className="touch-target w-full rounded-xl border border-slate-300 px-3 text-base"
            />
          </label>

          {tab === "compound_interest" && (
            <label className="block">
              <span className="block font-semibold text-base mb-1">Compounding / Year</span>
              <select
                value={compounding}
                onChange={(e) => setCompounding(e.target.value)}
                className="touch-target w-full rounded-xl border border-slate-300 px-3 text-base bg-white"
              >
                <option value="1">Yearly (1x)</option>
                <option value="2">Half-Yearly (2x)</option>
                <option value="4">Quarterly (4x)</option>
                <option value="12">Monthly (12x)</option>
              </select>
            </label>
          )}

          <button
            type="submit"
            data-testid="calc-submit-btn"
            className="touch-target rounded-xl bg-forest-700 hover:bg-forest-800 text-white font-bold text-base px-6"
          >
            {t.calc.calculate}
          </button>
        </form>
      </section>

      {result && (
        <section className="bg-forest-50 rounded-3xl border-2 border-forest-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-forest-900">{t.calc.result}</h2>
            <button
              type="button"
              onClick={() => speak(result.explanation, { force: true })}
              className="touch-target px-4 rounded-xl bg-white border border-forest-300 text-forest-900 font-semibold inline-flex items-center gap-2"
            >
              <Volume2 className="w-5 h-5" />
              <span>Listen</span>
            </button>
          </div>

          {result.kind === "emi" ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" data-testid="calc-result-cards">
              <div className="bg-white rounded-2xl p-4 border border-forest-200">
                <span className="text-sm font-semibold text-slate-600">Monthly EMI</span>
                <div className="text-2xl font-extrabold text-forest-900">Rs {result.monthly_emi.toLocaleString("en-IN")}</div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-forest-200">
                <span className="text-sm font-semibold text-slate-600">Total Interest</span>
                <div className="text-2xl font-extrabold text-saffron-700">Rs {result.total_interest.toLocaleString("en-IN")}</div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-forest-200">
                <span className="text-sm font-semibold text-slate-600">Total Payment</span>
                <div className="text-2xl font-extrabold text-slate-900">Rs {result.total_payment.toLocaleString("en-IN")}</div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" data-testid="calc-result-cards">
              <div className="bg-white rounded-2xl p-4 border border-forest-200">
                <span className="text-sm font-semibold text-slate-600">Total Deposited</span>
                <div className="text-2xl font-extrabold text-slate-900">Rs {result.total_deposited.toLocaleString("en-IN")}</div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-forest-200">
                <span className="text-sm font-semibold text-slate-600">Interest Earned</span>
                <div className="text-2xl font-extrabold text-forest-700">Rs {result.interest_earned.toLocaleString("en-IN")}</div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-forest-200">
                <span className="text-sm font-semibold text-slate-600">Maturity Value</span>
                <div className="text-2xl font-extrabold text-forest-900">Rs {result.maturity_value.toLocaleString("en-IN")}</div>
              </div>
            </div>
          )}

          <p className="text-base font-medium text-forest-950 bg-white rounded-2xl p-4 border border-forest-200 leading-relaxed">
            {result.explanation}
          </p>
        </section>
      )}
    </div>
  );
}
