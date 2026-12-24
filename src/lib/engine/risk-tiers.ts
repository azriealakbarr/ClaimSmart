export type RiskTierCode = "FAST_TRACK" | "TIER_1_CODER_WARNING" | "TIER_2_AUDITOR_FLAG";

export interface RiskTierMeta {
  code: RiskTierCode;
  shortLabel: string;
  gatekeeperAction: string;
  tone: "fast" | "warn" | "crit";
}

/** Lowest score routed to the Tier 1 coder desk. */
export const TIER_1_MIN_SCORE = 20;
/** Lowest score escalated to the Tier 2 payer audit cockpit. */
export const TIER_2_MIN_SCORE = 60;

/**
 * Single source of truth for Risk Score (0-100) -> Two-Tier Gatekeeper routing.
 * UI components must NEVER hardcode numeric tier thresholds.
 */
export function getRiskTierMeta(score: number): RiskTierMeta {
  if (score < TIER_1_MIN_SCORE) {
    return {
      code: "FAST_TRACK",
      shortLabel: "Fast-Track (< 20)",
      gatekeeperAction: "Straight-Through Processing to Payment Queue",
      tone: "fast",
    };
  }
  if (score < TIER_2_MIN_SCORE) {
    return {
      code: "TIER_1_CODER_WARNING",
      shortLabel: "Tier 1 Coder Warning (20-59)",
      gatekeeperAction: "Hold at Hospital Coder Desk for Clinical Clarification",
      tone: "warn",
    };
  }
  return {
    code: "TIER_2_AUDITOR_FLAG",
    shortLabel: "Tier 2 Auditor Flag (>= 60)",
    gatekeeperAction: "Escalate to Payer Audit Cockpit with FHIR Evidence Trail",
    tone: "crit",
  };
}
