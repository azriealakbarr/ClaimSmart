import { SnapshotDataSchema } from "@/lib/api/schemas";
import { computeQueueMetrics } from "@/lib/data/queue-metrics";
import { listAuditedClaims } from "@/lib/server/claims";
import { listAuditLog } from "@/lib/server/db";
import { handle, ok } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Whole workspace state from one request, so one function instance answers for the queue,
 * the metrics, and the decision trail. Separate list and detail requests can land on
 * different serverless instances and disagree with each other.
 */
export function GET() {
  return handle(() => {
    const claims = listAuditedClaims();
    return ok(SnapshotDataSchema, {
      items: claims.map((claim) => ({
        bundle: claim.bundle,
        report: claim.report,
        verdict: claim.verdict,
        verdictNote: claim.verdictNote,
        updatedAt: claim.updatedAt,
      })),
      metrics: computeQueueMetrics(claims),
      decisionLog: listAuditLog({}),
    });
  });
}
