import { HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle, type ExplainableAuditReport } from "@/lib/engine/audit-claim";
import { ClaimBundleSchema, type ClaimBundle } from "@/lib/fhir/schemas";

export type ValidationState =
  | { kind: "VALID"; report: ExplainableAuditReport; resourceSummary: string }
  | { kind: "ERROR"; issues: string[] }
  | { kind: "EMPTY" };

/** One line of the "Audit findings" breakdown under a valid bundle. */
interface AuditFindingLine {
  key: string;
  code: string;
  title: string;
  /** `+N` risk points for rule findings, the recommended action for DUR alerts. */
  detail: string;
  tone: "crit" | "warn";
}

interface AuditFindingsBreakdown {
  findings: AuditFindingLine[];
  durAlerts: AuditFindingLine[];
  /** `true` when the bundle triggered no rule finding and no DUR alert. */
  clean: boolean;
}

function summarizeResources(bundle: ClaimBundle): string {
  return `${bundle.conditions.length} Condition · ${bundle.observations.length} Observation · ${bundle.procedures.length} Procedure · ${bundle.medicationRequests.length} MedicationRequest · 1 Composition`;
}

/** Schema-checks pasted bundle JSON and, when valid, runs the deterministic audit on it. */
export function validateBundleText(inputText: string): ValidationState {
  if (!inputText.trim()) return { kind: "EMPTY" };
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(inputText);
  } catch (err) {
    return {
      kind: "ERROR",
      issues: [err instanceof Error ? `JSON syntax: ${err.message}` : "JSON syntax: unreadable input"],
    };
  }
  const checked = ClaimBundleSchema.safeParse(parsedJson);
  if (!checked.success) {
    return {
      kind: "ERROR",
      issues: checked.error.issues.map((i) => `${i.path.join(".") || "root"}: ${i.message}`),
    };
  }
  return {
    kind: "VALID",
    report: auditClaimBundle(checked.data, HISTORICAL_CLAIM_LEDGER),
    resourceSummary: summarizeResources(checked.data),
  };
}

/** Rule findings (code, title, `+points`) and DUR alerts (medication, recommended action). */
export function auditFindingsBreakdown(report: ExplainableAuditReport): AuditFindingsBreakdown {
  const tone = (severity: "CRITICAL" | "WARNING" | "INFO"): AuditFindingLine["tone"] =>
    severity === "CRITICAL" ? "crit" : "warn";
  const findings = report.findings.map((finding) => ({
    key: `finding-${finding.id}`,
    code: finding.id,
    title: finding.title,
    detail: `+${finding.scoreContribution}`,
    tone: tone(finding.severity),
  }));
  const durAlerts = report.durAlerts.map((alert) => ({
    key: `dur-${alert.id}`,
    code: alert.id,
    title: alert.medicationDisplay,
    detail: alert.recommendedAction,
    tone: tone(alert.severity),
  }));
  return { findings, durAlerts, clean: findings.length === 0 && durAlerts.length === 0 };
}

/** `HH:MM:SS` in local time, for the "Validated" stamp. */
export function formatValidatedAt(date: Date): string {
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}
