import type { AuditDecisionLogEntry, AuditedClaimSummary, Session } from "@/lib/api/schemas";
import { routingVerdict, VERDICT_LABELS } from "@/lib/data/queue-metrics";
import { auditClaimBundle, type ExplainableAuditReport } from "@/lib/engine/audit-claim";
import type { ClaimBundle } from "@/lib/fhir/schemas";
import {
  commitClaimChange,
  findClaimRecord,
  listClaimRecords,
  listHistoricalLedger,
  type ClaimRecord,
} from "@/lib/server/db";
import { ApiError } from "@/lib/server/http";

interface AuditedClaim extends ClaimRecord {
  report: ExplainableAuditReport;
}

function audit(record: ClaimRecord): AuditedClaim {
  return { ...record, report: auditClaimBundle(record.bundle, listHistoricalLedger()) };
}

export function listAuditedClaims(): AuditedClaim[] {
  return listClaimRecords().map(audit);
}

export function getAuditedClaim(claimId: string): AuditedClaim {
  const record = findClaimRecord(claimId);
  if (!record) throw new ApiError("NOT_FOUND", `Claim ${claimId} was not found.`);
  return audit(record);
}

export function toSummary(claim: AuditedClaim): AuditedClaimSummary {
  const { bundle, report } = claim;
  const primary = bundle.conditions.find((c) => c.role === "primary") ?? bundle.conditions[0];
  return {
    claimId: bundle.claim.claimId,
    patientInitials: bundle.patient.displayInitials,
    patientPseudonymToken: report.patientPseudonymToken,
    facilityId: bundle.encounter.facilityId,
    facilityName: bundle.encounter.facilityName,
    primaryIcd10: primary?.icd10Code ?? "",
    drgCode: bundle.claim.drgCode,
    claimedTariffUsd: bundle.claim.claimedTariffUsd,
    baseTariffUsd: bundle.claim.baseTariffUsd,
    tariffVarianceUsd: report.tariffVarianceUsd,
    totalScore: report.totalScore,
    tier: report.tier.code,
    tierLabel: report.tier.shortLabel,
    subScores: report.subScores,
    findingCount: report.findings.length,
    durAlertCount: report.durAlerts.length,
    verdict: claim.verdict,
    verdictNote: claim.verdictNote,
    updatedAt: claim.updatedAt,
  };
}

/** Case-insensitive search across claim ID, facility, and ICD-10 code or display. */
export function matchesQuery(claim: AuditedClaim, q: string | undefined): boolean {
  const needle = q?.trim().toLowerCase();
  if (!needle) return true;
  const { bundle } = claim;
  return (
    bundle.claim.claimId.toLowerCase().includes(needle) ||
    bundle.encounter.facilityName.toLowerCase().includes(needle) ||
    bundle.conditions.some(
      (c) => c.icd10Code.toLowerCase().includes(needle) || c.display.toLowerCase().includes(needle)
    )
  );
}

/** Coder resubmission: re-audits the edited bundle and routes it by its new tier. */
export function submitClaim(
  claimId: string,
  bundle: ClaimBundle,
  coderNote: string | undefined,
  session: Session
): { claim: AuditedClaim; logEntry: AuditDecisionLogEntry } {
  if (bundle.claim.claimId !== claimId) {
    throw new ApiError("UNPROCESSABLE", "Bundle claim.claimId must match the claim in the URL.", {
      "bundle.claim.claimId": `Expected ${claimId}`,
    });
  }
  const stored = getAuditedClaim(claimId).bundle;
  if (
    bundle.claim.baseTariffUsd !== stored.claim.baseTariffUsd ||
    bundle.patient.nationalIdRaw !== stored.patient.nationalIdRaw
  ) {
    throw new ApiError("UNPROCESSABLE", "Base tariff and patient identifier cannot be changed on submit.");
  }

  const report = auditClaimBundle(bundle, listHistoricalLedger());
  const verdict = routingVerdict(report);
  const note =
    coderNote || `Submitted at risk ${report.totalScore}: ${report.tier.shortLabel.toLowerCase()}.`;
  const logEntry = commitClaimChange({
    bundle,
    verdict,
    verdictNote: note,
    event: "claim.submitted",
    logEntry: {
      claimId,
      action: "SUBMITTED",
      actorRole: session.role,
      actorName: session.actorName,
      verdict,
      note,
      riskScore: report.totalScore,
      tariffUsd: bundle.claim.claimedTariffUsd,
    },
  });
  return { claim: getAuditedClaim(claimId), logEntry };
}

/** Payer adjudication. `ADJUSTED_TO_BASE_DRG` rewrites the claim header to the base tier. */
export function adjudicateClaim(
  claimId: string,
  verdict: "APPROVED_BY_AUDITOR" | "ADJUSTED_TO_BASE_DRG" | "ADDENDUM_REQUESTED",
  note: string,
  session: Session
): { claim: AuditedClaim; updatedTariffUsd: number; logEntry: AuditDecisionLogEntry } {
  const current = getAuditedClaim(claimId);
  const bundle: ClaimBundle =
    verdict === "ADJUSTED_TO_BASE_DRG"
      ? {
          ...current.bundle,
          claim: {
            ...current.bundle.claim,
            drgCode: current.bundle.claim.baseDrgCode,
            claimedTariffUsd: current.bundle.claim.baseTariffUsd,
          },
        }
      : current.bundle;
  const finalNote = note || `${VERDICT_LABELS[verdict]}.`;
  const logEntry = commitClaimChange({
    bundle,
    verdict,
    verdictNote: finalNote,
    event: "claim.adjudicated",
    logEntry: {
      claimId,
      action: "ADJUDICATED",
      actorRole: session.role,
      actorName: session.actorName,
      verdict,
      note: finalNote,
      riskScore: current.report.totalScore,
      tariffUsd: bundle.claim.claimedTariffUsd,
    },
  });
  return { claim: getAuditedClaim(claimId), updatedTariffUsd: bundle.claim.claimedTariffUsd, logEntry };
}
