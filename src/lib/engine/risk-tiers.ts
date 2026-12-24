export type RiskTierCode = "FAST_TRACK" | "TIER_1_CODER_WARNING" | "TIER_2_AUDITOR_FLAG";

export interface RiskTierMeta {
  code: RiskTierCode;
  shortLabel: string;
  rangeLabel: string;
  gatekeeperAction: string;
  tone: "fast" | "warn" | "crit";
}

/** Lowest score routed to the Tier 1 coder desk. */
export const TIER_1_MIN_SCORE = 20;
/** Lowest score escalated to the Tier 2 payer audit cockpit. */
export const TIER_2_MIN_SCORE = 60;

const FAST_TRACK: RiskTierMeta = {
  code: "FAST_TRACK",
  shortLabel: "Fast-track",
  rangeLabel: "0-19",
  gatekeeperAction: "Straight-through to payment",
  tone: "fast",
};

const CODER_HOLD: RiskTierMeta = {
  code: "TIER_1_CODER_WARNING",
  shortLabel: "Coder hold",
  rangeLabel: "20-59",
  gatekeeperAction: "Hold at casemix desk for a clinical query",
  tone: "warn",
};

const PAYER_REVIEW: RiskTierMeta = {
  code: "TIER_2_AUDITOR_FLAG",
  shortLabel: "Payer review",
  rangeLabel: "60-100",
  gatekeeperAction: "Pend for payer DRG validation with FHIR evidence",
  tone: "crit",
};

/** All tiers, lowest risk first, for queue filters and legends. */
export const RISK_TIERS: readonly RiskTierMeta[] = [FAST_TRACK, CODER_HOLD, PAYER_REVIEW];

/**
 * Single source of truth for Risk Score (0-100) -> Two-Tier Gatekeeper routing.
 * UI components must NEVER hardcode numeric tier thresholds.
 */
export function getRiskTierMeta(score: number): RiskTierMeta {
  if (score < TIER_1_MIN_SCORE) {
    return FAST_TRACK;
  }
  if (score < TIER_2_MIN_SCORE) {
    return CODER_HOLD;
  }
  return PAYER_REVIEW;
}
