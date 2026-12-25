import { MetaDataSchema, MetaQuerySchema } from "@/lib/api/schemas";
import { SANDBOX_SHIFT } from "@/lib/demo/operators";
import { CLAIMSMART_ENGINE_VERSION } from "@/lib/engine/audit-claim";
import { countByTier } from "@/lib/data/queue-metrics";
import { readGeminiApiKey, resolveGeminiModelChain } from "@/lib/engine/gemini-client";
import { listAuditedClaims } from "@/lib/server/claims";
import { countAuditLog, getSeededAt } from "@/lib/server/db";
import { handle, ok, readQuery } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return handle(() => {
    const { facilityId } = readQuery(request, MetaQuerySchema);
    const claims = listAuditedClaims().filter(
      (c) => !facilityId || c.bundle.encounter.facilityId === facilityId
    );
    return ok(MetaDataSchema, {
      engineVersion: CLAIMSMART_ENGINE_VERSION,
      snapshotLabel: `Simulated FHIR Sandbox · ${SANDBOX_SHIFT.shift} ${SANDBOX_SHIFT.snapshot}`,
      seededAt: getSeededAt(),
      geminiConfigured: readGeminiApiKey() !== null,
      geminiModels: resolveGeminiModelChain().models,
      counts: {
        claims: claims.length,
        byTier: countByTier(claims),
        pendingReview: claims.filter((c) => c.verdict === "PENDING_REVIEW").length,
        auditLogEntries: countAuditLog(),
      },
    });
  });
}
