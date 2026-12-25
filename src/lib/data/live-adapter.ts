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
  ServerEventTypeSchema,
  SessionSchema,
  SubmitClaimDataSchema,
  VerdictDataSchema,
} from "@/lib/api/schemas";
import { API_ROLE_FOR_OPERATOR, operatorForApiRole } from "@/lib/demo/operators";
import { DataError, type QueueItem, type SandboxAdapter } from "@/lib/data/types";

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
  addEventListener(type: string, listener: () => void): void;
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

function filenameFrom(disposition: string | null): string {
  const match = disposition?.match(/filename="([^"]+)"/);
  return match?.[1] ?? "claimsmart-audit-log.csv";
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

  return {
    mode: "api",

    async loadSnapshot() {
      const [list, log] = await Promise.all([
        request("/claims", ClaimListDataSchema),
        request("/audit-logs", AuditLogListDataSchema),
      ]);
      const items = await Promise.all(
        list.items.map(async (summary): Promise<QueueItem> => {
          const detail = await request(
            `/claims/${encodeURIComponent(summary.claimId)}`,
            ClaimDetailDataSchema
          );
          return {
            bundle: detail.bundle,
            report: detail.report,
            verdict: detail.verdict,
            verdictNote: summary.verdictNote,
          };
        })
      );
      return { items, metrics: list.metrics, decisionLog: log.items };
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
      return data.report;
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
      return { verdict: data.verdict, report: data.report };
    },

    async recordVerdict(claimId, verdict, note) {
      await request(
        `/claims/${encodeURIComponent(claimId)}/verdict`,
        VerdictDataSchema,
        json("POST", { verdict, note })
      );
    },

    async resetSandbox() {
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
      for (const type of ServerEventTypeSchema.options) {
        source.addEventListener(type, onChange);
      }
      return () => source.close();
    },
  };
}
