import { z } from "zod";
import { ClaimBundleSchema } from "@/lib/fhir/schemas";

/** Demo operator roles accepted by `/api/v1/*` (cookie or `X-Demo-Role` header). */
export const ApiRoleSchema = z.enum(["coder", "auditor", "admin"]);
export type ApiRole = z.infer<typeof ApiRoleSchema>;

/** Roles that can author an audit log entry. `system` is the rules engine at seed time. */
const LogActorRoleSchema = z.enum(["coder", "auditor", "admin", "system"]);

const RiskTierCodeSchema = z.enum(["FAST_TRACK", "TIER_1_CODER_WARNING", "TIER_2_AUDITOR_FLAG"]);

export const VerdictStatusSchema = z.enum([
  "PENDING_REVIEW",
  "APPROVED_FAST_TRACK",
  "APPROVED_BY_AUDITOR",
  "ADJUSTED_TO_BASE_DRG",
  "ADDENDUM_REQUESTED",
]);
export type VerdictStatus = z.infer<typeof VerdictStatusSchema>;

/** Tier 2 adjudication decisions a payer verifier can record. */
const AdjudicationVerdictSchema = z.enum([
  "APPROVED_BY_AUDITOR",
  "ADJUSTED_TO_BASE_DRG",
  "ADDENDUM_REQUESTED",
]);

export const ErrorCodeSchema = z.enum([
  "BAD_REQUEST",
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "UNPROCESSABLE",
  "INTERNAL",
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

// ---------------------------------------------------------------------------
// Engine report (mirrors `ExplainableAuditReport` in `src/lib/engine/audit-claim.ts`)
// ---------------------------------------------------------------------------

const ExplainableAuditReportSchema = z.object({
  claimId: z.string(),
  totalScore: z.number().int().min(0).max(100),
  tier: z.object({
    code: RiskTierCodeSchema,
    shortLabel: z.string(),
    rangeLabel: z.string(),
    gatekeeperAction: z.string(),
    tone: z.enum(["fast", "warn", "crit"]),
  }),
  subScores: z.object({
    clinicalCode: z.number(),
    crossClaim: z.number(),
    dur: z.number(),
  }),
  tariffVarianceUsd: z.number(),
  patientPseudonymToken: z.string().startsWith("sha256:"),
  patientPseudonymHashHex: z.string().regex(/^[0-9a-f]{64}$/),
  clinicalSignals: z.object({
    assertsHemodynamicStability: z.boolean(),
    negatesShockOrHypotension: z.boolean(),
    mentionsMildDehydrationOnly: z.boolean(),
    mentionsShockResuscitation: z.boolean(),
    evidenceQuotes: z.array(z.string()),
    extractionMode: z.enum(["deterministic-lexicon", "gemini-structured"]),
  }),
  evidenceChecklist: z.array(
    z.object({
      id: z.string(),
      icd10Code: z.string(),
      requirementLabel: z.string(),
      fhirResourceRef: z.string(),
      observedValueSummary: z.string(),
      satisfied: z.boolean(),
    })
  ),
  findings: z.array(
    z.object({
      id: z.string(),
      module: z.enum(["CLINICAL_CODE_MATCHER", "CROSS_CLAIM_GRAPH", "REALTIME_DUR"]),
      severity: z.enum(["CRITICAL", "WARNING", "INFO"]),
      scoreContribution: z.number(),
      title: z.string(),
      explanation: z.string(),
      fhirReferences: z.array(z.string()),
    })
  ),
  crossClaimTimeline: z.array(
    z.object({
      claimId: z.string(),
      facilityName: z.string(),
      classCode: z.enum(["IMP", "AMB", "EMER"]),
      primaryIcd10: z.string(),
      startDate: z.string(),
      endDate: z.string(),
      isCurrentClaim: z.boolean(),
      conflictKind: z.enum(["NONE", "INPATIENT_OVERLAP", "DUPLICATE_EPISODE"]),
    })
  ),
  durAlerts: z.array(
    z.object({
      id: z.string(),
      category: z.enum([
        "DUPLICATE_THERAPY",
        "DRUG_INTERACTION",
        "QUOTA_EXCEEDED",
        "INDICATION_MISMATCH",
      ]),
      severity: z.enum(["CRITICAL", "WARNING"]),
      medicationDisplay: z.string(),
      genericIngredient: z.string(),
      detail: z.string(),
      recommendedAction: z.string(),
      fhirRef: z.string(),
    })
  ),
  suggestedFix: z
    .object({
      summary: z.string(),
      removeConditionIcd10Codes: z.array(z.string()),
      removeMedicationIngredients: z.array(z.string()),
      targetDrgCode: z.string(),
      targetTariffUsd: z.number(),
    })
    .nullable(),
  engineVersion: z.string(),
  rulesEvaluatedCount: z.number().int().nonnegative(),
});

// ---------------------------------------------------------------------------
// Shared resources
// ---------------------------------------------------------------------------

export const SessionSchema = z.object({
  actorName: z.string(),
  role: ApiRoleSchema,
  facilityId: z.string(),
  facilityName: z.string(),
});
export type Session = z.infer<typeof SessionSchema>;

export const AuditDecisionLogEntrySchema = z.object({
  id: z.number().int().positive(),
  claimId: z.string(),
  action: z.enum(["AUTO_ROUTED", "SUBMITTED", "ADJUDICATED"]),
  actorRole: LogActorRoleSchema,
  actorName: z.string(),
  verdict: VerdictStatusSchema,
  note: z.string(),
  riskScore: z.number().int().min(0).max(100),
  tariffUsd: z.number().nonnegative(),
  timestampIso: z.string().datetime(),
});
export type AuditDecisionLogEntry = z.infer<typeof AuditDecisionLogEntrySchema>;

const TierCountsSchema = z.object({
  FAST_TRACK: z.number().int().nonnegative(),
  TIER_1_CODER_WARNING: z.number().int().nonnegative(),
  TIER_2_AUDITOR_FLAG: z.number().int().nonnegative(),
});

const AuditedClaimSummarySchema = z.object({
  claimId: z.string(),
  patientInitials: z.string(),
  patientPseudonymToken: z.string().startsWith("sha256:"),
  facilityId: z.string(),
  facilityName: z.string(),
  primaryIcd10: z.string(),
  drgCode: z.string(),
  claimedTariffUsd: z.number().nonnegative(),
  baseTariffUsd: z.number().nonnegative(),
  tariffVarianceUsd: z.number(),
  totalScore: z.number().int().min(0).max(100),
  tier: RiskTierCodeSchema,
  tierLabel: z.string(),
  subScores: ExplainableAuditReportSchema.shape.subScores,
  findingCount: z.number().int().nonnegative(),
  durAlertCount: z.number().int().nonnegative(),
  verdict: VerdictStatusSchema,
  verdictNote: z.string().nullable(),
  updatedAt: z.string().datetime(),
});
export type AuditedClaimSummary = z.infer<typeof AuditedClaimSummarySchema>;

const QueueMetricsSchema = z.object({
  total: z.number().int().nonnegative(),
  byTier: TierCountsSchema,
  pendingReview: z.number().int().nonnegative(),
  averageScore: z.number().nonnegative(),
  totalClaimedUsd: z.number().nonnegative(),
  totalTariffVarianceUsd: z.number(),
});
export type QueueMetrics = z.infer<typeof QueueMetricsSchema>;

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export const MetaQuerySchema = z.object({
  facilityId: z.string().trim().min(1).optional(),
});

export const SetRoleRequestSchema = z.object({ role: ApiRoleSchema }).strict();

export const ClaimsQuerySchema = z.object({
  tier: RiskTierCodeSchema.optional(),
  status: VerdictStatusSchema.optional(),
  q: z.string().trim().max(120).optional(),
});

export const PreviewRequestSchema = z
  .object({
    bundle: ClaimBundleSchema,
    useGeminiExtractor: z.boolean().optional().default(false),
  })
  .strict();

export const SubmitClaimRequestSchema = z
  .object({
    bundle: ClaimBundleSchema,
    coderNote: z.string().trim().max(500).optional(),
  })
  .strict();

export const VerdictRequestSchema = z
  .object({
    verdict: AdjudicationVerdictSchema,
    note: z.string().trim().max(500),
  })
  .strict();

const ClarificationAudienceSchema = z.enum(["physician_query", "payer_determination"]);

export const ClarificationRequestSchema = z
  .object({
    bundle: ClaimBundleSchema,
    audience: ClarificationAudienceSchema,
    useGemini: z.boolean().optional().default(false),
  })
  .strict();

/** `since` is the last event ID this tab has seen; omit it to get a baseline cursor. */
export const EventsQuerySchema = z.object({
  since: z.coerce.number().int().nonnegative().optional(),
});

export const AuditLogQuerySchema = z.object({
  claimId: z.string().trim().min(1).optional(),
  actorRole: LogActorRoleSchema.optional(),
});

// ---------------------------------------------------------------------------
// Response `data` payloads
// ---------------------------------------------------------------------------

const GeminiModelIdSchema = z.custom<`gemini-${string}`>(
  (value) => typeof value === "string" && /^gemini-[a-z0-9.-]+$/.test(value)
);

/**
 * What happened on the Gemini call behind a response, so the UI never presents a failed call
 * as AI output. `live`: a model answered with schema-valid JSON. `fallback`: Gemini was called
 * and failed (`reason` says why). `not_configured`: no `GEMINI_API_KEY`. `not_requested`: off.
 */
export const GeminiDiagnosticsSchema = z.object({
  status: z.enum(["live", "fallback", "not_configured", "not_requested"]),
  /** Model that answered (`live`) or the last model tried (`fallback`). */
  model: GeminiModelIdSchema.nullable(),
  /** `modelVersion` reported by the API, which can differ from `model` when Google reroutes an ID. */
  servedBy: z.string().nullable(),
  httpStatus: z.number().int().nullable(),
  latencyMs: z.number().int().nonnegative(),
  attempts: z.number().int().nonnegative(),
  promptTokenCount: z.number().int().nonnegative().nullable(),
  candidatesTokenCount: z.number().int().nonnegative().nullable(),
  reason: z.string().nullable(),
});
export type GeminiDiagnostics = z.infer<typeof GeminiDiagnosticsSchema>;

export const MetaDataSchema = z.object({
  engineVersion: z.string(),
  snapshotLabel: z.string(),
  seededAt: z.string().datetime(),
  geminiConfigured: z.boolean(),
  /** Models the server tries in order (`GEMINI_MODEL` or the default, then the fallback). */
  geminiModels: z.array(GeminiModelIdSchema),
  counts: z.object({
    claims: z.number().int().nonnegative(),
    byTier: TierCountsSchema,
    pendingReview: z.number().int().nonnegative(),
    auditLogEntries: z.number().int().nonnegative(),
  }),
});

export const ClaimListDataSchema = z.object({
  items: z.array(AuditedClaimSummarySchema),
  metrics: QueueMetricsSchema,
});

export const ClaimDetailDataSchema = z.object({
  bundle: ClaimBundleSchema,
  report: ExplainableAuditReportSchema,
  verdict: VerdictStatusSchema,
  history: z.array(AuditDecisionLogEntrySchema),
});

export const PreviewDataSchema = z.object({
  report: ExplainableAuditReportSchema,
  /** Gemini model that extracted the narrative signals, `null` for the deterministic lexicon. */
  geminiModelUsed: z.string().nullable().optional(),
  /** Why a requested Gemini extraction fell back to the lexicon. Never contains the API key. */
  fallbackReason: z.string().nullable().optional(),
  gemini: GeminiDiagnosticsSchema,
});

/** Any Gemini model ID (`gemini-3.5-flash-lite`, `gemini-3.8-flash`, ...) or the deterministic template. */
const GenerationModeSchema = z.union([z.literal("deterministic-template"), GeminiModelIdSchema]);

export const ClarificationDataSchema = z.object({
  draft: z.object({
    audience: ClarificationAudienceSchema,
    subject: z.string().min(1).max(160),
    memo: z.string().min(1).max(500),
    citedFhirRefs: z.array(z.string()),
    generationMode: GenerationModeSchema,
  }),
  geminiConfigured: z.boolean(),
  gemini: GeminiDiagnosticsSchema,
});

export const SubmitClaimDataSchema = z.object({
  bundle: ClaimBundleSchema,
  report: ExplainableAuditReportSchema,
  verdict: VerdictStatusSchema,
  logEntry: AuditDecisionLogEntrySchema,
});

export const VerdictDataSchema = z.object({
  claimId: z.string(),
  verdict: AdjudicationVerdictSchema,
  updatedTariffUsd: z.number().nonnegative(),
  logEntry: AuditDecisionLogEntrySchema,
  /** Stored bundle and re-audited report after the decision, so clients can apply it without a refetch. */
  bundle: ClaimBundleSchema,
  report: ExplainableAuditReportSchema,
});

export const AuditLogListDataSchema = z.object({ items: z.array(AuditDecisionLogEntrySchema) });

export const ResetDataSchema = z.object({
  resetAt: z.string().datetime(),
  claimCount: z.number().int().nonnegative(),
});

export const ServerEventTypeSchema = z.enum(["claim.submitted", "claim.adjudicated", "demo.reset"]);
export type ServerEventType = z.infer<typeof ServerEventTypeSchema>;

export const ServerEventSchema = z.object({
  id: z.number().int().positive(),
  type: ServerEventTypeSchema,
  claimId: z.string().nullable(),
  at: z.string().datetime(),
});
export type ServerEvent = z.infer<typeof ServerEventSchema>;

export const EventsDataSchema = z.object({
  /** Highest event ID on the instance that answered (or the last one returned when truncated). */
  cursor: z.number().int().nonnegative(),
  events: z.array(ServerEventSchema),
  polledAt: z.string().datetime(),
});
export type EventsData = z.infer<typeof EventsDataSchema>;

/** `GET /api/v1/snapshot`: queue, metrics, and decision trail read by one instance in one request. */
export const SnapshotDataSchema = z.object({
  items: z.array(
    z.object({
      bundle: ClaimBundleSchema,
      report: ExplainableAuditReportSchema,
      verdict: VerdictStatusSchema,
      verdictNote: z.string().nullable(),
      updatedAt: z.string().datetime(),
    })
  ),
  metrics: QueueMetricsSchema,
  decisionLog: z.array(AuditDecisionLogEntrySchema),
});
