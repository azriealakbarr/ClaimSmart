import { describe, expect, it } from "vitest";
import { GOLDEN_CLAIM_BUNDLES } from "@/lib/demo/scenarios";
import { auditFindingsBreakdown, formatValidatedAt, validateBundleText } from "@/lib/fhir/validate-bundle";

function presetText(claimId: string): string {
  const bundle = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
  if (!bundle) throw new Error(`Missing golden bundle ${claimId}`);
  return JSON.stringify(bundle, null, 2);
}

function validReport(text: string) {
  const state = validateBundleText(text);
  if (state.kind !== "VALID") throw new Error(`Expected VALID, got ${state.kind}`);
  return state.report;
}

describe("FHIR Inspector validation summary", () => {
  it("lists every rule finding of preset 0104 with its code, title, and +points", () => {
    const report = validReport(presetText("CLM-2026-0104"));
    const breakdown = auditFindingsBreakdown(report);

    expect(report.totalScore).toBe(84);
    expect(breakdown.clean).toBe(false);
    expect(breakdown.findings).toHaveLength(report.findings.length);
    expect(breakdown.findings.map((line) => line.code)).toEqual(report.findings.map((f) => f.id));
    expect(breakdown.findings.map((line) => line.detail)).toEqual(
      report.findings.map((f) => `+${f.scoreContribution}`)
    );
    expect(breakdown.findings.some((line) => line.code === "UPCODE-R57.1")).toBe(true);
    expect(breakdown.findings.every((line) => line.title.length > 0)).toBe(true);
  });

  it("re-running unchanged input yields the same findings, so only the run stamp can change", () => {
    const text = presetText("CLM-2026-0104");
    expect(auditFindingsBreakdown(validReport(text))).toEqual(auditFindingsBreakdown(validReport(text)));
  });

  it("lists DUR alerts with their recommended action", () => {
    const flagged = GOLDEN_CLAIM_BUNDLES.map((b) => validReport(JSON.stringify(b))).find(
      (report) => report.durAlerts.length > 0
    );
    if (!flagged) throw new Error("The golden seed must include a DUR alert");
    const breakdown = auditFindingsBreakdown(flagged);
    expect(breakdown.durAlerts.map((line) => line.code)).toEqual(flagged.durAlerts.map((a) => a.id));
    expect(breakdown.durAlerts.map((line) => line.detail)).toEqual(flagged.durAlerts.map((a) => a.recommendedAction));
  });

  it("marks a fast-track claim as clean", () => {
    const report = validReport(presetText("CLM-2026-0121"));
    expect(report.totalScore).toBe(0);
    expect(auditFindingsBreakdown(report)).toEqual({ findings: [], durAlerts: [], clean: true });
  });

  it("reports empty, syntax, and schema failures", () => {
    expect(validateBundleText("   ")).toEqual({ kind: "EMPTY" });
    const syntax = validateBundleText("{ not json");
    expect(syntax.kind === "ERROR" && syntax.issues[0]?.startsWith("JSON syntax:")).toBe(true);
    const schema = validateBundleText(JSON.stringify({ resourceType: "Bundle", conditions: [] }));
    expect(schema.kind).toBe("ERROR");
  });

  it("formats the validated time as zero-padded HH:MM:SS", () => {
    expect(formatValidatedAt(new Date(2026, 0, 2, 7, 5, 9))).toBe("07:05:09");
    expect(formatValidatedAt(new Date(2026, 0, 2, 23, 59, 0))).toBe("23:59:00");
  });
});
