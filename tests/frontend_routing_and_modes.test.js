import { describe, expect, it } from "vitest";
import { toggleInteractionMode } from "../frontend/src/utils/modeState.js";
import { parseModeChoice, routeVoiceCommand } from "../frontend/src/utils/voiceCommands.js";
import {
  calculateEmiOffline,
  calculateSavingsOffline,
  checkFraudLinkOffline,
  getDailyTipAndQuizOffline,
  recommendSchemesOffline,
} from "../frontend/src/utils/offlineTools.js";

describe("Mode switching preserves user place", () => {
  it("switches voice <-> text without losing route or params", () => {
    const start = { mode: "voice", route: "calculators", routeParams: { initialTab: "fd" }, speechErrorCount: 3 };
    const toText = toggleInteractionMode(start);
    expect(toText.mode).toBe("text");
    expect(toText.route).toBe("calculators");
    expect(toText.routeParams.initialTab).toBe("fd");
    expect(toText.speechErrorCount).toBe(0);

    const backToVoice = toggleInteractionMode(toText, "voice");
    expect(backToVoice.mode).toBe("voice");
    expect(backToVoice.route).toBe("calculators");
  });
});

describe("Voice command routing across English, Telugu, and Hindi", () => {
  it("parses startup mode answers", () => {
    expect(parseModeChoice("Voice mode please")).toBe("voice");
    expect(parseModeChoice("టెక్స్ట్")).toBe("text");
    expect(parseModeChoice("वॉयस")).toBe("voice");
  });

  it("routes all key banking commands", () => {
    expect(routeVoiceCommand("open scheme finder")).toMatchObject({ type: "navigate", target: "schemes" });
    expect(routeVoiceCommand("calculate EMI")).toMatchObject({ type: "navigate", target: "calculators", param: "emi" });
    expect(routeVoiceCommand("check this link")).toMatchObject({ type: "navigate", target: "fraud" });
    expect(routeVoiceCommand("start scam practice")).toMatchObject({ type: "navigate", target: "security" });
    expect(routeVoiceCommand("read today's tip")).toMatchObject({ type: "navigate", target: "tips", autoRead: true });
    expect(routeVoiceCommand("repeat")).toEqual({ type: "repeat" });
    expect(routeVoiceCommand("stop")).toEqual({ type: "stop" });
    expect(routeVoiceCommand("back")).toEqual({ type: "back" });
    expect(routeVoiceCommand("go home")).toMatchObject({ type: "navigate", target: "home" });
  });
});

describe("Offline calculators & fraud link checker parity", () => {
  it("computes EMI and FD/RD offline accurately", () => {
    const emi = calculateEmiOffline({ principal: 100000, annual_rate: 12, tenure_months: 12 });
    expect(emi.monthly_emi).toBeCloseTo(8884.88, 1);
    const rd = calculateSavingsOffline({ calc_type: "rd", amount: 1000, annual_rate: 6.5, years: 1 });
    expect(rd.total_deposited).toBe(12000);
    expect(rd.maturity_value).toBeGreaterThan(12400);
  });

  it("detects phishing, lookalikes, IP links, and official sites offline without claiming 100% safe", () => {
    const official = checkFraudLinkOffline("https://sbi.co.in");
    expect(official.status).toBe("Matches official site");
    expect(official.advice.toLowerCase()).not.toContain("100% safe");

    expect(checkFraudLinkOffline("https://hdfcbamk.com").status).toBe("Suspicious");
    expect(checkFraudLinkOffline("http://bit.ly/sbi-kyc").status).toBe("Suspicious");
    expect(checkFraudLinkOffline("http://192.168.1.10/login").status).toBe("Suspicious");
    expect(checkFraudLinkOffline("https://examplevillagecoop.org").status).toBe("Cannot verify");
  });

  it("recommends schemes and rotates 66 tips deterministically offline", () => {
    const schemes = recommendSchemesOffline({ age: 30, occupation: "farmer", is_farmer: true, lang: "en" });
    expect(schemes.some((s) => s.id === "kcc")).toBe(true);

    const tipA = getDailyTipAndQuizOffline("en", "2026-12-19");
    const tipB = getDailyTipAndQuizOffline("en", "2026-12-20");
    expect(tipA.quiz_questions).toHaveLength(3);
    expect(tipA.tip_of_day.id).not.toBe(tipB.tip_of_day.id);
  });
});
