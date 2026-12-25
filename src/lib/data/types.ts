import type {
  AuditDecisionLogEntry,
  ErrorCode,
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
}

export interface CsvExport {
  filename: string;
  blob: Blob;
}

/** `live`: SSE open. `connecting`: opening or retrying. `local`: mock mode, tabs sync over storage. */
export type SyncStatus = "connecting" | "live" | "local";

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
  /** `true` when the server holds a `GEMINI_API_KEY`. Always `false` in mock mode. */
  loadGeminiStatus(): Promise<boolean>;
  /** Physician query or payer rationale drafted from the deterministic report. Writes nothing. */
  draftClarification(
    bundle: ClaimBundle,
    audience: ClarificationAudience,
    useGemini: boolean
  ): Promise<ClarificationDraft>;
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
