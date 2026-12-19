import React, { useEffect, useState } from "react";
import { AlertTriangle, KeyRound, Lock, Mic, RefreshCw, ShieldAlert } from "lucide-react";
import { API_BASE, useApp } from "../context/AppContext";
import { idbGet, idbSet } from "../utils/indexedDb";
import { hashPinClient } from "../utils/offlineTools";
import { LanguagePills } from "./SplashAndMode";

export function DemoAuthScreen() {
  const { t, mode, setMode, setStage, isOnline, speak, startListening, setGuideOpen } = useApp();
  const [tab, setTab] = useState("pin"); // 'pin' | 'otp' | 'voice'
  const [pin, setPin] = useState("1234");
  const [newPin, setNewPin] = useState("");
  const [otpObj, setOtpObj] = useState(null); // { otp_id, demo_otp, expiresAt, attemptsLeft }
  const [otpInput, setOtpInput] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [voicePhraseHeard, setVoicePhraseHeard] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    if (mode === "voice") {
      speak(`${t.demo_auth_title}. ${t.demo_auth_subtitle}`);
    }
  }, [mode, speak, t.demo_auth_subtitle, t.demo_auth_title]);

  // Live 2-minute countdown for Demo OTP
  useEffect(() => {
    if (!otpObj) return;
    const timer = setInterval(() => {
      const diff = Math.max(0, Math.ceil((otpObj.expiresAt - Date.now()) / 1000));
      setSecondsLeft(diff);
    }, 500);
    return () => clearInterval(timer);
  }, [otpObj]);

  const finishAuth = async () => {
    const tourSeen = await idbGet("guide_seen", false);
    setStage("app");
    if (!tourSeen) {
      setGuideOpen(true);
    }
  };

  const handlePinVerify = async (e) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(pin)) {
      setFeedback({ type: "error", text: "Enter a 4 to 6 digit Demo PIN." });
      return;
    }

    // Check locally stored salted hash first (or seed default 1234 hash locally)
    let savedSalt = await idbGet("demo_pin_salt", null);
    let savedHash = await idbGet("demo_pin_hash", null);
    if (!savedSalt || !savedHash) {
      savedSalt = "saathi_local_demo_salt";
      savedHash = await hashPinClient("1234", savedSalt);
      await idbSet("demo_pin_salt", savedSalt);
      await idbSet("demo_pin_hash", savedHash);
    }
    const candidateHash = await hashPinClient(pin, savedSalt);
    if (candidateHash === savedHash) {
      finishAuth();
      return;
    }

    if (isOnline) {
      try {
        const res = await fetch(`${API_BASE}/api/auth/pin/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated) {
            finishAuth();
            return;
          }
        }
      } catch {
        // fallback below
      }
    }

    setFeedback({ type: "error", text: "Incorrect Demo PIN. Default demo PIN is 1234." });
  };

  const handleSaveNewPin = async () => {
    if (!/^\d{4,6}$/.test(newPin)) {
      setFeedback({ type: "error", text: "New Demo PIN must be 4 to 6 digits." });
      return;
    }
    const salt = `salt_${Date.now()}`;
    const hash = await hashPinClient(newPin, salt);
    await idbSet("demo_pin_salt", salt);
    await idbSet("demo_pin_hash", hash);
    if (isOnline) {
      fetch(`${API_BASE}/api/auth/pin/set`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ new_pin: newPin }),
      }).catch(() => {});
    }
    setPin(newPin);
    setNewPin("");
    setFeedback({ type: "ok", text: "New Demo PIN hashed and stored locally (never saved in plaintext)." });
  };

  const handleGenerateOtp = async () => {
    setFeedback({ type: "", text: "" });
    setOtpInput("");
    if (isOnline) {
      try {
        const res = await fetch(`${API_BASE}/api/auth/otp/generate`, { method: "POST" });
        if (res.ok) {
          const data = await res.json();
          setOtpObj({
            otp_id: data.otp_id,
            demo_otp: data.demo_otp,
            expiresAt: Date.now() + data.expires_in_seconds * 1000,
            attemptsLeft: data.attempts_left,
            backend: true,
          });
          setSecondsLeft(data.expires_in_seconds);
          return;
        }
      } catch {
        // fall through to offline local demo OTP
      }
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setOtpObj({
      otp_id: `local_${Date.now()}`,
      demo_otp: code,
      expiresAt: Date.now() + 120 * 1000,
      attemptsLeft: 3,
      backend: false,
    });
    setSecondsLeft(120);
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otpObj) return;
    if (Date.now() > otpObj.expiresAt) {
      setFeedback({ type: "error", text: "Demo OTP expired (2-minute limit). Generate a new Demo OTP." });
      return;
    }
    if (otpObj.attemptsLeft <= 0) {
      setFeedback({ type: "error", text: "No attempts left. Generate a new Demo OTP." });
      return;
    }

    if (otpObj.backend && isOnline) {
      try {
        const res = await fetch(`${API_BASE}/api/auth/otp/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ otp_id: otpObj.otp_id, otp_code: otpInput }),
        });
        const data = await res.json();
        if (data.authenticated) {
          finishAuth();
          return;
        }
        setOtpObj((prev) => ({ ...prev, attemptsLeft: data.attempts_left ?? Math.max(0, prev.attemptsLeft - 1) }));
        setFeedback({ type: "error", text: data.message });
        return;
      } catch {
        // fallback offline check
      }
    }

    if (otpInput.trim() === otpObj.demo_otp) {
      finishAuth();
    } else {
      const rem = otpObj.attemptsLeft - 1;
      setOtpObj((prev) => ({ ...prev, attemptsLeft: rem }));
      setFeedback({
        type: "error",
        text: rem <= 0 ? "Attempts exceeded. Generate a new Demo OTP." : `Incorrect Demo OTP. ${rem} attempt(s) left.`,
      });
    }
  };

  const checkVoicePassphrase = (spokenText) => {
    const clean = (spokenText || "").toLowerCase();
    setVoicePhraseHeard(spokenText);
    if (clean.includes("namaste") || clean.includes("saathi") || clean.includes("open") || clean.includes("నమస్తే") || clean.includes("नमस्ते")) {
      finishAuth();
    } else {
      setFeedback({ type: "error", text: 'Say or type "Namaste Saathi" to continue.' });
    }
  };

  return (
    <main className="min-h-screen bg-ivory flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-xl flex flex-wrap items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={() => setMode(mode === "voice" ? "text" : "voice")}
          className="touch-target px-4 py-2 rounded-xl border border-forest-700/30 bg-white font-semibold text-base text-forest-900"
        >
          {mode === "voice" ? `🔊 ${t.voice_mode}` : `⌨️ ${t.text_mode}`}
        </button>
        <LanguagePills />
      </div>

      <section className="w-full max-w-xl bg-white rounded-3xl border-2 border-forest-700/20 shadow-lg p-6 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 border border-amber-300 px-4 py-1.5 text-base font-bold text-amber-900 mb-4">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>{t.demo_signin_badge}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-forest-900">{t.demo_auth_title}</h1>
        <p className="text-base text-slate-700 mt-1 mb-6">{t.demo_auth_subtitle}</p>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-2 mb-6" role="tablist" aria-label="Demo sign-in options">
          {[
            { id: "pin", label: t.pin_tab, icon: Lock },
            { id: "otp", label: t.otp_tab, icon: KeyRound },
            { id: "voice", label: t.voice_tab, icon: Mic },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => {
                  setTab(item.id);
                  setFeedback({ type: "", text: "" });
                }}
                className={`touch-target px-2 py-2.5 rounded-xl font-semibold text-base flex items-center justify-center gap-1.5 border ${
                  tab === item.id
                    ? "bg-forest-700 text-white border-forest-700"
                    : "bg-slate-50 text-slate-800 border-slate-300 hover:bg-forest-50"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {tab === "pin" && (
          <form onSubmit={handlePinVerify} className="space-y-4">
            <label className="block">
              <span className="block text-base font-semibold text-slate-800 mb-2">{t.pin_label}</span>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                data-testid="demo-pin-input"
                className="touch-target w-full rounded-xl border-2 border-slate-300 px-4 text-xl tracking-widest"
              />
            </label>
            <button
              type="submit"
              data-testid="demo-pin-submit"
              className="touch-target w-full rounded-xl bg-forest-700 hover:bg-forest-800 text-white font-bold text-lg py-3 shadow"
            >
              {t.sign_in_btn}
            </button>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap gap-2">
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="New 4-6 digit demo PIN"
                aria-label="New 4-6 digit demo PIN"
                className="touch-target flex-1 min-w-[180px] rounded-xl border border-slate-300 px-3 text-base"
              />
              <button
                type="button"
                onClick={handleSaveNewPin}
                className="touch-target px-4 rounded-xl bg-slate-800 text-white font-semibold text-base"
              >
                {t.pin_set_new}
              </button>
            </div>
          </form>
        )}

        {tab === "otp" && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGenerateOtp}
              data-testid="generate-demo-otp-btn"
              className="touch-target w-full rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-lg py-3 flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-5 h-5" />
              <span>{t.otp_generate}</span>
            </button>

            {otpObj && (
              <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 space-y-2">
                <p className="text-base font-bold text-amber-900">{t.otp_notice}</p>
                <div className="text-3xl font-mono font-extrabold tracking-widest text-forest-900" data-testid="demo-otp-display">
                  {otpObj.demo_otp}
                </div>
                <div className="flex flex-wrap gap-4 text-base text-slate-800 font-medium">
                  <span>{t.otp_expires_in}: <strong>{secondsLeft}s</strong></span>
                  <span>{t.otp_attempts_left}: <strong>{otpObj.attemptsLeft}</strong></span>
                </div>
              </div>
            )}

            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <label className="block">
                <span className="block text-base font-semibold text-slate-800 mb-1">{t.otp_enter}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  data-testid="demo-otp-input"
                  className="touch-target w-full rounded-xl border-2 border-slate-300 px-4 text-xl tracking-widest"
                  placeholder="6-digit Demo OTP"
                />
              </label>
              <button
                type="submit"
                disabled={!otpObj || secondsLeft <= 0 || otpObj.attemptsLeft <= 0}
                className="touch-target w-full rounded-xl bg-forest-700 disabled:bg-slate-400 text-white font-bold text-lg py-3"
              >
                {t.sign_in_btn}
              </button>
            </form>
          </div>
        )}

        {tab === "voice" && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-red-50 border-2 border-red-300 p-4 flex items-start gap-3 text-red-900">
              <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
              <p className="text-base font-semibold">{t.voice_pass_warning}</p>
            </div>
            <p className="text-lg font-bold text-forest-900">{t.voice_pass_phrase}</p>
            <button
              type="button"
              onClick={() => startListening((heard) => checkVoicePassphrase(heard))}
              className="touch-target w-full rounded-xl bg-forest-700 text-white font-bold text-lg py-3 flex items-center justify-center gap-2"
            >
              <Mic className="w-6 h-6" />
              <span>{t.mic_start}</span>
            </button>
            <div className="flex gap-2">
              <input
                type="text"
                value={voicePhraseHeard}
                onChange={(e) => setVoicePhraseHeard(e.target.value)}
                placeholder='Fallback: type "Namaste Saathi"'
                aria-label="Fallback voice passphrase input"
                className="touch-target flex-1 rounded-xl border border-slate-300 px-3 text-base"
              />
              <button
                type="button"
                onClick={() => checkVoicePassphrase(voicePhraseHeard)}
                className="touch-target px-5 rounded-xl bg-slate-800 text-white font-semibold"
              >
                {t.sign_in_btn}
              </button>
            </div>
          </div>
        )}

        {feedback.text && (
          <p
            role="alert"
            className={`mt-4 rounded-xl p-3 text-base font-semibold ${
              feedback.type === "error"
                ? "bg-red-50 text-red-800 border border-red-200"
                : "bg-forest-50 text-forest-900 border border-forest-200"
            }`}
          >
            {feedback.text}
          </p>
        )}
      </section>
    </main>
  );
}
