import { ClarificationDataSchema, ClarificationRequestSchema } from "@/lib/api/schemas";
import { auditClaimBundle } from "@/lib/engine/audit-claim";
import { draftClarification } from "@/lib/engine/clinical-clarification";
import { readGeminiApiKey } from "@/lib/engine/gemini-client";
import { listHistoricalLedger } from "@/lib/server/db";
import { handle, ok, readJsonBody } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Stateless physician query / payer rationale drafter. The deterministic engine scores the
 * bundle first; the draft only explains that report. Writes nothing, emits no event.
 */
export function POST(request: Request) {
  return handle(async () => {
    const { bundle, audience, useGemini } = await readJsonBody(request, ClarificationRequestSchema);
    const report = auditClaimBundle(bundle, listHistoricalLedger());
    const { draft, gemini } = await draftClarification(bundle, report, audience, useGemini);
    return ok(ClarificationDataSchema, { draft, gemini, geminiConfigured: readGeminiApiKey() !== null });
  });
}
