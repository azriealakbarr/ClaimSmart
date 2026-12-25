import type { DataMode, PreviewOutcome } from "@/lib/data/types";

/** `null` while `GET /api/v1/meta` has not answered yet. */
type GeminiAvailability = boolean | null;

interface GeminiToggleCopy {
  label: string;
  disabled: boolean;
}

/** Label and state of the "extract with Gemini" checkbox for the current mode and key status. */
export function geminiToggleCopy(mode: DataMode, configured: GeminiAvailability): GeminiToggleCopy {
  if (mode === "mock") {
    return { label: "Gemini extraction (requires API mode; mock uses deterministic lexicon)", disabled: true };
  }
  if (configured === null) return { label: "Gemini extraction (checking GEMINI_API_KEY)", disabled: true };
  return configured
    ? { label: "Extract narrative signals with Gemini Flash", disabled: false }
    : { label: "Gemini extraction unavailable (GEMINI_API_KEY not set; using deterministic lexicon)", disabled: true };
}

/** Top-right status chip: the model that last answered, or the generic Flash label. */
export function geminiStatusLabel(
  mode: DataMode,
  configured: GeminiAvailability,
  activeModel: string | null
): string {
  if (mode === "mock") return "Lexicon only (mock mode)";
  if (configured === null) return "Checking Gemini";
  if (!configured) return "Lexicon only (no GEMINI_API_KEY)";
  return activeModel ? `${activeModel} ready` : "Gemini Flash ready";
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
  const { report, geminiModelUsed, fallbackReason } = outcome;
  const tail = `${report.rulesEvaluatedCount} rules, risk ${report.totalScore}.`;
  if (geminiModelUsed) {
    return { text: `Pre-audit: gemini-structured extraction via ${geminiModelUsed}, ${tail}`, tone: "fast" };
  }
  if (geminiRequested && fallbackReason) {
    return {
      text: `Gemini fallback: ${fallbackReason}. Pre-audit used deterministic-lexicon extraction, ${tail}`,
      tone: "warn",
    };
  }
  return { text: `Pre-audit: ${report.clinicalSignals.extractionMode} extraction, ${tail}`, tone: "fast" };
}
