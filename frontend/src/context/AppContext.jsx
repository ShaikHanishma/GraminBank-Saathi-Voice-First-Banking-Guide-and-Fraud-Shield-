import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import enDict from "@data/translations/en.json";
import teDict from "@data/translations/te.json";
import hiDict from "@data/translations/hi.json";
import { idbGet, idbSet } from "../utils/indexedDb";
import { toggleInteractionMode } from "../utils/modeState";
import { parseModeChoice, routeVoiceCommand } from "../utils/voiceCommands";

const TRANSLATIONS = { en: enDict, te: teDict, hi: hiDict };
const SPEECH_LOCALES = { en: "en-IN", te: "te-IN", hi: "hi-IN" };
export const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [lang, setLangState] = useState("en");
  const [mode, setModeState] = useState("text"); // 'voice' | 'text'
  const [speechRate, setSpeechRateState] = useState(1.0);
  const [stage, setStage] = useState("splash"); // 'splash' | 'mode_select' | 'auth' | 'app'
  const [route, setRoute] = useState("home");
  const [routeParams, setRouteParams] = useState({});
  const [history, setHistory] = useState([]);

  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);

  const [assistantCaption, setAssistantCaption] = useState("");
  const [userCaption, setUserCaption] = useState("");
  const [listening, setListening] = useState(false);
  const [sttErrorCount, setSttErrorCount] = useState(0);
  const [sttUnsupportedNotice, setSttUnsupportedNotice] = useState("");
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [sensitiveAlert, setSensitiveAlert] = useState("");
  const [queuedChatPrompt, setQueuedChatPrompt] = useState("");

  const lastSpokenRef = useRef("");
  const recognitionRef = useRef(null);
  const prefsLoadedRef = useRef(false);

  // Load saved preferences from IndexedDB
  useEffect(() => {
    (async () => {
      const savedLang = await idbGet("pref_lang", "en");
      const savedMode = await idbGet("pref_mode", "text");
      const savedRate = await idbGet("pref_speech_rate", 1.0);
      if (TRANSLATIONS[savedLang]) setLangState(savedLang);
      if (savedMode === "voice" || savedMode === "text") setModeState(savedMode);
      if (typeof savedRate === "number") setSpeechRateState(savedRate);
      prefsLoadedRef.current = true;
    })();
  }, []);

  // Online/offline listeners
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // PWA Install prompt listener
  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (!installPrompt) return false;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") {
      setInstallPrompt(null);
      setInstalled(true);
    }
    return outcome === "accepted";
  }, [installPrompt]);

  const setLang = useCallback((nextLang) => {
    if (!TRANSLATIONS[nextLang]) return;
    setLangState(nextLang);
    idbSet("pref_lang", nextLang);
  }, []);

  const setSpeechRate = useCallback((rate) => {
    const clamped = Math.max(0.7, Math.min(1.4, Number(rate)));
    setSpeechRateState(clamped);
    idbSet("pref_speech_rate", clamped);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speak = useCallback(
    (text, { force = false, langOverride = null } = {}) => {
      if (!text) return;
      const targetLang = langOverride || lang;
      setAssistantCaption(text);
      lastSpokenRef.current = text;
      if (!force && mode !== "voice") return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        utt.lang = SPEECH_LOCALES[targetLang] || "en-IN";
        utt.rate = speechRate;
        window.speechSynthesis.speak(utt);
      } catch {
        // Ignore TTS failure gracefully while keeping captions visible
      }
    },
    [lang, mode, speechRate]
  );

  const repeatLastSpoken = useCallback(() => {
    if (lastSpokenRef.current) {
      speak(lastSpokenRef.current, { force: true });
    }
  }, [speak]);

  const setMode = useCallback(
    (nextMode) => {
      const updated = toggleInteractionMode(
        { mode, route, routeParams, speechErrorCount: sttErrorCount },
        nextMode
      );
      setModeState(updated.mode);
      setSttErrorCount(updated.speechErrorCount);
      idbSet("pref_mode", updated.mode);
      if (updated.mode === "text") {
        stopSpeaking();
      }
    },
    [mode, route, routeParams, sttErrorCount, stopSpeaking]
  );

  const navigate = useCallback(
    (nextRoute, params = {}) => {
      setHistory((prev) => (route !== nextRoute ? [...prev.slice(-15), { route, routeParams }] : prev));
      setRoute(nextRoute);
      setRouteParams(params);
      setPendingConfirm(null);
    },
    [route, routeParams]
  );

  const goBack = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) {
        setRoute("home");
        setRouteParams({});
        return prev;
      }
      const last = prev[prev.length - 1];
      setRoute(last.route);
      setRouteParams(last.routeParams || {});
      return prev.slice(0, -1);
    });
  }, []);

  const executeVoiceAction = useCallback(
    (action) => {
      if (!action || action.type === "noop") return;
      if (action.type === "stop") {
        stopSpeaking();
        return;
      }
      if (action.type === "repeat") {
        repeatLastSpoken();
        return;
      }
      if (action.type === "back") {
        goBack();
        return;
      }
      if (action.type === "confirm_yes" && pendingConfirm) {
        const fn = pendingConfirm.onConfirm;
        setPendingConfirm(null);
        fn();
        return;
      }
      if (action.type === "confirm_no" && pendingConfirm) {
        setPendingConfirm(null);
        speak(TRANSLATIONS[lang].no_cancel);
        return;
      }
      if (action.type === "set_lang") {
        setLang(action.lang);
        return;
      }
      if (action.type === "set_mode") {
        if (action.confirmRequired && mode === "voice") {
          setPendingConfirm({
            label: `${TRANSLATIONS[lang].confirm_action} (${TRANSLATIONS[lang].switch_to_text})`,
            onConfirm: () => setMode(action.mode),
          });
          speak(`${TRANSLATIONS[lang].confirm_action} ${TRANSLATIONS[lang].switch_to_text}`);
        } else {
          setMode(action.mode);
        }
        return;
      }
      if (action.type === "open_help") {
        setHelpOpen(true);
        return;
      }
      if (action.type === "navigate") {
        const doNav = () => navigate(action.target, action.param ? { initialTab: action.param, autoRead: action.autoRead } : { autoRead: action.autoRead });
        if (action.confirmRequired && mode === "voice") {
          const targetName = TRANSLATIONS[lang]?.nav?.[action.target] || action.target;
          setPendingConfirm({
            label: `${TRANSLATIONS[lang].confirm_action} → ${targetName}`,
            onConfirm: doNav,
          });
          speak(`${TRANSLATIONS[lang].confirm_action} ${targetName}`);
        } else {
          doNav();
        }
        return;
      }
      if (action.type === "ask_agent") {
        setQueuedChatPrompt(action.query);
        navigate("chat");
      }
    },
    [goBack, lang, mode, navigate, pendingConfirm, repeatLastSpoken, setLang, setMode, speak, stopSpeaking]
  );

  const startListening = useCallback(
    (onCustomResult = null) => {
      if (typeof window === "undefined") return;
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec || !isOnline) {
        setSttUnsupportedNotice(
          !isOnline
            ? "Offline mode: live voice recognition is unavailable offline, please type below (spoken output stays available)."
            : "Voice input is not supported in this browser; please type instead."
        );
        return;
      }
      setSttUnsupportedNotice("");
      try {
        if (recognitionRef.current) {
          recognitionRef.current.abort();
        }
        const rec = new SpeechRec();
        recognitionRef.current = rec;
        rec.lang = SPEECH_LOCALES[lang] || "en-IN";
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        setListening(true);
        setUserCaption("...");

        let finalTranscript = "";
        rec.onresult = (event) => {
          let interim = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const tr = event.results[i][0].transcript;
            if (event.results[i].isFinal) finalTranscript += tr;
            else interim += tr;
          }
          const combined = (finalTranscript || interim).trim();
          setUserCaption(combined);

          // Client-side early safety interruption if user speaks OTP/PIN aloud
          if (/\b(?:otp|pin|cvv|password)\b.*\b\d{3,8}\b/i.test(combined)) {
            rec.stop();
            setListening(false);
            const warn = "STOP! Never speak or share your OTP, PIN, CVV, or password!";
            setSensitiveAlert(warn);
            speak(warn, { force: true });
            return;
          }

          if (finalTranscript.trim()) {
            setSttErrorCount(0);
            if (onCustomResult) {
              onCustomResult(finalTranscript.trim());
            } else if (stage === "mode_select") {
              const chosen = parseModeChoice(finalTranscript.trim());
              if (chosen) {
                setMode(chosen);
                setStage("auth");
              } else {
                setSttErrorCount((c) => c + 1);
              }
            } else if (stage === "app") {
              const action = routeVoiceCommand(finalTranscript.trim());
              executeVoiceAction(action);
            }
          }
        };

        rec.onerror = () => {
          setListening(false);
          setSttErrorCount((c) => c + 1);
        };

        rec.onend = () => {
          setListening(false);
        };

        rec.start();
      } catch {
        setListening(false);
        setSttErrorCount((c) => c + 1);
      }
    },
    [executeVoiceAction, isOnline, lang, setMode, speak, stage]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setListening(false);
  }, []);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t: TRANSLATIONS[lang] || TRANSLATIONS.en,
      mode,
      setMode,
      speechRate,
      setSpeechRate,
      stage,
      setStage,
      route,
      routeParams,
      navigate,
      goBack,
      canGoBack: history.length > 0,
      isOnline,
      guideOpen,
      setGuideOpen,
      helpOpen,
      setHelpOpen,
      installPrompt,
      installed,
      triggerInstall,
      assistantCaption,
      userCaption,
      listening,
      startListening,
      stopListening,
      sttErrorCount,
      setSttErrorCount,
      sttUnsupportedNotice,
      pendingConfirm,
      setPendingConfirm,
      executeVoiceAction,
      speak,
      stopSpeaking,
      repeatLastSpoken,
      sensitiveAlert,
      setSensitiveAlert,
      queuedChatPrompt,
      setQueuedChatPrompt,
    }),
    [
      lang, setLang, mode, setMode, speechRate, setSpeechRate, stage, route, routeParams,
      navigate, goBack, history.length, isOnline, guideOpen, helpOpen, installPrompt,
      installed, triggerInstall, assistantCaption, userCaption, listening, startListening,
      stopListening, sttErrorCount, sttUnsupportedNotice, pendingConfirm, executeVoiceAction,
      speak, stopSpeaking, repeatLastSpoken, sensitiveAlert, queuedChatPrompt,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
