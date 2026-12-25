import { VerdictDataSchema, VerdictRequestSchema } from "@/lib/api/schemas";
import { adjudicateClaim } from "@/lib/server/claims";
import { handle, ok, readJsonBody } from "@/lib/server/http";
import { requireRole } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ claimId: string }>;
}

export function POST(request: Request, { params }: RouteContext) {
  return handle(async () => {
    const session = requireRole(
      request,
      ["auditor", "admin"],
      "Only a payer verifier or sandbox administrator can record a Tier 2 verdict."
    );
    const { claimId } = await params;
    const { verdict, note } = await readJsonBody(request, VerdictRequestSchema);
    const { claim, updatedTariffUsd, logEntry } = adjudicateClaim(claimId, verdict, note, session);
    return ok(VerdictDataSchema, {
      claimId,
      verdict,
      updatedTariffUsd,
      logEntry,
      bundle: claim.bundle,
      report: claim.report,
    });
  });
}
