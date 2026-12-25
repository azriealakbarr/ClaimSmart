import { z } from "zod";
import {
  AuditLogListDataSchema,
  ClarificationDataSchema,
  ClaimDetailDataSchema,
  ClaimListDataSchema,
  ErrorCodeSchema,
  MetaDataSchema,
  PreviewDataSchema,
  ResetDataSchema,
  ServerEventSchema,
  ServerEventTypeSchema,
  SessionSchema,
  SubmitClaimDataSchema,
  VerdictDataSchema,
  type AuditDecisionLogEntry,
} from "@/lib/api/schemas";
import { computeQueueMetrics } from "@/lib/data/queue-metrics";
import { API_ROLE_FOR_OPERATOR, operatorForApiRole } from "@/lib/demo/operators";
import { DataError, type QueueItem, type SandboxAdapter, type SandboxSnapshot } from "@/lib/data/types";

const API_BASE = "/api/v1";

const ErrorEnvelopeSchema = z.object({
  success: z.literal(false),
  error: z.object({ code: ErrorCodeSchema, message: z.string() }),
});

function successEnvelope<S extends z.ZodTypeAny>(data: S) {
  return z.object({ success: z.literal(true), data });
}

/** Minimal `EventSource` surface, so tests can feed the real SSE route without a browser. */
export interface EventSourceLike {
  addEventListener(type: string, listener: (event: { data?: unknown }) => void): void;
  close(): void;
}

interface LiveAdapterOptions {
  fetch?: typeof fetch;
  createEventSource?: (url: string) => EventSourceLike;
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

async function failureFrom(response: Response): Promise<DataError> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = ErrorEnvelopeSchema.safeParse(body);
  if (parsed.success) {
    return new DataError(parsed.data.error.code, parsed.data.error.message, response.status);
  }
  return new DataError("INTERNAL", `Server responded ${response.status}.`, response.status);
}

/** `at` of an SSE frame's JSON `data`, or `undefined` when the frame carries none. */
function eventTime(data: unknown): string | undefined {
  if (typeof data !== "string") return undefined;
  try {
    const parsed = ServerEventSchema.safeParse(JSON.parse(data));
    return parsed.success ? parsed.data.at : undefined;
  } catch {
    return undefined;
  }
}

function filenameFrom(disposition: string | null): string {
  const match = disposition?.match(/filename="([^"]+)"/);
  return match?.[1] ?? "claimsmart-audit-log.csv";
}

/** A write this tab made, kept so a stale serverless instance cannot roll it back on screen. */
interface SessionMutation {
  item: QueueItem;
  updatedAt: string;
}

/**
 * Session overlay for multi-instance hosts (each Vercel function instance has its own
 * `/tmp` SQLite file). Writes made in this tab win over any snapshot row with an older
 * `updatedAt`, and their log entries stay in the trail, so decisions never flip back.
 */
function createSessionOverlay() {
  const claims = new Map<string, SessionMutation>();
  const logEntries: AuditDecisionLogEntry[] = [];

  const sameEntry = (a: AuditDecisionLogEntry, b: AuditDecisionLogEntry) =>
    a.id === b.id && a.claimId === b.claimId && a.timestampIso === b.timestampIso;

  return {
    record(item: QueueItem, logEntry: AuditDecisionLogEntry) {
      const claimId = item.bundle.claim.claimId;
      const previous = claims.get(claimId);
      if (!previous || Date.parse(previous.updatedAt) <= Date.parse(logEntry.timestampIso)) {
        claims.set(claimId, { item, updatedAt: logEntry.timestampIso });
      }
      if (!logEntries.some((entry) => sameEntry(entry, logEntry))) logEntries.push(logEntry);
    },

    /** Drops every write, or only writes at or before `resetAt` (a replayed old reset keeps newer writes). */
    clear(resetAt?: string) {
      const cutoff = resetAt === undefined ? Number.POSITIVE_INFINITY : Date.parse(resetAt);
      for (const [claimId, mutation] of claims) {
        if (Date.parse(mutation.updatedAt) <= cutoff) claims.delete(claimId);
      }
      const kept = logEntries.filter((entry) => Date.parse(entry.timestampIso) > cutoff);
      logEntries.splice(0, logEntries.length, ...kept);
    },

    reconcile(rows: { item: QueueItem; updatedAt: string }[], snapshot: SandboxSnapshot): SandboxSnapshot {
      let overridden = false;
      const items = rows.map(({ item, updatedAt }) => {
        const mutation = claims.get(item.bundle.claim.claimId);
        if (mutation && Date.parse(updatedAt) < Date.parse(mutation.updatedAt)) {
          overridden = true;
          return mutation.item;
        }
        return item;
      });
      const missing = logEntries.filter((entry) => !snapshot.decisionLog.some((e) => sameEntry(e, entry)));
      const decisionLog =
        missing.length === 0
          ? snapshot.decisionLog
          : [...snapshot.decisionLog, ...missing].sort(
              (a, b) => b.timestampIso.localeCompare(a.timestampIso) || b.id - a.id
            );
      return {
        items,
        metrics: overridden ? computeQueueMetrics(items) : snapshot.metrics,
        decisionLog,
      };
    },
  };
}

/** `/api/v1` adapter: every score, verdict and log entry shown in `api` mode comes from here. */
export function createLiveAdapter(options: LiveAdapterOptions = {}): SandboxAdapter {
  const fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
  const createEventSource = options.createEventSource ?? ((url) => new EventSource(url));

  async function send(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (!headers.has("Accept")) headers.set("Accept", "application/json");
    if (init.body !== undefined) headers.set("Content-Type", "application/json");
    let response: Response;
    try {
      response = await fetchImpl(`${API_BASE}${path}`, {
        ...init,
        headers,
        cache: "no-store",
        credentials: "same-origin",
      });
    } catch (error) {
      if (isAbort(error)) throw error;
      throw new DataError("NETWORK", "Could not reach the ClaimSmart server.", 0);
    }
    if (!response.ok) throw await failureFrom(response);
    return response;
  }

  async function request<S extends z.ZodTypeAny>(
    path: string,
    schema: S,
    init?: RequestInit
  ): Promise<z.output<S>> {
    const response = await send(path, init);
    const parsed = successEnvelope(schema).safeParse(await response.json().catch(() => null));
    if (!parsed.success) {
      throw new DataError("INTERNAL", "Server response did not match the API contract.", response.status);
    }
    return parsed.data.data;
  }

  const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });
  const overlay = createSessionOverlay();

  return {
    mode: "api",

    async loadSnapshot() {
      const [list, log] = await Promise.all([
        request("/claims", ClaimListDataSchema),
        request("/audit-logs", AuditLogListDataSchema),
      ]);
      const rows = await Promise.all(
        list.items.map(async (summary) => {
          const detail = await request(
            `/claims/${encodeURIComponent(summary.claimId)}`,
            ClaimDetailDataSchema
          );
          const item: QueueItem = {
            bundle: detail.bundle,
            report: detail.report,
            verdict: detail.verdict,
            verdictNote: summary.verdictNote,
          };
          return { item, updatedAt: summary.updatedAt };
        })
      );
      return overlay.reconcile(rows, {
        items: rows.map((row) => row.item),
        metrics: list.metrics,
        decisionLog: log.items,
      });
    },

    async loadRole() {
      const session = await request("/session", SessionSchema);
      return operatorForApiRole(session.role);
    },

    async setRole(role) {
      const session = await request(
        "/session/role",
        SessionSchema,
        json("POST", { role: API_ROLE_FOR_OPERATOR[role] })
      );
      return operatorForApiRole(session.role);
    },

    async previewClaim(bundle, useGeminiExtractor, signal) {
      const data = await request("/claims/preview", PreviewDataSchema, {
        ...json("POST", { bundle, useGeminiExtractor }),
        signal,
      });
      return {
        report: data.report,
        geminiModelUsed: data.geminiModelUsed ?? null,
        fallbackReason: data.fallbackReason ?? null,
      };
    },

    async loadGeminiStatus() {
      const meta = await request("/meta", MetaDataSchema);
      return meta.geminiConfigured;
    },

    async draftClarification(bundle, audience, useGemini) {
      const data = await request(
        "/claims/clarification",
        ClarificationDataSchema,
        json("POST", { bundle, audience, useGemini })
      );
      return data.draft;
    },

    async submitClaim(bundle, coderNote) {
      const data = await request(
        `/claims/${encodeURIComponent(bundle.claim.claimId)}`,
        SubmitClaimDataSchema,
        json("PUT", { bundle, coderNote })
      );
      overlay.record(
        { bundle: data.bundle, report: data.report, verdict: data.verdict, verdictNote: data.logEntry.note },
        data.logEntry
      );
      return { verdict: data.verdict, report: data.report };
    },

    async recordVerdict(claimId, verdict, note) {
      const data = await request(
        `/claims/${encodeURIComponent(claimId)}/verdict`,
        VerdictDataSchema,
        json("POST", { verdict, note })
      );
      overlay.record(
        { bundle: data.bundle, report: data.report, verdict: data.verdict, verdictNote: data.logEntry.note },
        data.logEntry
      );
    },

    async resetSandbox() {
      overlay.clear();
      await request("/demo/reset", ResetDataSchema, { method: "POST" });
    },

    async exportAuditCsv() {
      const response = await send("/audit-logs.csv", { headers: { Accept: "text/csv" } });
      return {
        filename: filenameFrom(response.headers.get("Content-Disposition")),
        blob: await response.blob(),
      };
    },

    subscribe(onChange, onStatus) {
      onStatus("connecting");
      const source = createEventSource(`${API_BASE}/events`);
      // Every (re)open triggers a refetch, covering writes made before the stream attached.
      source.addEventListener("open", () => {
        onStatus("live");
        onChange();
      });
      source.addEventListener("error", () => onStatus("connecting"));
      // A reset from any tab returns the sandbox to the seed, so this tab's writes no longer apply.
      source.addEventListener("demo.reset", (event) => overlay.clear(eventTime(event.data)));
      for (const type of ServerEventTypeSchema.options) {
        source.addEventListener(type, () => onChange());
      }
      return () => source.close();
    },
  };
}
