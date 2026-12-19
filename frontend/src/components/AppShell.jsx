import React, { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Calculator,
  Download,
  FileCheck2,
  HelpCircle,
  Home,
  Info,
  Landmark,
  Menu,
  MessageCircle,
  Mic,
  MicOff,
  Repeat,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { LanguagePills } from "./SplashAndMode";
import { HelpDrawer, WalkthroughModal } from "./GuideAndHelp";

export function AppShell({ children }) {
  const {
    t,
    mode,
    setMode,
    speechRate,
    setSpeechRate,
    route,
    navigate,
    goBack,
    canGoBack,
    isOnline,
    setHelpOpen,
    installPrompt,
    triggerInstall,
    assistantCaption,
    userCaption,
    listening,
    startListening,
    stopListening,
    sttErrorCount,
    sttUnsupportedNotice,
    pendingConfirm,
    setPendingConfirm,
    stopSpeaking,
    repeatLastSpoken,
    sensitiveAlert,
    setSensitiveAlert,
  } = useApp();

  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const navItems = [
    { id: "home", label: t.nav.home, icon: Home },
    { id: "schemes", label: t.nav.schemes, icon: Sparkles },
    { id: "calculators", label: t.nav.calculators, icon: Calculator },
    { id: "kyc", label: t.nav.kyc, icon: FileCheck2 },
    { id: "banks", label: t.nav.banks, icon: Building2 },
    { id: "fraud", label: t.nav.fraud, icon: ShieldAlert },
    { id: "security", label: t.nav.security, icon: ShieldCheck },
    { id: "tips", label: t.nav.tips, icon: BookOpen },
    { id: "chat", label: t.nav.chat, icon: MessageCircle },
    { id: "dashboard", label: t.nav.dashboard, icon: Landmark },
    { id: "about", label: t.nav.about, icon: Info },
  ];

  const primaryBottomTabs = [
    navItems[0], // home
    navItems[1], // schemes
    navItems[5], // fraud
    navItems[8], // chat
  ];

  return (
    <div className="min-h-screen flex flex-col bg-ivory text-slate-900 overflow-x-hidden">
      {/* Global Learning & Safety Prototype Banner */}
      <div className="bg-amber-100 border-b border-amber-300 px-3 py-2 text-center text-sm sm:text-base font-bold text-amber-950">
        {t.disclaimer_global}
      </div>

      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {canGoBack && route !== "home" && (
              <button
                type="button"
                onClick={goBack}
                aria-label={t.back_btn}
                className="touch-target px-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 inline-flex items-center gap-1 font-semibold"
              >
                <ArrowLeft className="w-5 h-5" />
                <span className="hidden sm:inline">{t.back_btn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate("home")}
              className="touch-target inline-flex items-center gap-2 font-extrabold text-lg sm:text-xl text-forest-900 text-left truncate"
            >
              <ShieldCheck className="w-7 h-7 text-forest-700 shrink-0" />
              <span className="truncate">{t.app_name}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Online / Offline Badge */}
            <span
              data-testid="network-status-pill"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm sm:text-base font-semibold border ${
                isOnline
                  ? "bg-forest-50 text-forest-900 border-forest-200"
                  : "bg-slate-100 text-slate-800 border-slate-300"
              }`}
            >
              {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
              <span>{isOnline ? t.online : t.offline}</span>
            </span>

            {/* Persistent Voice / Text Mode Toggle */}
            <button
              type="button"
              onClick={() => setMode(mode === "voice" ? "text" : "voice")}
              data-testid="mode-toggle-btn"
              aria-pressed={mode === "voice"}
              className={`touch-target px-3.5 rounded-xl font-bold text-base border inline-flex items-center gap-1.5 transition ${
                mode === "voice"
                  ? "bg-forest-700 text-white border-forest-700"
                  : "bg-white text-slate-900 border-slate-300 hover:bg-forest-50"
              }`}
            >
              <Volume2 className="w-5 h-5 shrink-0" />
              <span>{mode === "voice" ? t.voice_mode : t.text_mode}</span>
            </button>

            <LanguagePills />

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label={t.how_to_use}
              className="touch-target px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-base inline-flex items-center gap-1.5"
            >
              <HelpCircle className="w-5 h-5 text-forest-700" />
              <span className="hidden md:inline">{t.how_to_use}</span>
            </button>

            {installPrompt && (
              <button
                type="button"
                onClick={triggerInstall}
                className="touch-target px-3 rounded-xl bg-saffron-600 text-white font-semibold text-base inline-flex items-center gap-1.5"
              >
                <Download className="w-5 h-5" />
                <span>{t.install_app}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Responsive Container (Sidebar on lg+ desktop, single column on mobile/tablet) */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex gap-6 px-3 sm:px-6 pt-4 pb-44 lg:pb-32">
        {/* Desktop Side Navigation */}
        <aside className="hidden lg:block w-64 shrink-0" aria-label="Primary sidebar navigation">
          <nav className="sticky top-24 bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`touch-target w-full px-3.5 py-2.5 rounded-xl text-left text-base font-semibold flex items-center gap-3 transition ${
                    active
                      ? "bg-forest-700 text-white shadow"
                      : "text-slate-800 hover:bg-forest-50"
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Page Content */}
        <main className="flex-1 min-w-0 space-y-4">
          {sensitiveAlert && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border-2 border-red-500 p-4 flex items-start justify-between gap-3 text-red-900"
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5 text-red-700" />
                <p className="text-base font-bold">{sensitiveAlert}</p>
              </div>
              <button
                type="button"
                onClick={() => setSensitiveAlert("")}
                aria-label="Dismiss alert"
                className="touch-target px-2 rounded-lg hover:bg-red-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          {pendingConfirm && (
            <div
              role="alertdialog"
              aria-label={t.confirm_action}
              className="rounded-2xl bg-amber-50 border-2 border-amber-400 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-base font-bold text-amber-950">{pendingConfirm.label}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const fn = pendingConfirm.onConfirm;
                    setPendingConfirm(null);
                    fn();
                  }}
                  className="touch-target px-4 rounded-xl bg-forest-700 text-white font-bold text-base"
                >
                  {t.yes_confirm}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  className="touch-target px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold text-base"
                >
                  {t.no_cancel}
                </button>
              </div>
            </div>
          )}

          {sttErrorCount >= 2 && mode === "voice" && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-base font-semibold text-amber-950">{t.speech_error_suggest_text}</p>
              <button
                type="button"
                onClick={() => setMode("text")}
                className="touch-target px-4 rounded-xl bg-slate-900 text-white font-semibold text-base"
              >
                {t.switch_to_text}
              </button>
            </div>
          )}

          {sttUnsupportedNotice && (
            <div className="rounded-2xl bg-slate-100 border border-slate-300 p-3 text-base text-slate-800">
              {sttUnsupportedNotice}
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Persistent Voice Dock + Live Captions Bar (Visible across 360px, 768px, 1280px) */}
      <section
        aria-label="Voice controls and live captions"
        className="fixed bottom-[64px] lg:bottom-0 left-0 right-0 z-30 bg-forest-900 text-white border-t border-forest-700 px-3 sm:px-6 py-2 shadow-lg"
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (listening ? stopListening() : startListening())}
              data-testid="persistent-mic-btn"
              aria-label={listening ? t.mic_stop : t.mic_start}
              className={`touch-target px-4 rounded-xl font-bold text-base inline-flex items-center gap-2 shadow ${
                listening ? "bg-red-600 text-white animate-pulse" : "bg-saffron-600 hover:bg-saffron-700 text-white"
              }`}
            >
              {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              <span>{listening ? t.mic_stop : t.mic_start}</span>
            </button>

            <button
              type="button"
              onClick={repeatLastSpoken}
              aria-label={t.repeat_btn}
              className="touch-target px-3 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-base font-semibold inline-flex items-center gap-1"
            >
              <Repeat className="w-4 h-4" />
              <span className="hidden sm:inline">{t.repeat_btn}</span>
            </button>

            <button
              type="button"
              onClick={stopSpeaking}
              aria-label={t.mic_stop}
              className="touch-target px-3 rounded-xl bg-forest-800 hover:bg-forest-700 text-white text-base font-semibold inline-flex items-center gap-1"
            >
              <Square className="w-4 h-4" />
              <span className="hidden sm:inline">{t.mic_stop}</span>
            </button>
          </div>

          {/* Live Captions */}
          <div className="flex-1 min-w-[180px] text-sm sm:text-base text-forest-50 truncate px-2" aria-live="polite">
            <span className="font-bold text-amber-300 mr-1.5">{t.captions_label}:</span>
            <span>{userCaption && listening ? `You: ${userCaption}` : assistantCaption || t.home.welcome}</span>
          </div>

          {/* Speech Speed Control */}
          <label className="hidden md:inline-flex items-center gap-2 text-sm font-semibold text-forest-100">
            <span>{t.speech_speed}: {speechRate.toFixed(1)}x</span>
            <input
              type="range"
              min="0.7"
              max="1.3"
              step="0.1"
              value={speechRate}
              onChange={(e) => setSpeechRate(e.target.value)}
              aria-label={t.speech_speed}
              className="w-24 accent-amber-400"
            />
          </label>
        </div>
      </section>

      {/* Mobile & Tablet Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-300 grid grid-cols-5 h-[64px]"
      >
        {primaryBottomTabs.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                navigate(item.id);
              }}
              aria-current={active ? "page" : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center text-xs font-bold ${
                active ? "text-forest-800 bg-forest-50" : "text-slate-700"
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" aria-hidden="true" />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreMenuOpen((v) => !v)}
          aria-expanded={moreMenuOpen}
          className={`min-h-[48px] flex flex-col items-center justify-center text-xs font-bold ${
            moreMenuOpen ? "text-forest-800 bg-forest-50" : "text-slate-700"
          }`}
        >
          <Menu className="w-5 h-5 mb-0.5" aria-hidden="true" />
          <span>{t.nav.more}</span>
        </button>
      </nav>

      {/* Mobile "More" Drawer */}
      {moreMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-900/50 flex items-end"
          onClick={() => setMoreMenuOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl p-5 space-y-2 max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-extrabold text-forest-900">{t.nav.more}</h2>
              <button
                type="button"
                onClick={() => setMoreMenuOpen(false)}
                className="touch-target rounded-xl px-2"
                aria-label="Close menu"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      navigate(item.id);
                    }}
                    className={`touch-target p-3 rounded-xl border text-left font-semibold text-base flex items-center gap-2 ${
                      route === item.id
                        ? "bg-forest-700 text-white border-forest-700"
                        : "bg-slate-50 text-slate-900 border-slate-200"
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="pt-3 border-t border-slate-200">
              <label className="flex items-center justify-between text-base font-semibold">
                <span>{t.speech_speed}: {speechRate.toFixed(1)}x</span>
                <input
                  type="range"
                  min="0.7"
                  max="1.3"
                  step="0.1"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(e.target.value)}
                  className="w-36 accent-forest-700"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      <WalkthroughModal />
      <HelpDrawer />
    </div>
  );
}
