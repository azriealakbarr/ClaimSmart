import { z } from "zod";
import {
  ClarificationDataSchema,
  ErrorCodeSchema,
  EventsDataSchema,
  MetaDataSchema,
  PreviewDataSchema,
  ResetDataSchema,
  SessionSchema,
  SnapshotDataSchema,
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

/** Gentle default: one tiny JSON request every 4 s per visible tab, none while hidden. */
const DEFAULT_POLL_INTERVAL_MS = 4000;

/** Page visibility, injectable so tests can drive polling without a DOM. */
export interface VisibilitySource {
  isHidden(): boolean;
  /** Calls `listener` when the tab is hidden, shown, or focused. Returns an unsubscribe. */
  subscribe(listener: () => void): () => void;
}

const ALWAYS_VISIBLE: VisibilitySource = { isHidden: () => false, subscribe: () => () => undefined };

function browserVisibility(): VisibilitySource {
  if (typeof document === "undefined" || typeof window === "undefined") return ALWAYS_VISIBLE;
  return {
    isHidden: () => document.hidden,
    subscribe(listener) {
      document.addEventListener("visibilitychange", listener);
      window.addEventListener("focus", listener);
      return () => {
        document.removeEventListener("visibilitychange", listener);
        window.removeEventListener("focus", listener);
      };
    },
  };
}

interface LiveAdapterOptions {
  fetch?: typeof fetch;
  pollIntervalMs?: number;
  visibility?: VisibilitySource;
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

    /**
     * Metrics are always recomputed from the reconciled items, so the KPI strip and the
     * queue rows can never come from two different states.
     */
    reconcile(rows: { item: QueueItem; updatedAt: string }[], serverLog: AuditDecisionLogEntry[]): SandboxSnapshot {
      const items = rows.map(({ item, updatedAt }) => {
        const mutation = claims.get(item.bundle.claim.claimId);
        return mutation && Date.parse(updatedAt) < Date.parse(mutation.updatedAt) ? mutation.item : item;
      });
      const missing = logEntries.filter((entry) => !serverLog.some((e) => sameEntry(e, entry)));
      const decisionLog =
        missing.length === 0
          ? serverLog
          : [...serverLog, ...missing].sort(
              (a, b) => b.timestampIso.localeCompare(a.timestampIso) || b.id - a.id
            );
      return { items, metrics: computeQueueMetrics(items), decisionLog };
    },
  };
}

/** `/api/v1` adapter: every score, verdict and log entry shown in `api` mode comes from here. */
export function createLiveAdapter(options: LiveAdapterOptions = {}): SandboxAdapter {
  const fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const visibility = options.visibility ?? browserVisibility();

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
      const data = await request("/snapshot", SnapshotDataSchema);
      const rows = data.items.map(({ updatedAt, ...item }) => ({ item, updatedAt }));
      return overlay.reconcile(rows, data.decisionLog);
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
        gemini: data.gemini,
      };
    },

    async loadGeminiStatus() {
      const meta = await request("/meta", MetaDataSchema);
      return { configured: meta.geminiConfigured, models: meta.geminiModels };
    },

    async draftClarification(bundle, audience, useGemini) {
      const data = await request(
        "/claims/clarification",
        ClarificationDataSchema,
        json("POST", { bundle, audience, useGemini })
      );
      return { draft: data.draft, gemini: data.gemini };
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

    /**
     * Short polls of `GET /api/v1/events?since=` (never a held-open stream, so serverless
     * functions return at once). The first poll and every poll that returns events trigger a
     * refetch; showing or focusing the tab refetches and polls at once; a hidden tab stops polling.
     */
    subscribe(onChange, onStatus) {
      let cursor: number | null = null;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let inFlight: AbortController | null = null;
      let stopped = false;

      const schedule = () => {
        clearTimeout(timer);
        if (!stopped && !visibility.isHidden()) timer = setTimeout(() => void poll(), pollIntervalMs);
      };

      const poll = async () => {
        if (stopped || inFlight) return;
        if (visibility.isHidden()) {
          onStatus("paused");
          return;
        }
        const controller = new AbortController();
        inFlight = controller;
        try {
          const query = cursor === null ? "" : `?since=${cursor}`;
          const data = await request(`/events${query}`, EventsDataSchema, { signal: controller.signal });
          if (stopped) return;
          const baseline = cursor === null;
          // A reset from any tab returns the sandbox to the seed, so this tab's older writes no longer apply.
          for (const event of data.events) if (event.type === "demo.reset") overlay.clear(event.at);
          // Instances on a multi-instance host keep separate stores; never move the cursor backwards.
          cursor = Math.max(cursor ?? 0, data.cursor);
          onStatus("live");
          if (baseline || data.events.length > 0) onChange();
        } catch (error) {
          if (!stopped && !isAbort(error)) onStatus("connecting");
        } finally {
          inFlight = null;
          schedule();
        }
      };

      const unsubscribeVisibility = visibility.subscribe(() => {
        if (visibility.isHidden()) {
          clearTimeout(timer);
          onStatus("paused");
          return;
        }
        onChange();
        clearTimeout(timer);
        void poll();
      });

      onStatus("connecting");
      void poll();
      return () => {
        stopped = true;
        clearTimeout(timer);
        inFlight?.abort();
        unsubscribeVisibility();
      };
    },
  };
}
