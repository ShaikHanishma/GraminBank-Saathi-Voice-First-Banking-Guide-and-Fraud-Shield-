import React, { useEffect, useState } from "react";
import { Building2, ExternalLink, Search, ShieldAlert } from "lucide-react";
import banksData from "@data/banks.json";
import { useApp } from "../context/AppContext";

const CATEGORY_LABELS = {
  all: "All",
  public_sector: "Public Sector Banks",
  private: "Private Banks",
  small_finance: "Small Finance Banks",
  regional_rural: "Regional Rural Banks",
  regulators: "Regulators & Govt Portals",
};

export function LeavingAppModal({ pending, onClose }) {
  const { t } = useApp();
  if (!pending) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaving-modal-title"
    >
      <div className="w-full max-w-md bg-white rounded-3xl border-2 border-amber-500 p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-2 text-amber-900">
          <ShieldAlert className="w-7 h-7 shrink-0" />
          <h2 id="leaving-modal-title" className="text-xl font-extrabold">{t.banks.leaving_title}</h2>
        </div>
        <p className="text-base font-semibold text-slate-800">{t.banks.leaving_body}</p>
        <div className="rounded-xl bg-slate-100 p-3 font-mono text-sm break-all text-slate-900">
          {pending.url}
        </div>
        <div className="flex flex-wrap gap-3 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="touch-target px-5 rounded-xl border border-slate-300 font-semibold text-base"
          >
            {t.no_cancel}
          </button>
          <a
            href={pending.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="touch-target px-5 rounded-xl bg-forest-700 text-white font-bold text-base inline-flex items-center gap-2"
          >
            <span>{t.banks.proceed_site}</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
}

export function BanksPage() {
  const { t, mode, speak } = useApp();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [pendingBank, setPendingBank] = useState(null);

  useEffect(() => {
    if (mode === "voice") {
      speak(`${t.banks.title}. Opening any bank link shows a safety notice first.`);
    }
  }, [mode, speak, t.banks.title]);

  const filtered = banksData.banks.filter((b) => {
    if (cat !== "all" && b.category !== cat) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      b.name.toLowerCase().includes(q) ||
      b.short_code.toLowerCase().includes(q) ||
      b.domain.toLowerCase().includes(q)
    );
  });

  const grouped = Object.keys(CATEGORY_LABELS)
    .filter((k) => k !== "all")
    .map((key) => ({
      key,
      title: CATEGORY_LABELS[key],
      items: filtered.filter((b) => b.category === key),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <h1 className="text-2xl font-extrabold text-forest-900 flex items-center gap-2">
          <Building2 className="w-7 h-7 text-forest-700" />
          <span>{t.banks.title}</span>
        </h1>
        <p className="text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
          No bank logos or affiliation implied. {t.banks.verify_note}
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.banks.search_placeholder}
              aria-label={t.banks.search_placeholder}
              className="touch-target w-full rounded-xl border border-slate-300 pl-11 pr-3 text-base"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCat(id)}
                className={`touch-target px-3.5 rounded-xl font-semibold text-sm sm:text-base border ${
                  cat === id
                    ? "bg-forest-700 text-white border-forest-700"
                    : "bg-slate-50 text-slate-800 border-slate-300"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {grouped.map((group) => (
        <section key={group.key} className="space-y-3">
          <h2 className="text-xl font-extrabold text-forest-900">{group.title}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {group.items.map((bank) => (
              <article
                key={bank.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    {/* Generic code pill — strictly NO bank logos */}
                    <span className="inline-flex items-center justify-center px-3 py-1.5 rounded-xl bg-forest-100 text-forest-900 font-extrabold text-sm">
                      {bank.short_code}
                    </span>
                    <h3 className="text-lg font-bold text-slate-900">{bank.name}</h3>
                  </div>
                  <p className="font-mono text-base text-forest-800 font-semibold">{bank.domain}</p>
                  <p className="text-sm text-slate-700 mt-1">{bank.helpline_note}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingBank({ name: bank.name, url: bank.official_url })}
                  data-testid={`open-bank-${bank.id}`}
                  className="touch-target w-full rounded-xl bg-forest-700 hover:bg-forest-800 text-white font-semibold text-base inline-flex items-center justify-center gap-2"
                >
                  <span>{t.banks.visit_official}</span>
                  <ExternalLink className="w-4 h-4" />
                </button>
              </article>
            ))}
          </div>
        </section>
      ))}

      <LeavingAppModal pending={pendingBank} onClose={() => setPendingBank(null)} />
    </div>
  );
}
