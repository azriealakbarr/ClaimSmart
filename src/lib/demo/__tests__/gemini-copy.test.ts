import { describe, expect, it } from "vitest";
import type { GeminiDiagnostics } from "@/lib/api/schemas";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { geminiIndicator, geminiToggleCopy, previewBanner } from "@/lib/demo/gemini-copy";
import { auditClaimBundle } from "@/lib/engine/audit-claim";
import { geminiNotCalled } from "@/lib/engine/gemini-client";

const [first] = GOLDEN_CLAIM_BUNDLES;
if (!first) throw new Error("Golden seed is empty");
const report = auditClaimBundle(first, HISTORICAL_CLAIM_LEDGER);

const SETUP = { configured: true, models: ["gemini-2.5-flash", "gemini-2.5-flash-lite"] };

const LIVE: GeminiDiagnostics = {
  status: "live",
  model: "gemini-2.5-flash",
  servedBy: "gemini-2.5-flash",
  httpStatus: 200,
  latencyMs: 480,
  attempts: 1,
  promptTokenCount: 310,
  candidatesTokenCount: 42,
  reason: null,
};

const FAILED: GeminiDiagnostics = {
  ...LIVE,
  status: "fallback",
  model: "gemini-2.5-flash-lite",
  servedBy: null,
  httpStatus: 404,
  attempts: 2,
  promptTokenCount: null,
  candidatesTokenCount: null,
  reason: "Gemini gemini-2.5-flash-lite returned HTTP 404 NOT_FOUND",
};

describe("Gemini copy", () => {
  it("labels the checkbox by mode and key status", () => {
    expect(geminiToggleCopy("api", SETUP)).toEqual({
      label: "Extract narrative signals with gemini-2.5-flash",
      disabled: false,
    });
    expect(geminiToggleCopy("api", { configured: false, models: [] })).toEqual({
      label: "Gemini extraction unavailable (GEMINI_API_KEY not set; using deterministic lexicon)",
      disabled: true,
    });
    expect(geminiToggleCopy("mock", SETUP).disabled).toBe(true);
    expect(geminiToggleCopy("api", null).disabled).toBe(true);
  });

  it("shows Live only after a schema-valid answer, with model and latency", () => {
    expect(geminiIndicator("api", { setup: SETUP, last: LIVE, pending: false })).toEqual({
      tone: "live",
      label: "Gemini Live · gemini-2.5-flash · 480ms",
      detail: "HTTP 200 after 1 attempt, 310 prompt / 42 output tokens.",
    });
    expect(geminiIndicator("api", { setup: SETUP, last: null, pending: false })).toMatchObject({
      tone: "idle",
      label: "Gemini ready · gemini-2.5-flash",
    });
  });

  it("names a reroute when the API reports a different serving model", () => {
    const rerouted = { ...LIVE, servedBy: "gemini-3.5-flash-lite" };
    expect(geminiIndicator("api", { setup: SETUP, last: rerouted, pending: false }).detail).toContain(
      "served by gemini-3.5-flash-lite"
    );
  });

  it("never shows a failed call as live: it names the HTTP status and reason", () => {
    expect(geminiIndicator("api", { setup: SETUP, last: FAILED, pending: false })).toEqual({
      tone: "fallback",
      label: "Gemini fallback · HTTP 404 · gemini-2.5-flash-lite",
      detail: "Gemini gemini-2.5-flash-lite returned HTTP 404 NOT_FOUND. Deterministic lexicon used instead.",
    });
  });

  it("shows analyzing, lexicon-only, and mock states", () => {
    expect(geminiIndicator("api", { setup: SETUP, last: LIVE, pending: true }).tone).toBe("pending");
    expect(geminiIndicator("api", { setup: { configured: false, models: [] }, last: null, pending: false })).toMatchObject({
      tone: "off",
      label: "Lexicon only",
    });
    expect(geminiIndicator("mock", { setup: SETUP, last: LIVE, pending: false }).tone).toBe("off");
  });

  it("names the model on success and the reason on a requested fallback", () => {
    const base = { report, geminiModelUsed: null, fallbackReason: null };
    expect(previewBanner({ ...base, geminiModelUsed: "gemini-2.5-flash", gemini: LIVE }, true)).toMatchObject({
      tone: "fast",
      text: expect.stringContaining("via gemini-2.5-flash in 480 ms"),
    });
    expect(previewBanner({ ...base, fallbackReason: FAILED.reason, gemini: FAILED }, true)).toMatchObject({
      tone: "warn",
      text: expect.stringContaining("HTTP 404 NOT_FOUND"),
    });
    expect(previewBanner({ ...base, gemini: geminiNotCalled("not_requested", null) }, false).tone).toBe("fast");
  });
});
