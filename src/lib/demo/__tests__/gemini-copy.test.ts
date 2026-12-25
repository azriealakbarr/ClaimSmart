import { describe, expect, it } from "vitest";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { geminiStatusLabel, geminiToggleCopy, previewBanner } from "@/lib/demo/gemini-copy";
import { auditClaimBundle } from "@/lib/engine/audit-claim";

const [first] = GOLDEN_CLAIM_BUNDLES;
if (!first) throw new Error("Golden seed is empty");
const report = auditClaimBundle(first, HISTORICAL_CLAIM_LEDGER);

describe("Coder Gemini copy", () => {
  it("labels the checkbox by mode and key status", () => {
    expect(geminiToggleCopy("api", true)).toEqual({
      label: "Extract narrative signals with Gemini Flash",
      disabled: false,
    });
    expect(geminiToggleCopy("api", false)).toEqual({
      label: "Gemini extraction unavailable (GEMINI_API_KEY not set; using deterministic lexicon)",
      disabled: true,
    });
    expect(geminiToggleCopy("mock", true)).toEqual({
      label: "Gemini extraction (requires API mode; mock uses deterministic lexicon)",
      disabled: true,
    });
  });

  it("shows the generic Flash chip until a model has answered", () => {
    expect(geminiStatusLabel("api", true, null)).toBe("Gemini Flash ready");
    expect(geminiStatusLabel("api", true, "gemini-flash-latest")).toBe("gemini-flash-latest ready");
    expect(geminiStatusLabel("api", false, null)).toBe("Lexicon only (no GEMINI_API_KEY)");
  });

  it("names the model on success and the reason on a requested fallback", () => {
    expect(previewBanner({ report, geminiModelUsed: "gemini-2.5-flash", fallbackReason: null }, true)).toMatchObject({
      tone: "fast",
      text: expect.stringContaining("via gemini-2.5-flash"),
    });
    expect(
      previewBanner(
        { report, geminiModelUsed: null, fallbackReason: "Gemini gemini-2.5-flash returned HTTP 404 NOT_FOUND" },
        true
      )
    ).toMatchObject({ tone: "warn", text: expect.stringContaining("HTTP 404 NOT_FOUND") });
    expect(previewBanner({ report, geminiModelUsed: null, fallbackReason: null }, false).tone).toBe("fast");
  });
});
