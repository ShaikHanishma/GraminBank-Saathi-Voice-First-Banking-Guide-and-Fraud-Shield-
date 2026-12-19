import React, { useEffect, useState } from "react";
import { CheckSquare, FileCheck2, RotateCcw, ShieldAlert, Volume2 } from "lucide-react";
import kycData from "@data/kyc.json";
import { useApp } from "../context/AppContext";
import { idbGet, idbSet } from "../utils/indexedDb";

export function KycPage() {
  const { t, lang, mode, speak } = useApp();
  const [selectedService, setSelectedService] = useState("savings_account");
  const [checkedMap, setCheckedMap] = useState({});

  useEffect(() => {
    idbGet("kyc_checked_map", {}).then((saved) => {
      if (saved) setCheckedMap(saved);
    });
  }, []);

  const svc = kycData.services.find((s) => s.id === selectedService) || kycData.services[0];

  useEffect(() => {
    if (mode === "voice") {
      speak(`${t.kyc.title}: ${svc.name[lang]}. ${svc.summary[lang]}`);
    }
  }, [lang, mode, speak, svc, t.kyc.title]);

  const toggleItem = (itemId) => {
    const updated = { ...checkedMap, [itemId]: !checkedMap[itemId] };
    setCheckedMap(updated);
    idbSet("kyc_checked_map", updated);
  };

  const resetCurrent = () => {
    const updated = { ...checkedMap };
    svc.items.forEach((i) => delete updated[i.id]);
    setCheckedMap(updated);
    idbSet("kyc_checked_map", updated);
  };

  const doneCount = svc.items.filter((i) => checkedMap[i.id]).length;

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h1 className="text-2xl font-extrabold text-forest-900 flex items-center gap-2">
            <FileCheck2 className="w-7 h-7 text-forest-700" />
            <span>{t.kyc.title}</span>
          </h1>
          <button
            type="button"
            onClick={() => speak(`${svc.name[lang]}. ${svc.summary[lang]}. ${svc.safety_note[lang]}`, { force: true })}
            className="touch-target px-4 rounded-xl bg-forest-50 text-forest-900 font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            <span>Listen</span>
          </button>
        </div>
        <p className="text-base text-slate-700 mb-4">{t.kyc.subtitle}</p>

        <div className="flex flex-wrap gap-2 mb-6">
          {kycData.services.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedService(s.id)}
              className={`touch-target px-4 rounded-xl font-semibold text-base border ${
                selectedService === s.id
                  ? "bg-forest-700 text-white border-forest-700"
                  : "bg-slate-50 text-slate-900 border-slate-300"
              }`}
            >
              {s.name[lang] || s.name.en}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between mb-3">
          <p className="text-base font-bold text-forest-900">
            Ready: {doneCount} / {svc.items.length}
          </p>
          <button
            type="button"
            onClick={resetCurrent}
            className="touch-target px-3 rounded-xl border border-slate-300 text-slate-800 font-semibold inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t.kyc.reset}</span>
          </button>
        </div>

        <div className="space-y-3">
          {svc.items.map((item) => (
            <label
              key={item.id}
              className={`touch-target flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition ${
                checkedMap[item.id]
                  ? "bg-forest-50 border-forest-500"
                  : "bg-white border-slate-200 hover:border-forest-300"
              }`}
            >
              <input
                type="checkbox"
                checked={!!checkedMap[item.id]}
                onChange={() => toggleItem(item.id)}
                className="w-6 h-6 mt-0.5 accent-forest-700 shrink-0"
              />
              <div className="text-base">
                <span className="font-semibold text-slate-900">{item.label[lang] || item.label.en}</span>
                {item.required && (
                  <span className="ml-2 inline-block text-xs font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                    Required
                  </span>
                )}
              </div>
            </label>
          ))}
        </div>

        <div className="mt-5 rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3 text-amber-950">
          <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" />
          <p className="text-base font-semibold">{svc.safety_note[lang] || svc.safety_note.en}</p>
        </div>
      </section>
    </div>
  );
}
