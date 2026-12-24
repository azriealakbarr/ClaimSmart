import type { QueueMetrics, VerdictStatus } from "@/lib/api/schemas";
import type { ExplainableAuditReport } from "@/lib/engine/audit-claim";
import type { RiskTierCode } from "@/lib/engine/risk-tiers";
import type { ClaimBundle } from "@/lib/fhir/schemas";

/** Minimum shape needed to summarize a queue: shared by the server store and the mock adapter. */
interface ScoredClaim {
  bundle: ClaimBundle;
  report: ExplainableAuditReport;
  verdict: VerdictStatus;
}

export function countByTier(claims: readonly ScoredClaim[]): Record<RiskTierCode, number> {
  const counts: Record<RiskTierCode, number> = {
    FAST_TRACK: 0,
    TIER_1_CODER_WARNING: 0,
    TIER_2_AUDITOR_FLAG: 0,
  };
  for (const claim of claims) counts[claim.report.tier.code] += 1;
  return counts;
}

export function computeQueueMetrics(claims: readonly ScoredClaim[]): QueueMetrics {
  const total = claims.length;
  const scoreSum = claims.reduce((sum, c) => sum + c.report.totalScore, 0);
  return {
    total,
    byTier: countByTier(claims),
    pendingReview: claims.filter((c) => c.verdict === "PENDING_REVIEW").length,
    averageScore: total === 0 ? 0 : Math.round((scoreSum / total) * 10) / 10,
    totalClaimedUsd: claims.reduce((sum, c) => sum + c.bundle.claim.claimedTariffUsd, 0),
    totalTariffVarianceUsd: claims.reduce((sum, c) => sum + c.report.tariffVarianceUsd, 0),
  };
}

/** Routing verdict for a fresh submission: fast-track clears, everything else pends. */
export function routingVerdict(report: ExplainableAuditReport): VerdictStatus {
  return report.tier.code === "FAST_TRACK" ? "APPROVED_FAST_TRACK" : "PENDING_REVIEW";
}

export const VERDICT_LABELS: Record<VerdictStatus, string> = {
  PENDING_REVIEW: "Pended",
  APPROVED_FAST_TRACK: "Auto-approved",
  APPROVED_BY_AUDITOR: "Approved as billed",
  ADJUSTED_TO_BASE_DRG: "Adjusted to base DRG",
  ADDENDUM_REQUESTED: "Addendum requested",
};
