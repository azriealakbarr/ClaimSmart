import { ClaimListDataSchema, ClaimsQuerySchema } from "@/lib/api/schemas";
import { computeQueueMetrics } from "@/lib/data/queue-metrics";
import { listAuditedClaims, matchesQuery, toSummary } from "@/lib/server/claims";
import { handle, ok, readQuery } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Filtered queue items; `metrics` always describe the whole queue for the KPI strip. */
export function GET(request: Request) {
  return handle(() => {
    const { tier, status, q } = readQuery(request, ClaimsQuerySchema);
    const claims = listAuditedClaims();
    const items = claims
      .filter((c) => !tier || c.report.tier.code === tier)
      .filter((c) => !status || c.verdict === status)
      .filter((c) => matchesQuery(c, q))
      .map(toSummary);
    return ok(ClaimListDataSchema, { items, metrics: computeQueueMetrics(claims) });
  });
}
