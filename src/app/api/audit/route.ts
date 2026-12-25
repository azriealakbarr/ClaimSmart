import { NextResponse } from "next/server";
import { z } from "zod";
import { HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle } from "@/lib/engine/audit-claim";
import { readGeminiApiKey } from "@/lib/engine/gemini-client";
import { extractClinicalSignalsWithOptionalGemini } from "@/lib/engine/llm-extractor";
import { ClaimBundleSchema } from "@/lib/fhir/schemas";

const AuditApiRequestSchema = z.object({
  bundle: ClaimBundleSchema,
  useGeminiExtractor: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  try {
    const json: unknown = await request.json();
    const parsed = AuditApiRequestSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid HL7 FHIR R4 claim bundle payload.",
            issues: parsed.error.issues.map((issue) => ({
              path: issue.path.join("."),
              message: issue.message,
            })),
          },
        },
        { status: 400 }
      );
    }

    const { signals } = await extractClinicalSignalsWithOptionalGemini(
      parsed.data.bundle.composition.clinicalNarrative,
      parsed.data.useGeminiExtractor
    );

    const report = auditClaimBundle(parsed.data.bundle, HISTORICAL_CLAIM_LEDGER, signals);

    return NextResponse.json({
      success: true,
      geminiConfigured: readGeminiApiKey() !== null,
      data: report,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "BAD_JSON",
          message: "Request body could not be parsed as valid JSON.",
        },
      },
      { status: 400 }
    );
  }
}
