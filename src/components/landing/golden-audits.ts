import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle, type ExplainableAuditReport } from "@/lib/engine/audit-claim";
import type { ClaimBundle } from "@/lib/fhir/schemas";

export interface AuditedClaim {
  bundle: ClaimBundle;
  report: ExplainableAuditReport;
}

/** Golden fixture plus its engine report, so landing copy never types a score or value by hand. */
export function auditedGolden(claimId: string): AuditedClaim | null {
  const bundle = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
  return bundle ? { bundle, report: auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER) } : null;
}
