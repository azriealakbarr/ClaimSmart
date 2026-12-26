import type {
  AuditDecisionLogEntry,
  ErrorCode,
  GeminiDiagnostics,
  QueueMetrics,
  VerdictStatus,
} from "@/lib/api/schemas";
import type { OperatorRole } from "@/lib/demo/operators";
import type { ExplainableAuditReport } from "@/lib/engine/audit-claim";
import type { ClarificationAudience, ClarificationDraft } from "@/lib/engine/clinical-clarification";
import type { ClaimBundle } from "@/lib/fhir/schemas";

/** `api` reads and writes `/api/v1/*`; `mock` runs the engine in the browser on localStorage. */
export type DataMode = "api" | "mock";

export type AdjudicationVerdict = "APPROVED_BY_AUDITOR" | "ADJUSTED_TO_BASE_DRG" | "ADDENDUM_REQUESTED";

export interface QueueItem {
  bundle: ClaimBundle;
  report: ExplainableAuditReport;
  verdict: VerdictStatus;
  verdictNote: string | null;
}

/** Everything the workspace views render: queue, KPI strip, and the append-only trail. */
export interface SandboxSnapshot {
  items: QueueItem[];
  metrics: QueueMetrics;
  /** Newest first. */
  decisionLog: AuditDecisionLogEntry[];
}

export interface SubmitOutcome {
  verdict: VerdictStatus;
  report: ExplainableAuditReport;
}

/** Server pre-audit plus which extractor answered. Mock mode always reports the lexicon. */
export interface PreviewOutcome {
  report: ExplainableAuditReport;
  geminiModelUsed: string | null;
  fallbackReason: string | null;
  gemini: GeminiDiagnostics;
}

export interface ClarificationOutcome {
  draft: ClarificationDraft;
  gemini: GeminiDiagnostics;
}

/** Server Gemini setup from `GET /api/v1/meta`. Mock mode is never configured. */
export interface GeminiSetup {
  configured: boolean;
  /** Models tried in order, for example `["gemini-3.5-flash-lite", "gemini-3.8-flash"]`. */
  models: string[];
}

export interface CsvExport {
  filename: string;
  blob: Blob;
}

/**
 * `live`: the last `GET /api/v1/events` poll answered. `connecting`: first poll pending or the
 * last one failed. `paused`: tab hidden, polling stopped. `local`: mock mode, tabs sync over storage.
 */
export type SyncStatus = "connecting" | "live" | "paused" | "local";

export interface SandboxAdapter {
  readonly mode: DataMode;
  loadSnapshot(): Promise<SandboxSnapshot>;
  loadRole(): Promise<OperatorRole>;
  setRole(role: OperatorRole): Promise<OperatorRole>;
  previewClaim(
    bundle: ClaimBundle,
    useGeminiExtractor: boolean,
    signal?: AbortSignal
  ): Promise<PreviewOutcome>;
  /** Whether the server holds a `GEMINI_API_KEY`, and which models it tries. */
  loadGeminiStatus(): Promise<GeminiSetup>;
  /** Physician query or payer rationale drafted from the deterministic report. Writes nothing. */
  draftClarification(
    bundle: ClaimBundle,
    audience: ClarificationAudience,
    useGemini: boolean
  ): Promise<ClarificationOutcome>;
  submitClaim(bundle: ClaimBundle, coderNote: string): Promise<SubmitOutcome>;
  recordVerdict(claimId: string, verdict: AdjudicationVerdict, note: string): Promise<void>;
  resetSandbox(): Promise<void>;
  exportAuditCsv(): Promise<CsvExport>;
  /** Calls `onChange` when another tab or operator may have changed the sandbox. Returns an unsubscribe. */
  subscribe(onChange: () => void, onStatus: (status: SyncStatus) => void): () => void;
}

/** Failure with the `/api/v1` error code, so views can react to `FORBIDDEN` the same way in both modes. */
export class DataError extends Error {
  constructor(
    readonly code: ErrorCode | "NETWORK",
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export function isForbidden(error: unknown): error is DataError {
  return error instanceof DataError && error.code === "FORBIDDEN";
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected error.";
}
