import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { applySuggestedClinicalFix, auditClaimBundle, type ExplainableAuditReport } from "@/lib/engine/audit-claim";
import type { ClaimBundle } from "@/lib/fhir/schemas";

interface AuditedClaim {
  bundle: ClaimBundle;
  report: ExplainableAuditReport;
}

/** Golden fixture plus its engine report, so landing copy never types a score or value by hand. */
export function auditedGolden(claimId: string): AuditedClaim | null {
  const bundle = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
  return bundle ? { bundle, report: auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER) } : null;
}

/** The claim carried by the Living Claim Folio. */
const FOLIO_CLAIM_ID = "CLM-2026-0104";

interface FolioClaim {
  submitted: AuditedClaim;
  /** Same bundle after the engine's own suggested clinical fix, re-audited. */
  corrected: AuditedClaim;
}

function buildFolioClaim(): FolioClaim | null {
  const submitted = auditedGolden(FOLIO_CLAIM_ID);
  if (!submitted?.report.suggestedFix) return null;
  const bundle = applySuggestedClinicalFix(submitted.bundle, submitted.report.suggestedFix);
  return { submitted, corrected: { bundle, report: auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER) } };
}

export const FOLIO_CLAIM = buildFolioClaim();

export const usd = (value: number) => `$${value.toLocaleString("en-US")}`;
