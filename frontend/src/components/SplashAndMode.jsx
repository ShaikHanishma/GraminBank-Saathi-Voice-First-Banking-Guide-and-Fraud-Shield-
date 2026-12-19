import React, { useEffect, useState } from "react";
import { Mic, ShieldCheck, MessageSquareText, Volume2 } from "lucide-react";
import { useApp } from "../context/AppContext";
import { parseModeChoice } from "../utils/voiceCommands";

export function LanguagePills() {
  const { lang, setLang } = useApp();
  const options = [
    { id: "en", label: "English" },
    { id: "te", label: "తెలుగు" },
    { id: "hi", label: "हिन्दी" },
  ];
  return (
    <div className="inline-flex rounded-xl border border-forest-700/20 bg-white p-1 shadow-sm" role="group" aria-label="Language switcher">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => setLang(opt.id)}
          aria-pressed={lang === opt.id}
          className={`touch-target px-3 py-2 rounded-lg text-base font-semibold transition ${
            lang === opt.id
              ? "bg-forest-700 text-white shadow"
              : "text-slate-800 hover:bg-forest-50"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function SplashScreen() {
  const { t, lang, setStage, speak, startListening } = useApp();

  const handleTapToStart = () => {
    // Unlock Web Audio + SpeechSynthesis on explicit user gesture
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === "suspended") ctx.resume();
      }
    } catch {
      // ignore audio context failure
    }
    const greeting =
      lang === "te"
        ? "నమస్తే! నేను గ్రామీణబ్యాంక్ సాథీ. మీకు వాయిస్ మోడ్ కావాలా లేదా టెక్స్ట్ మోడ్ కావాలా?"
        : lang === "hi"
        ? "नमस्ते! मैं ग्रामीणबैंक साथी हूँ। क्या आप वॉयस मोड चुनेंगे या टेक्स्ट मोड?"
        : "Namaste! I am GraminBank Saathi. Would you like Voice Mode or Text Mode?";
    setStage("mode_select");
    speak(greeting, { force: true });
    setTimeout(() => {
      startListening();
    }, 900);
  };

  return (
    <main className="min-h-screen bg-ivory flex flex-col items-center justify-between p-4 sm:p-8">
      <div className="w-full max-w-2xl flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-amber-100 border border-amber-300 px-4 py-2 text-base font-semibold text-amber-900">
          <ShieldCheck className="w-5 h-5 shrink-0" />
          {t.disclaimer_global}
        </span>
        <LanguagePills />
      </div>

      <section className="w-full max-w-xl bg-white rounded-3xl border-2 border-forest-700/20 shadow-lg p-6 sm:p-10 text-center my-8">
        <div className="mx-auto w-24 h-24 rounded-3xl bg-forest-700 text-white flex items-center justify-center shadow-md mb-6">
          <ShieldCheck className="w-14 h-14" aria-hidden="true" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-forest-900 mb-3">{t.app_name}</h1>
        <p className="text-lg font-semibold text-forest-700 mb-3">{t.tagline}</p>
        <p className="text-base text-slate-700 mb-8 leading-relaxed">{t.splash_subtitle}</p>

        <button
          type="button"
          onClick={handleTapToStart}
          data-testid="tap-to-start-btn"
          className="w-full min-h-[68px] rounded-2xl bg-forest-700 hover:bg-forest-800 active:scale-[0.99] text-white text-2xl font-bold shadow-lg transition flex items-center justify-center gap-3 px-6"
        >
          <Volume2 className="w-8 h-8 shrink-0" aria-hidden="true" />
          <span>{t.tap_to_start}</span>
        </button>
      </section>

      <footer className="text-base text-slate-600 text-center">
        English • తెలుగు • हिन्दी — Works Offline & Voice-First
      </footer>
    </main>
  );
}

export function ModeSelectScreen() {
  const {
    t,
    setMode,
    setStage,
    assistantCaption,
    userCaption,
    listening,
    startListening,
    stopListening,
    sttUnsupportedNotice,
    speak,
  } = useApp();
  const [typedAnswer, setTypedAnswer] = useState("");

  useEffect(() => {
    // Re-announce if empty
    if (!assistantCaption) {
      speak(t.choose_mode_prompt, { force: true });
    }
  }, [assistantCaption, speak, t.choose_mode_prompt]);

  const choose = (chosenMode) => {
    stopListening();
    setMode(chosenMode);
    setStage("auth");
  };

  const handleTypedSubmit = (e) => {
    e.preventDefault();
    const parsed = parseModeChoice(typedAnswer);
    if (parsed) choose(parsed);
  };

  return (
    <main className="min-h-screen bg-ivory flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl flex flex-wrap items-center justify-between gap-3 mb-6">
        <span className="rounded-full bg-amber-100 border border-amber-300 px-4 py-2 text-base font-semibold text-amber-900">
          {t.disclaimer_global}
        </span>
        <LanguagePills />
      </div>

      <section className="w-full max-w-2xl bg-white rounded-3xl border-2 border-forest-700/20 shadow-lg p-6 sm:p-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-forest-900 text-center mb-3">
          {t.choose_mode_prompt}
        </h1>

        {assistantCaption && (
          <div className="rounded-2xl bg-forest-50 border border-forest-700/20 p-4 mb-5 text-base text-forest-900" aria-live="polite">
            <strong className="block text-sm uppercase tracking-wide text-forest-700 mb-1">{t.captions_label}</strong>
            {assistantCaption}
            {userCaption && <div className="mt-2 text-slate-700">You: "{userCaption}"</div>}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <button
            type="button"
            onClick={() => choose("voice")}
            data-testid="choose-voice-mode"
            className="min-h-[120px] p-5 rounded-2xl border-2 border-forest-700 bg-forest-700 text-white hover:bg-forest-800 text-left flex flex-col justify-between shadow-md transition"
          >
            <div className="flex items-center gap-3">
              <Mic className="w-8 h-8 shrink-0" aria-hidden="true" />
              <span className="text-xl font-bold">{t.voice_mode}</span>
            </div>
            <p className="text-base text-forest-50 mt-2">{t.voice_mode_desc}</p>
          </button>

          <button
            type="button"
            onClick={() => choose("text")}
            data-testid="choose-text-mode"
            className="min-h-[120px] p-5 rounded-2xl border-2 border-slate-300 bg-white text-slate-900 hover:border-forest-700 hover:bg-forest-50 text-left flex flex-col justify-between shadow-sm transition"
          >
            <div className="flex items-center gap-3">
              <MessageSquareText className="w-8 h-8 shrink-0 text-forest-700" aria-hidden="true" />
              <span className="text-xl font-bold">{t.text_mode}</span>
            </div>
            <p className="text-base text-slate-700 mt-2">{t.text_mode_desc}</p>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={() => (listening ? stopListening() : startListening())}
            className={`touch-target px-5 py-3 rounded-xl font-semibold text-base inline-flex items-center gap-2 ${
              listening ? "bg-red-600 text-white animate-pulse" : "bg-saffron-600 text-white hover:bg-saffron-700"
            }`}
          >
            <Mic className="w-5 h-5" />
            <span>{listening ? t.voice_listening : t.mic_start}</span>
          </button>

          <form onSubmit={handleTypedSubmit} className="flex gap-2 flex-1 min-w-[220px]">
            <input
              type="text"
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              placeholder='Type "voice" or "text"'
              aria-label='Type "voice" or "text"'
              className="touch-target flex-1 rounded-xl border border-slate-300 px-3 text-base"
            />
            <button
              type="submit"
              className="touch-target px-4 rounded-xl bg-slate-800 text-white font-semibold text-base"
            >
              OK
            </button>
          </form>
        </div>

        {sttUnsupportedNotice && (
          <p className="mt-3 text-base text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
            {sttUnsupportedNotice}
          </p>
        )}
      </section>
    </main>
  );
}
