import type { GeminiDiagnostics } from "@/lib/api/schemas";
import type { DataMode, GeminiSetup, PreviewOutcome } from "@/lib/data/types";

interface GeminiToggleCopy {
  label: string;
  disabled: boolean;
}

/** Label and state of the "extract with Gemini" checkbox for the current mode and key status. */
export function geminiToggleCopy(mode: DataMode, setup: GeminiSetup | null): GeminiToggleCopy {
  if (mode === "mock") {
    return { label: "Gemini extraction (requires API mode; mock uses deterministic lexicon)", disabled: true };
  }
  if (setup === null) return { label: "Gemini extraction (checking GEMINI_API_KEY)", disabled: true };
  if (!setup.configured) {
    return { label: "Gemini extraction unavailable (GEMINI_API_KEY not set; using deterministic lexicon)", disabled: true };
  }
  return { label: `Extract narrative signals with ${setup.models[0] ?? "Gemini"}`, disabled: false };
}

type IndicatorTone = "live" | "fallback" | "pending" | "idle" | "off";

interface GeminiIndicator {
  tone: IndicatorTone;
  label: string;
  /** Longer line for the tooltip and screen readers: tokens, rerouting, or the exact failure. */
  detail: string;
}

function tokenLine(d: GeminiDiagnostics): string {
  if (d.promptTokenCount === null && d.candidatesTokenCount === null) return "token counts not reported";
  return `${d.promptTokenCount ?? 0} prompt / ${d.candidatesTokenCount ?? 0} output tokens`;
}

/**
 * Status chip for the AI extractor. A failed call is always shown as a fallback with its
 * reason, never as live output; `live` only follows a call that returned schema-valid JSON.
 */
export function geminiIndicator(
  mode: DataMode,
  state: { setup: GeminiSetup | null; last: GeminiDiagnostics | null; pending: boolean }
): GeminiIndicator {
  if (mode === "mock") return { tone: "off", label: "Lexicon only", detail: "Mock mode runs offline; Gemini needs api mode." };
  const { setup, last, pending } = state;
  if (setup === null) return { tone: "idle", label: "Checking Gemini", detail: "Reading GET /api/v1/meta." };
  if (!setup.configured) {
    return { tone: "off", label: "Lexicon only", detail: "GEMINI_API_KEY is not set on the server." };
  }
  const primary = setup.models[0] ?? "gemini";
  if (pending) return { tone: "pending", label: `Gemini analyzing · ${primary}`, detail: `Trying ${setup.models.join(", then ")}.` };
  if (last?.status === "live" && last.model) {
    const rerouted = last.servedBy && !last.servedBy.startsWith(last.model) ? `, served by ${last.servedBy}` : "";
    return {
      tone: "live",
      label: `Gemini Live · ${last.model} · ${last.latencyMs}ms`,
      detail: `HTTP 200 after ${last.attempts} attempt${last.attempts === 1 ? "" : "s"}, ${tokenLine(last)}${rerouted}.`,
    };
  }
  if (last?.status === "fallback") {
    const status = last.httpStatus === null ? "no response" : `HTTP ${last.httpStatus}`;
    return {
      tone: "fallback",
      label: `Gemini fallback · ${status}${last.model ? ` · ${last.model}` : ""}`,
      detail: `${last.reason ?? "Gemini call failed"}. Deterministic lexicon used instead.`,
    };
  }
  return { tone: "idle", label: `Gemini ready · ${primary}`, detail: `Key set. No Gemini call yet in this tab; fallback ${setup.models[1] ?? "none"}.` };
}

interface PreviewBanner {
  text: string;
  tone: "fast" | "warn";
}

/**
 * Status banner after `Run pre-audit`. A requested Gemini run that fell back names the reason
 * instead of silently reporting `deterministic-lexicon`.
 */
export function previewBanner(outcome: PreviewOutcome, geminiRequested: boolean): PreviewBanner {
  const { report, gemini, fallbackReason } = outcome;
  const tail = `${report.rulesEvaluatedCount} rules, risk ${report.totalScore}.`;
  if (gemini.status === "live" && gemini.model) {
    return {
      text: `Pre-audit: gemini-structured extraction via ${gemini.model} in ${gemini.latencyMs} ms (${tokenLine(gemini)}), ${tail}`,
      tone: "fast",
    };
  }
  if (geminiRequested && (gemini.reason ?? fallbackReason)) {
    return {
      text: `Gemini fallback: ${gemini.reason ?? fallbackReason}. Pre-audit used deterministic-lexicon extraction, ${tail}`,
      tone: "warn",
    };
  }
  return { text: `Pre-audit: ${report.clinicalSignals.extractionMode} extraction, ${tail}`, tone: "fast" };
}
