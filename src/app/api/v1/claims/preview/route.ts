import { PreviewDataSchema, PreviewRequestSchema } from "@/lib/api/schemas";
import { auditClaimBundle } from "@/lib/engine/audit-claim";
import { extractClinicalSignalsWithOptionalGemini } from "@/lib/engine/llm-extractor";
import { listHistoricalLedger } from "@/lib/server/db";
import { handle, ok, readJsonBody } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Stateless pre-audit: reads the historical ledger, writes nothing, emits no event. */
export function POST(request: Request) {
  return handle(async () => {
    const { bundle, useGeminiExtractor } = await readJsonBody(request, PreviewRequestSchema);
    const { signals, geminiModelUsed, fallbackReason, gemini } = await extractClinicalSignalsWithOptionalGemini(
      bundle.composition.clinicalNarrative,
      useGeminiExtractor
    );
    const report = auditClaimBundle(bundle, listHistoricalLedger(), signals);
    return ok(PreviewDataSchema, { report, geminiModelUsed, fallbackReason, gemini });
  });
}
