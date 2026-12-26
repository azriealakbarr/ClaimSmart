import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAuditLogsCsv } from "@/app/api/v1/audit-logs.csv/route";
import { GET as getAuditLogs } from "@/app/api/v1/audit-logs/route";
import { GET as getClaim, PUT as putClaim } from "@/app/api/v1/claims/[claimId]/route";
import { POST as postVerdict } from "@/app/api/v1/claims/[claimId]/verdict/route";
import { POST as postPreview } from "@/app/api/v1/claims/preview/route";
import { GET as getClaims } from "@/app/api/v1/claims/route";
import { POST as postReset } from "@/app/api/v1/demo/reset/route";
import { GET as getEvents } from "@/app/api/v1/events/route";
import { GET as getMeta } from "@/app/api/v1/meta/route";
import { POST as postRole } from "@/app/api/v1/session/role/route";
import { GET as getSession } from "@/app/api/v1/session/route";
import { GET as getSnapshot } from "@/app/api/v1/snapshot/route";
import {
  AuditLogListDataSchema,
  ClaimDetailDataSchema,
  ClaimListDataSchema,
  EventsDataSchema,
  MetaDataSchema,
  PreviewDataSchema,
  ResetDataSchema,
  SessionSchema,
  SnapshotDataSchema,
  SubmitClaimDataSchema,
  VerdictDataSchema,
  type ApiRole,
} from "@/lib/api/schemas";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { applySuggestedClinicalFix, auditClaimBundle } from "@/lib/engine/audit-claim";
import type { ClaimBundle } from "@/lib/fhir/schemas";
import { z } from "zod";

const BASE = "http://localhost:3000/api/v1";

/** Golden scores pinned by the engine (docs/04-TODO.md T13 follow-up). */
const GOLDEN_SCORES: Record<string, number> = {
  "CLM-2026-0104": 84,
  "CLM-2026-0109": 92,
  "CLM-2026-0115": 63,
  "CLM-2026-0121": 0,
  "CLM-2026-0124": 0,
};

const ErrorEnvelopeSchema = z.object({
  success: z.literal(false),
  data: z.null(),
  error: z.object({
    code: z.string(),
    message: z.string(),
    fields: z.record(z.string()).optional(),
  }),
});

function successEnvelope<S extends z.ZodTypeAny>(data: S) {
  return z.object({ success: z.literal(true), data, error: z.null() });
}

interface RequestOptions {
  method?: string;
  role?: ApiRole | string;
  cookieRole?: string;
  body?: unknown;
  rawBody?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function apiRequest(path: string, options: RequestOptions = {}): Request {
  const headers = new Headers(options.headers);
  if (options.role) headers.set("X-Demo-Role", options.role);
  if (options.cookieRole) headers.set("Cookie", `claimsmart_role=${options.cookieRole}`);
  const body =
    options.rawBody ?? (options.body === undefined ? undefined : JSON.stringify(options.body));
  if (body !== undefined) headers.set("Content-Type", "application/json");
  return new Request(`${BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body,
    signal: options.signal,
  });
}

function claimContext(claimId: string) {
  return { params: Promise.resolve({ claimId }) };
}

async function expectSuccess<S extends z.ZodTypeAny>(
  response: Response,
  schema: S
): Promise<z.output<S>> {
  expect(response.status).toBe(200);
  const json: unknown = await response.json();
  return successEnvelope(schema).parse(json).data;
}

async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  const envelope = ErrorEnvelopeSchema.parse(await response.json());
  expect(envelope.error.code).toBe(code);
  return envelope.error;
}

function goldenBundle(claimId: string): ClaimBundle {
  const bundle = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
  if (!bundle) throw new Error(`Missing golden bundle ${claimId}`);
  return structuredClone(bundle);
}

function alignedBundle(claimId: string): ClaimBundle {
  const bundle = goldenBundle(claimId);
  const fix = auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER).suggestedFix;
  if (!fix) throw new Error(`No suggested fix for ${claimId}`);
  return applySuggestedClinicalFix(bundle, fix);
}

async function listLog() {
  return (await expectSuccess(await getAuditLogs(apiRequest("/audit-logs")), AuditLogListDataSchema))
    .items;
}

async function submit(claimId: string, bundle: ClaimBundle, role: ApiRole = "coder") {
  return putClaim(
    apiRequest(`/claims/${claimId}`, { method: "PUT", role, body: { bundle } }),
    claimContext(claimId)
  );
}

async function decide(claimId: string, verdict: string, note: string, role?: ApiRole) {
  return postVerdict(
    apiRequest(`/claims/${claimId}/verdict`, { method: "POST", role, body: { verdict, note } }),
    claimContext(claimId)
  );
}

beforeEach(async () => {
  await expectSuccess(await postReset(), ResetDataSchema);
});

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.GEMINI_API_KEY;
});

describe("GET /api/v1/meta", () => {
  it("reports engine version, sandbox snapshot, Gemini availability, and queue counts", async () => {
    const meta = await expectSuccess(await getMeta(apiRequest("/meta")), MetaDataSchema);
    expect(meta.engineVersion).toBe("claimsmart-rules-1.0.0");
    expect(meta.snapshotLabel).toContain("Simulated FHIR Sandbox");
    expect(meta.geminiConfigured).toBe(false);
    expect(meta.geminiModels).toEqual(["gemini-3.5-flash-lite", "gemini-3.8-flash"]);
    expect(meta.counts).toEqual({
      claims: 5,
      byTier: { FAST_TRACK: 2, TIER_1_CODER_WARNING: 0, TIER_2_AUDITOR_FLAG: 3 },
      pendingReview: 3,
      auditLogEntries: 2,
    });
  });

  it("scopes counts to ?facilityId= and flags Gemini when GEMINI_API_KEY is set", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const meta = await expectSuccess(
      await getMeta(apiRequest("/meta?facilityId=FAC-METRO-01")),
      MetaDataSchema
    );
    expect(meta.geminiConfigured).toBe(true);
    expect(meta.counts.claims).toBe(3);
    expect(meta.counts.byTier.TIER_2_AUDITOR_FLAG).toBe(2);
  });
});

describe("Session & role switching", () => {
  it("defaults to the least-privileged coder profile", async () => {
    const session = await expectSuccess(await getSession(apiRequest("/session")), SessionSchema);
    expect(session).toEqual({
      actorName: "HC · Hospital Coder",
      role: "coder",
      facilityId: "FAC-METRO-01",
      facilityName: "Metro General Hospital",
    });
  });

  it("honors the X-Demo-Role header fallback and rejects unknown roles with 401", async () => {
    const session = await expectSuccess(
      await getSession(apiRequest("/session", { role: "auditor" })),
      SessionSchema
    );
    expect(session.role).toBe("auditor");
    await expectError(await getSession(apiRequest("/session", { role: "superuser" })), 401, "UNAUTHORIZED");
  });

  it("sets an httpOnly SameSite=Lax cookie that takes precedence over the header", async () => {
    const response = await postRole(
      apiRequest("/session/role", { method: "POST", body: { role: "auditor" } })
    );
    const session = await expectSuccess(response, SessionSchema);
    expect(session.role).toBe("auditor");
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/claimsmart_role=auditor/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toMatch(/Path=\//);

    const fromCookie = await expectSuccess(
      await getSession(apiRequest("/session", { cookieRole: "auditor", role: "coder" })),
      SessionSchema
    );
    expect(fromCookie.role).toBe("auditor");
  });

  it("validates the role body and malformed JSON", async () => {
    const invalid = await expectError(
      await postRole(apiRequest("/session/role", { method: "POST", body: { role: "root" } })),
      400,
      "VALIDATION_ERROR"
    );
    expect(invalid.fields).toHaveProperty("role");
    await expectError(
      await postRole(apiRequest("/session/role", { method: "POST", rawBody: "{not json" })),
      400,
      "BAD_REQUEST"
    );
  });
});

describe("GET /api/v1/claims", () => {
  it("lists the 5 golden claims with server-computed scores matching the engine", async () => {
    const { items, metrics } = await expectSuccess(
      await getClaims(apiRequest("/claims")),
      ClaimListDataSchema
    );
    expect(items.map((i) => i.claimId)).toEqual(Object.keys(GOLDEN_SCORES));
    for (const item of items) {
      const bundle = goldenBundle(item.claimId);
      expect(item.totalScore).toBe(GOLDEN_SCORES[item.claimId]);
      expect(item.totalScore).toBe(auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER).totalScore);
    }
    expect(metrics).toMatchObject({
      total: 5,
      byTier: { FAST_TRACK: 2, TIER_1_CODER_WARNING: 0, TIER_2_AUDITOR_FLAG: 3 },
      pendingReview: 3,
      averageScore: 47.8,
    });
  });

  it("never exposes raw national IDs in queue summaries", async () => {
    const response = await getClaims(apiRequest("/claims"));
    const text = await response.text();
    expect(text).not.toContain("SIM-ID-");
    expect(text).toContain("sha256:");
  });

  it("filters by tier, status, and free-text q while metrics keep describing the whole queue", async () => {
    const tier2 = await expectSuccess(
      await getClaims(apiRequest("/claims?tier=TIER_2_AUDITOR_FLAG")),
      ClaimListDataSchema
    );
    expect(tier2.items.map((i) => i.claimId)).toEqual([
      "CLM-2026-0104",
      "CLM-2026-0109",
      "CLM-2026-0115",
    ]);
    expect(tier2.metrics.total).toBe(5);

    const approved = await expectSuccess(
      await getClaims(apiRequest("/claims?status=APPROVED_FAST_TRACK")),
      ClaimListDataSchema
    );
    expect(approved.items.map((i) => i.claimId)).toEqual(["CLM-2026-0121", "CLM-2026-0124"]);

    const byCode = await expectSuccess(
      await getClaims(apiRequest("/claims?q=r57.1")),
      ClaimListDataSchema
    );
    expect(byCode.items.map((i) => i.claimId)).toEqual(["CLM-2026-0104"]);

    const byFacility = await expectSuccess(
      await getClaims(apiRequest("/claims?q=Harbor&tier=FAST_TRACK")),
      ClaimListDataSchema
    );
    expect(byFacility.items.map((i) => i.claimId)).toEqual(["CLM-2026-0124"]);

    const none = await expectSuccess(
      await getClaims(apiRequest("/claims?q=no-such-claim")),
      ClaimListDataSchema
    );
    expect(none.items).toEqual([]);
  });

  it("rejects unknown tier and status values", async () => {
    await expectError(await getClaims(apiRequest("/claims?tier=HIGH")), 400, "VALIDATION_ERROR");
    await expectError(await getClaims(apiRequest("/claims?status=DONE")), 400, "VALIDATION_ERROR");
  });
});

describe("GET /api/v1/claims/[claimId]", () => {
  it("returns bundle, explainable report, verdict, and claim history", async () => {
    const detail = await expectSuccess(
      await getClaim(apiRequest("/claims/CLM-2026-0121"), claimContext("CLM-2026-0121")),
      ClaimDetailDataSchema
    );
    expect(detail.bundle).toEqual(goldenBundle("CLM-2026-0121"));
    expect(detail.report.totalScore).toBe(0);
    expect(detail.verdict).toBe("APPROVED_FAST_TRACK");
    expect(detail.history).toHaveLength(1);
    expect(detail.history[0]).toMatchObject({ action: "AUTO_ROUTED", actorRole: "system" });
  });

  it("returns 404 NOT_FOUND for an unknown claim", async () => {
    await expectError(
      await getClaim(apiRequest("/claims/CLM-0000"), claimContext("CLM-0000")),
      404,
      "NOT_FOUND"
    );
  });
});

describe("POST /api/v1/claims/preview", () => {
  it("evaluates an edited bundle statelessly without writing logs or events", async () => {
    const before = await listLog();
    const { report } = await expectSuccess(
      await postPreview(
        apiRequest("/claims/preview", { method: "POST", body: { bundle: alignedBundle("CLM-2026-0104") } })
      ),
      PreviewDataSchema
    );
    expect(report.totalScore).toBe(0);
    expect(report.tier.code).toBe("FAST_TRACK");
    expect(report.clinicalSignals.extractionMode).toBe("deterministic-lexicon");

    expect(await listLog()).toEqual(before);
    const stored = await expectSuccess(
      await getClaim(apiRequest("/claims/CLM-2026-0104"), claimContext("CLM-2026-0104")),
      ClaimDetailDataSchema
    );
    expect(stored.report.totalScore).toBe(84);
  });

  it("uses the Gemini structured extractor when requested and configured", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
      String(input).endsWith("/models/gemini-3.5-flash-lite:generateContent")
        ? Response.json({
            usageMetadata: { promptTokenCount: 210, candidatesTokenCount: 48 },
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        assertsHemodynamicStability: true,
                        negatesShockOrHypotension: true,
                        mentionsMildDehydrationOnly: true,
                        mentionsShockResuscitation: false,
                        evidenceQuotes: ["hemodynamically stable"],
                      }),
                    },
                  ],
                },
              },
            ],
          })
        : Response.json({ error: { status: "NOT_FOUND" } }, { status: 404 })
    );
    const { report, geminiModelUsed, fallbackReason, gemini } = await expectSuccess(
      await postPreview(
        apiRequest("/claims/preview", {
          method: "POST",
          body: { bundle: goldenBundle("CLM-2026-0104"), useGeminiExtractor: true },
        })
      ),
      PreviewDataSchema
    );
    expect(report.clinicalSignals.extractionMode).toBe("gemini-structured");
    expect(geminiModelUsed).toBe("gemini-3.5-flash-lite");
    expect(fallbackReason).toBeNull();
    expect(gemini).toMatchObject({
      status: "live",
      model: "gemini-3.5-flash-lite",
      httpStatus: 200,
      promptTokenCount: 210,
      candidatesTokenCount: 48,
    });
    expect(report.totalScore).toBe(84);
  });

  it("returns field-level VALIDATION_ERROR for malformed FHIR bundles", async () => {
    const broken = { ...goldenBundle("CLM-2026-0104"), conditions: [] };
    const error = await expectError(
      await postPreview(apiRequest("/claims/preview", { method: "POST", body: { bundle: broken } })),
      400,
      "VALIDATION_ERROR"
    );
    expect(error.fields).toHaveProperty("bundle.conditions");
  });
});

describe("PUT /api/v1/claims/[claimId]", () => {
  it("lets a coder submit an aligned bundle: re-scored, re-routed, logged", async () => {
    const result = await expectSuccess(
      await submit("CLM-2026-0104", alignedBundle("CLM-2026-0104")),
      SubmitClaimDataSchema
    );
    expect(result.report.totalScore).toBe(0);
    expect(result.verdict).toBe("APPROVED_FAST_TRACK");
    expect(result.bundle.claim.drgCode).toBe(goldenBundle("CLM-2026-0104").claim.baseDrgCode);
    expect(result.logEntry).toMatchObject({
      id: 3,
      claimId: "CLM-2026-0104",
      action: "SUBMITTED",
      actorRole: "coder",
      actorName: "HC · Hospital Coder",
      riskScore: 0,
    });

    const detail = await expectSuccess(
      await getClaim(apiRequest("/claims/CLM-2026-0104"), claimContext("CLM-2026-0104")),
      ClaimDetailDataSchema
    );
    expect(detail.report.totalScore).toBe(0);
    expect(detail.history.map((h) => h.id)).toEqual([3]);

    const { metrics } = await expectSuccess(await getClaims(apiRequest("/claims")), ClaimListDataSchema);
    expect(metrics.byTier.TIER_2_AUDITOR_FLAG).toBe(2);
  });

  it("keeps a still-risky resubmission pended for payer review", async () => {
    const result = await expectSuccess(
      await submit("CLM-2026-0115", goldenBundle("CLM-2026-0115")),
      SubmitClaimDataSchema
    );
    expect(result.report.totalScore).toBe(63);
    expect(result.verdict).toBe("PENDING_REVIEW");
  });

  it("returns 403 FORBIDDEN for the auditor role and writes nothing", async () => {
    const before = await listLog();
    await expectError(
      await submit("CLM-2026-0104", alignedBundle("CLM-2026-0104"), "auditor"),
      403,
      "FORBIDDEN"
    );
    expect(await listLog()).toEqual(before);
  });

  it("allows admin, rejects path/body claim mismatches (422) and unknown claims (404)", async () => {
    await expectSuccess(await submit("CLM-2026-0104", goldenBundle("CLM-2026-0104"), "admin"), SubmitClaimDataSchema);
    await expectError(await submit("CLM-2026-0109", goldenBundle("CLM-2026-0104")), 422, "UNPROCESSABLE");

    const ghost = goldenBundle("CLM-2026-0104");
    ghost.claim.claimId = "CLM-2026-9999";
    await expectError(await submit("CLM-2026-9999", ghost), 404, "NOT_FOUND");
  });
});

describe("POST /api/v1/claims/[claimId]/verdict", () => {
  it("returns 403 FORBIDDEN when the active role is coder (header, cookie, or default)", async () => {
    const before = await listLog();
    await expectError(await decide("CLM-2026-0109", "APPROVED_BY_AUDITOR", "", "coder"), 403, "FORBIDDEN");
    await expectError(await decide("CLM-2026-0109", "APPROVED_BY_AUDITOR", ""), 403, "FORBIDDEN");
    const viaCookie = await postVerdict(
      apiRequest("/claims/CLM-2026-0109/verdict", {
        method: "POST",
        cookieRole: "coder",
        role: "auditor",
        body: { verdict: "APPROVED_BY_AUDITOR", note: "" },
      }),
      claimContext("CLM-2026-0109")
    );
    await expectError(viaCookie, 403, "FORBIDDEN");
    expect(await listLog()).toEqual(before);
  });

  it("records an auditor adjustment to the base DRG and rewrites the tariff", async () => {
    const golden = goldenBundle("CLM-2026-0109");
    const result = await expectSuccess(
      await decide("CLM-2026-0109", "ADJUSTED_TO_BASE_DRG", "No overlap justification on file.", "auditor"),
      VerdictDataSchema
    );
    expect(result).toMatchObject({
      claimId: "CLM-2026-0109",
      verdict: "ADJUSTED_TO_BASE_DRG",
      updatedTariffUsd: golden.claim.baseTariffUsd,
    });
    expect(result.logEntry).toMatchObject({
      action: "ADJUDICATED",
      actorRole: "auditor",
      actorName: "PA · Payer Verifier",
      note: "No overlap justification on file.",
      tariffUsd: golden.claim.baseTariffUsd,
    });

    const detail = await expectSuccess(
      await getClaim(apiRequest("/claims/CLM-2026-0109"), claimContext("CLM-2026-0109")),
      ClaimDetailDataSchema
    );
    expect(detail.verdict).toBe("ADJUSTED_TO_BASE_DRG");
    expect(detail.bundle.claim.drgCode).toBe(golden.claim.baseDrgCode);
  });

  it("lets admin adjudicate, defaults an empty note, and validates the verdict enum", async () => {
    const result = await expectSuccess(
      await decide("CLM-2026-0115", "ADDENDUM_REQUESTED", "  ", "admin"),
      VerdictDataSchema
    );
    expect(result.logEntry.note).toBe("Addendum requested.");
    expect(result.logEntry.actorRole).toBe("admin");

    await expectError(await decide("CLM-2026-0115", "PENDING_REVIEW", "", "auditor"), 400, "VALIDATION_ERROR");
    await expectError(await decide("CLM-0000", "APPROVED_BY_AUDITOR", "", "auditor"), 404, "NOT_FOUND");
  });
});

describe("Append-only audit trail", () => {
  it("appends corrections with monotonically increasing IDs and never mutates prior entries", async () => {
    const seed = await listLog();
    expect(seed.map((e) => e.id)).toEqual([2, 1]);

    await expectSuccess(await submit("CLM-2026-0104", alignedBundle("CLM-2026-0104")), SubmitClaimDataSchema);
    const afterSubmit = await listLog();

    await expectSuccess(await decide("CLM-2026-0109", "APPROVED_BY_AUDITOR", "First pass.", "auditor"), VerdictDataSchema);
    await expectSuccess(
      await decide("CLM-2026-0109", "ADJUSTED_TO_BASE_DRG", "Correction after overlap review.", "auditor"),
      VerdictDataSchema
    );
    const final = await listLog();

    expect(final.map((e) => e.id)).toEqual([5, 4, 3, 2, 1]);
    expect(final.slice(2)).toEqual(afterSubmit);
    expect(final.slice(3)).toEqual(seed);

    const filtered = await expectSuccess(
      await getAuditLogs(apiRequest("/audit-logs?claimId=CLM-2026-0109&actorRole=auditor")),
      AuditLogListDataSchema
    );
    expect(filtered.items.map((e) => e.verdict)).toEqual(["ADJUSTED_TO_BASE_DRG", "APPROVED_BY_AUDITOR"]);

    await expectError(await getAuditLogs(apiRequest("/audit-logs?actorRole=robot")), 400, "VALIDATION_ERROR");
  });
});

describe("GET /api/v1/audit-logs.csv", () => {
  it("returns 403 for coders", async () => {
    await expectError(await getAuditLogsCsv(apiRequest("/audit-logs.csv", { role: "coder" })), 403, "FORBIDDEN");
  });

  it("exports an RFC 4180 CSV attachment with quoting and formula-injection guard", async () => {
    await expectSuccess(
      await decide("CLM-2026-0109", "ADDENDUM_REQUESTED", 'Need "ICU" notes, vitals\nand MAR', "auditor"),
      VerdictDataSchema
    );
    await expectSuccess(
      await decide("CLM-2026-0115", "APPROVED_BY_AUDITOR", "=HYPERLINK(\"x\")", "auditor"),
      VerdictDataSchema
    );

    const response = await getAuditLogsCsv(apiRequest("/audit-logs.csv", { role: "auditor" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^text\/csv; charset=utf-8/);
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="claimsmart-audit-log-\d{4}-\d{2}-\d{2}\.csv"$/
    );

    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder().decode(bytes.slice(3));
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(
      "Log ID,Timestamp (UTC),Claim ID,Action,Verdict,Actor Role,Actor Name,Risk Score,Tariff USD,Note"
    );
    expect(lines[1]).toMatch(/^1,2026-12-24T08:15:00\.000Z,CLM-2026-0121,AUTO_ROUTED,APPROVED_FAST_TRACK,system,Rules engine,0,/);
    expect(csv).toContain(`,"Need ""ICU"" notes, vitals\nand MAR"\r\n`);
    expect(csv).toContain(`,"'=HYPERLINK(""x"")"\r\n`);
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});

describe("POST /api/v1/demo/reset", () => {
  it("restores the deterministic 5-claim Golden Seed and its audit trail", async () => {
    await expectSuccess(await submit("CLM-2026-0104", alignedBundle("CLM-2026-0104")), SubmitClaimDataSchema);
    await expectSuccess(await decide("CLM-2026-0109", "ADJUSTED_TO_BASE_DRG", "", "auditor"), VerdictDataSchema);

    const reset = await expectSuccess(await postReset(), ResetDataSchema);
    expect(reset.claimCount).toBe(5);
    expect(Number.isNaN(Date.parse(reset.resetAt))).toBe(false);

    const { items } = await expectSuccess(await getClaims(apiRequest("/claims")), ClaimListDataSchema);
    expect(Object.fromEntries(items.map((i) => [i.claimId, i.totalScore]))).toEqual(GOLDEN_SCORES);
    expect(items.find((i) => i.claimId === "CLM-2026-0109")?.verdict).toBe("PENDING_REVIEW");
    expect((await listLog()).map((e) => e.id)).toEqual([2, 1]);
  });
});

describe("GET /api/v1/events (short-lived JSON poll)", () => {
  const EventsEnvelope = successEnvelope(EventsDataSchema);

  async function poll(query = "") {
    const response = await getEvents(apiRequest(`/events${query}`));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^application\/json/);
    expect(response.headers.get("cache-control")).toBe("no-store");
    return EventsEnvelope.parse(await response.json()).data;
  }

  it("answers at once with a complete JSON body and leaves no timer or stream open", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "setInterval"] });
    try {
      const started = performance.now();
      const response = await getEvents(apiRequest("/events"));
      const text = await response.text();
      const elapsed = performance.now() - started;
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).not.toMatch(/event-stream/);
      expect(() => JSON.parse(text)).not.toThrow();
      expect(vi.getTimerCount()).toBe(0);
      expect(elapsed).toBeLessThan(100);
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns a baseline cursor without events, then exactly the events after ?since=", async () => {
    const baseline = await poll();
    expect(baseline.events).toEqual([]);

    await submit("CLM-2026-0104", alignedBundle("CLM-2026-0104"));
    await decide("CLM-2026-0109", "ADJUSTED_TO_BASE_DRG", "", "auditor");
    await postReset();

    const next = await poll(`?since=${baseline.cursor}`);
    expect(next.events.map((e) => [e.type, e.claimId])).toEqual([
      ["claim.submitted", "CLM-2026-0104"],
      ["claim.adjudicated", "CLM-2026-0109"],
      ["demo.reset", null],
    ]);
    expect(next.cursor).toBe(next.events.at(-1)?.id);
    expect(next.events.every((e, i, all) => i === 0 || e.id > (all[i - 1]?.id ?? 0))).toBe(true);

    expect((await poll(`?since=${next.cursor}`)).events).toEqual([]);
  });

  it("returns no events for a cursor from another instance that is ahead of this store", async () => {
    const { cursor } = await poll();
    const ahead = await poll(`?since=${cursor + 500}`);
    expect(ahead).toMatchObject({ cursor, events: [] });
  });

  it("rejects a malformed cursor with 400 VALIDATION_ERROR", async () => {
    await expectError(await getEvents(apiRequest("/events?since=abc")), 400, "VALIDATION_ERROR");
    await expectError(await getEvents(apiRequest("/events?since=-1")), 400, "VALIDATION_ERROR");
  });
});

describe("GET /api/v1/snapshot", () => {
  it("returns items, metrics, and the log from one read, with metrics computed from those items", async () => {
    await decide("CLM-2026-0109", "ADJUSTED_TO_BASE_DRG", "Overlap.", "auditor");
    const data = await expectSuccess(await getSnapshot(), SnapshotDataSchema);
    expect(data.items.map((i) => i.bundle.claim.claimId)).toEqual(Object.keys(GOLDEN_SCORES));
    const pending = data.items.filter((i) => i.verdict === "PENDING_REVIEW").length;
    expect(data.metrics.pendingReview).toBe(pending);
    expect(data.metrics.total).toBe(data.items.length);
    const payer = data.items.filter((i) => i.report.totalScore >= 60).length;
    expect(data.metrics.byTier.TIER_2_AUDITOR_FLAG).toBe(payer);
    expect(data.decisionLog[0]).toMatchObject({ claimId: "CLM-2026-0109", action: "ADJUDICATED" });
  });
});
