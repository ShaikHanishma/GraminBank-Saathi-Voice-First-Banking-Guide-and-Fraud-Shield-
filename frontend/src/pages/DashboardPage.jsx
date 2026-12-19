import React, { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Landmark, ShieldAlert, Volume2 } from "lucide-react";
import { API_BASE, useApp } from "../context/AppContext";

const OFFLINE_SAMPLE_DASHBOARD = {
  banner: "DEMO with sample data, not connected to any bank",
  accounts: [
    {
      id: "demo_acc_1",
      label: "Sample Jan Dhan Savings",
      institution_label: "Sample Rural Bank A (DEMO)",
      account_type: "Savings",
      masked_number: "DEMO-••0001",
      balance_inr: 14850.0,
      note: "Zero-balance basic savings demo account",
    },
    {
      id: "demo_acc_2",
      label: "Sample Kisan Credit Account",
      institution_label: "Sample Gramin Cooperative (DEMO)",
      account_type: "Crop Credit",
      masked_number: "DEMO-••0002",
      balance_inr: -22000.0,
      note: "Sample seasonal crop limit Rs 50,000 (DEMO)",
    },
    {
      id: "demo_acc_3",
      label: "Sample Mahila Recurring Deposit",
      institution_label: "Sample Post / SFB Demo (DEMO)",
      account_type: "Recurring Deposit",
      masked_number: "DEMO-••0003",
      balance_inr: 12600.0,
      note: "Sample Rs 1,000/month savings goal (DEMO)",
    },
  ],
  transactions: [
    { id: "tx_01", account_id: "demo_acc_1", tx_date: "2026-12-16", description: "Sample DBT Subsidy Credit", tx_type: "credit", amount_inr: 2000 },
    { id: "tx_02", account_id: "demo_acc_1", tx_date: "2026-12-14", description: "Sample Fertilizer Shop (UPI)", tx_type: "debit", amount_inr: 850 },
    { id: "tx_03", account_id: "demo_acc_1", tx_date: "2026-12-10", description: "Sample Milk Dairy Payout", tx_type: "credit", amount_inr: 1450 },
    { id: "tx_04", account_id: "demo_acc_1", tx_date: "2026-12-05", description: "Sample Monthly RD Transfer", tx_type: "debit", amount_inr: 1000 },
  ],
};

export function DashboardPage() {
  const { t, mode, isOnline, navigate, speak } = useApp();
  const [data, setData] = useState(OFFLINE_SAMPLE_DASHBOARD);

  useEffect(() => {
    if (mode === "voice") {
      speak(`${t.demo_dashboard_badge}. Showing sample practice accounts and transactions.`);
    }
  }, [mode, speak, t.demo_dashboard_badge]);

  useEffect(() => {
    if (!isOnline) return;
    fetch(`${API_BASE}/api/demo-dashboard`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.accounts) setData(d);
      })
      .catch(() => {});
  }, [isOnline]);

  return (
    <div className="space-y-6">
      {/* Mandatory Prominent Demo Label */}
      <section className="rounded-3xl bg-amber-100 border-2 border-amber-500 p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-7 h-7 text-amber-900 shrink-0 mt-0.5" />
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-amber-950">{t.demo_dashboard_badge}</h1>
            <p className="text-base text-amber-900 mt-1">
              Practice reading passbook balances safely. Real multi-bank linking uses RBI's Account Aggregator framework.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate("about")}
          className="touch-target px-4 rounded-xl bg-amber-900 text-white font-semibold text-base"
        >
          Read RBI AA Info
        </button>
      </section>

      {/* Sample Accounts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-forest-900 flex items-center gap-2">
            <Landmark className="w-6 h-6 text-forest-700" />
            <span>{t.dashboard.accounts}</span>
          </h2>
          <button
            type="button"
            onClick={() => speak(`${t.demo_dashboard_badge}. ${data.accounts.map((a) => `${a.label}: rupees ${a.balance_inr}`).join(". ")}`, { force: true })}
            className="touch-target px-4 rounded-xl bg-forest-50 text-forest-900 font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            <span>Listen</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.accounts.map((acc) => (
            <article key={acc.id} className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-2">
              <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                {acc.account_type} • DEMO
              </span>
              <h3 className="text-lg font-extrabold text-slate-900">{acc.label}</h3>
              <p className="text-sm text-slate-600">{acc.institution_label} • {acc.masked_number}</p>
              <div className={`text-2xl font-extrabold ${acc.balance_inr < 0 ? "text-amber-800" : "text-forest-800"}`}>
                Rs {acc.balance_inr.toLocaleString("en-IN")}
              </div>
              <p className="text-sm text-slate-700">{acc.note}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Sample Transactions */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <h2 className="text-xl font-extrabold text-forest-900">{t.dashboard.transactions}</h2>
        <div className="divide-y divide-slate-200">
          {data.transactions.map((tx) => (
            <div key={tx.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    tx.tx_type === "credit" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                  }`}
                >
                  {tx.tx_type === "credit" ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                </div>
                <div>
                  <div className="text-base font-bold text-slate-900">{tx.description}</div>
                  <div className="text-sm text-slate-600">{tx.tx_date} • Sample Entry</div>
                </div>
              </div>
              <div className={`text-lg font-extrabold ${tx.tx_type === "credit" ? "text-emerald-700" : "text-red-700"}`}>
                {tx.tx_type === "credit" ? "+" : "-"}Rs {tx.amount_inr.toLocaleString("en-IN")}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
