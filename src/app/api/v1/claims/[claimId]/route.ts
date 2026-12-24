import { ClaimDetailDataSchema, SubmitClaimDataSchema, SubmitClaimRequestSchema } from "@/lib/api/schemas";
import { getAuditedClaim, submitClaim } from "@/lib/server/claims";
import { listAuditLog } from "@/lib/server/db";
import { handle, ok, readJsonBody } from "@/lib/server/http";
import { requireRole } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ claimId: string }>;
}

export function GET(_request: Request, { params }: RouteContext) {
  return handle(async () => {
    const { claimId } = await params;
    const claim = getAuditedClaim(claimId);
    return ok(ClaimDetailDataSchema, {
      bundle: claim.bundle,
      report: claim.report,
      verdict: claim.verdict,
      history: listAuditLog({ claimId }),
    });
  });
}

export function PUT(request: Request, { params }: RouteContext) {
  return handle(async () => {
    const session = requireRole(
      request,
      ["coder", "admin"],
      "Only a hospital coder or sandbox administrator can submit claim bundles."
    );
    const { claimId } = await params;
    const { bundle, coderNote } = await readJsonBody(request, SubmitClaimRequestSchema);
    const { claim, logEntry } = submitClaim(claimId, bundle, coderNote, session);
    return ok(SubmitClaimDataSchema, {
      bundle: claim.bundle,
      report: claim.report,
      verdict: claim.verdict,
      logEntry,
    });
  });
}
