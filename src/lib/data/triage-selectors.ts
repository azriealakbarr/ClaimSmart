import type { QueueItem } from "@/lib/data/types";
import { getRiskTierMeta, type RiskTierCode, type RiskTierMeta } from "@/lib/engine/risk-tiers";

/**
 * Single source of truth for the payer triage queue. Pill counts, table rows, the header
 * summary, and the active selection are all computed here from one `DerivedClaim[]` with the
 * same predicates, so they cannot disagree.
 */

export type TriageTier = "payer_review" | "coder_hold" | "fast_track";
export type TriageStatus = "needs_decision" | "resolved";
export type TierFilter = "all" | TriageTier;
export type StatusFilter = "all" | TriageStatus;

export const TRIAGE_TIER_BY_CODE: Record<RiskTierCode, TriageTier> = {
  TIER_2_AUDITOR_FLAG: "payer_review",
  TIER_1_CODER_WARNING: "coder_hold",
  FAST_TRACK: "fast_track",
};

interface DerivedClaim {
  claimId: string;
  item: QueueItem;
  /** Risk score clamped to an integer in 0..100. */
  effectiveScore: number;
  /** Always `getRiskTierMeta(effectiveScore)`, never a stored tier string. */
  effectiveTier: TriageTier;
  tierMeta: RiskTierMeta;
  /** `needs_decision` only while the verdict is `PENDING_REVIEW`. */
  effectiveStatus: TriageStatus;
}

export function deriveClaimItem(item: QueueItem): DerivedClaim {
  const raw = Number.isFinite(item.report.totalScore) ? item.report.totalScore : 0;
  const effectiveScore = Math.min(100, Math.max(0, Math.round(raw)));
  const tierMeta = getRiskTierMeta(effectiveScore);
  return {
    claimId: item.bundle.claim.claimId,
    item,
    effectiveScore,
    effectiveTier: TRIAGE_TIER_BY_CODE[tierMeta.code],
    tierMeta,
    effectiveStatus: item.verdict === "PENDING_REVIEW" ? "needs_decision" : "resolved",
  };
}

export function deriveClaims(items: readonly QueueItem[]): DerivedClaim[] {
  return items.map(deriveClaimItem);
}

function matchesTier(claim: DerivedClaim, filter: TierFilter): boolean {
  return filter === "all" || claim.effectiveTier === filter;
}

function matchesStatus(claim: DerivedClaim, filter: StatusFilter): boolean {
  return filter === "all" || claim.effectiveStatus === filter;
}

/** Case-insensitive match on claim ID, facility, or ICD-10 code / display. Blank matches all. */
function matchesSearch(claim: DerivedClaim, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const { bundle } = claim.item;
  return (
    claim.claimId.toLowerCase().includes(needle) ||
    bundle.encounter.facilityName.toLowerCase().includes(needle) ||
    bundle.conditions.some(
      (c) => c.icd10Code.toLowerCase().includes(needle) || c.display.toLowerCase().includes(needle)
    )
  );
}

export interface TriageView {
  tier: TierFilter;
  status: StatusFilter;
  query: string;
}

export const ALL_CLAIMS_VIEW: TriageView = { tier: "all", status: "all", query: "" };

export function filterClaims(claims: readonly DerivedClaim[], view: TriageView): DerivedClaim[] {
  return claims.filter(
    (c) => matchesTier(c, view.tier) && matchesStatus(c, view.status) && matchesSearch(c, view.query)
  );
}

interface TriageCounts {
  allTiers: number;
  payerReview: number;
  coderHold: number;
  fastTrack: number;
  allStatuses: number;
  needsDecision: number;
  resolved: number;
}

/**
 * Pill counts, faceted: each tier pill counts the claims that pill would show with the
 * current status and search, and each status pill does the same with the current tier.
 * So a pill's number always equals the rows that appear after clicking it. With the other
 * axis on `all` and an empty search, they are the plain queue totals.
 */
export function computeTriageCounts(claims: readonly DerivedClaim[], view: TriageView): TriageCounts {
  const count = (tier: TierFilter, status: StatusFilter) => filterClaims(claims, { ...view, tier, status }).length;
  return {
    allTiers: count("all", view.status),
    payerReview: count("payer_review", view.status),
    coderHold: count("coder_hold", view.status),
    fastTrack: count("fast_track", view.status),
    allStatuses: count(view.tier, "all"),
    needsDecision: count(view.tier, "needs_decision"),
    resolved: count(view.tier, "resolved"),
  };
}

export const TIER_COUNT_KEY: Record<TierFilter, keyof TriageCounts> = {
  all: "allTiers",
  payer_review: "payerReview",
  coder_hold: "coderHold",
  fast_track: "fastTrack",
};

export const STATUS_COUNT_KEY: Record<StatusFilter, keyof TriageCounts> = {
  all: "allStatuses",
  needs_decision: "needsDecision",
  resolved: "resolved",
};

/**
 * Claim to show in the dossier. Keeps the selection while it is visible. When it leaves the
 * view (for example a decision moved it out of `Needs decision`), picks the next visible claim
 * in queue order, else the previous one, else `null` for an empty view.
 */
export function pickActiveClaimId(
  queueOrder: readonly string[],
  visibleIds: readonly string[],
  selectedId: string | null
): string | null {
  if (visibleIds.length === 0) return null;
  if (selectedId !== null && visibleIds.includes(selectedId)) return selectedId;
  const position = selectedId === null ? -1 : queueOrder.indexOf(selectedId);
  if (position < 0) return visibleIds[0] ?? null;
  const visible = new Set(visibleIds);
  const after = queueOrder.slice(position + 1).find((id) => visible.has(id));
  if (after) return after;
  const before = queueOrder
    .slice(0, position)
    .reverse()
    .find((id) => visible.has(id));
  return before ?? visibleIds[0] ?? null;
}
