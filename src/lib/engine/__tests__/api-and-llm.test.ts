import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/audit/route";
import { POST as postClarification } from "@/app/api/v1/claims/clarification/route";
import { GET as getMeta } from "@/app/api/v1/meta/route";
import { ClarificationDataSchema, MetaDataSchema } from "@/lib/api/schemas";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle } from "@/lib/engine/audit-claim";
import { extractClinicalSignalsWithOptionalGemini } from "@/lib/engine/llm-extractor";
import type { ClaimBundle } from "@/lib/fhir/schemas";
import { z } from "zod";

const SIGNALS_JSON = {
  assertsHemodynamicStability: true,
  negatesShockOrHypotension: true,
  mentionsMildDehydrationOnly: true,
  mentionsShockResuscitation: false,
  evidenceQuotes: ["hemodynamically stable"],
};

function geminiResponse(payload: unknown, status = 200): Response {
  return new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }),
    { status, headers: { "Content-Type": "application/json" } }
  );
}

interface FetchCall {
  url: string;
  body: string;
  headers: Headers;
}

function recordCall(input: Parameters<typeof fetch>[0], init?: RequestInit): FetchCall {
  return {
    url: String(input),
    body: typeof init?.body === "string" ? init.body : "",
    headers: new Headers(init?.headers),
  };
}

const DISCOVERED_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-pro"];

function listModelsResponse(names: readonly string[] = DISCOVERED_MODELS): Response {
  return Response.json({
    models: names.map((name) => ({ name: `models/${name}`, supportedGenerationMethods: ["generateContent"] })),
  });
}

const isListModels = (call: FetchCall) => !call.url.includes(":generateContent");
const modelOf = (call: FetchCall) => call.url.match(/models\/([^:]+):generateContent/)?.[1];

/**
 * Routes ListModels to `DISCOVERED_MODELS` and each generateContent call to `generate`.
 * Records only generateContent calls. The discovery cache may skip ListModels after the first test.
 */
function mockGemini(generate: (call: FetchCall, index: number) => Response): FetchCall[] {
  const calls: FetchCall[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const call = recordCall(input, init);
    if (isListModels(call)) return listModelsResponse();
    calls.push(call);
    return generate(call, calls.length - 1);
  });
  return calls;
}

const RequestBodySchema = z.object({
  generationConfig: z.object({ thinkingConfig: z.object({ thinkingBudget: z.number() }).optional() }),
});

function clarificationRequest(body: unknown): Request {
  return new Request("http://localhost:3000/api/v1/claims/clarification", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function readDraft(response: Response) {
  const json = z
    .object({ success: z.literal(true), data: ClarificationDataSchema })
    .parse(await response.json());
  return json.data;
}

function goldenBundle(claimId: string): ClaimBundle {
  const bundle = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
  if (!bundle) throw new Error(`Missing golden bundle ${claimId}`);
  return bundle;
}

const UPCODED_BUNDLE = goldenBundle("CLM-2026-0104");
const OVERLAP_BUNDLE = goldenBundle("CLM-2026-0109");

describe("Optional Gemini Structured Extractor & POST /api/audit Route", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.GEMINI_API_KEY;
  });

  it("falls back cleanly to deterministic lexicon when GEMINI_API_KEY is unset", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { signals, geminiModelUsed, fallbackReason } = await extractClinicalSignalsWithOptionalGemini(
      "Patient remained hemodynamically stable with mild dehydration and no signs of shock.",
      true
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(signals.extractionMode).toBe("deterministic-lexicon");
    expect(signals.assertsHemodynamicStability).toBe(true);
    expect(signals.negatesShockOrHypotension).toBe(true);
    expect(geminiModelUsed).toBeNull();
    expect(fallbackReason).toBe("GEMINI_API_KEY is not set");
  });

  it("reports no fallback reason when Gemini was not requested", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const outcome = await extractClinicalSignalsWithOptionalGemini("Patient remained hemodynamically stable.", false);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(outcome).toMatchObject({ geminiModelUsed: null, fallbackReason: null });
  });

  it("parses structured JSON output from the first discovered model", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    mockGemini(() => geminiResponse(SIGNALS_JSON));

    const { signals, geminiModelUsed, fallbackReason } = await extractClinicalSignalsWithOptionalGemini(
      "Patient remained hemodynamically stable.",
      true
    );
    expect(signals.extractionMode).toBe("gemini-structured");
    expect(signals.evidenceQuotes).toContain("hemodynamically stable");
    expect(geminiModelUsed).toBe("gemini-2.5-flash");
    expect(fallbackReason).toBeNull();
  });

  it("executes POST /api/audit on a valid FHIR R4 bundle and rejects invalid payloads with 400", async () => {
    const validReq = new Request("http://localhost:3000/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bundle: GOLDEN_CLAIM_BUNDLES[0],
        useGeminiExtractor: false,
      }),
    });

    const okRes = await POST(validReq);
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as { success: boolean; data: { totalScore: number } };
    expect(okJson.success).toBe(true);
    expect(okJson.data.totalScore).toBeGreaterThanOrEqual(55);

    const badReq = new Request("http://localhost:3000/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bundle: { resourceType: "Invalid" } }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);
  });

  it("discovers models with the trimmed key in the header, never the URL, and sends thinkingBudget 0", async () => {
    process.env.GEMINI_API_KEY = "  header-key \n";
    const all: FetchCall[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const call = recordCall(input, init);
      all.push(call);
      return isListModels(call) ? listModelsResponse() : geminiResponse(SIGNALS_JSON);
    });

    const { signals } = await extractClinicalSignalsWithOptionalGemini("Patient remained hemodynamically stable.", true);

    expect(signals.extractionMode).toBe("gemini-structured");
    expect(all).toHaveLength(2);
    const [list, generate] = all;
    expect(list?.url).toBe("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000");
    expect(generate?.url).toContain("/models/gemini-2.5-flash:generateContent");
    for (const call of all) {
      expect(call.url).not.toContain("header-key");
      expect(call.headers.get("x-goog-api-key")).toBe("header-key");
    }
    const body = RequestBodySchema.parse(JSON.parse(generate?.body ?? "{}"));
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
  });

  it("fails over to the next discovered model when the first returns 404 NotFound", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const calls = mockGemini((_call, index) =>
      index === 0 ? Response.json({ error: { status: "NOT_FOUND" } }, { status: 404 }) : geminiResponse(SIGNALS_JSON)
    );

    const { signals, geminiModelUsed } = await extractClinicalSignalsWithOptionalGemini(
      "Patient remained hemodynamically stable.",
      true
    );

    expect(signals.extractionMode).toBe("gemini-structured");
    expect(geminiModelUsed).toBe("gemini-2.0-flash");
    expect(calls.map(modelOf)).toEqual(["gemini-2.5-flash", "gemini-2.0-flash"]);
  });

  it("falls back to the lexicon with a diagnostic reason when every model fails or the call throws", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const narrative = "Patient remained hemodynamically stable with no signs of shock.";
    const calls = mockGemini(() => Response.json({ error: { status: "NOT_FOUND" } }, { status: 404 }));

    const afterNotFound = await extractClinicalSignalsWithOptionalGemini(narrative, true);
    expect(afterNotFound.signals.extractionMode).toBe("deterministic-lexicon");
    expect(afterNotFound.signals.assertsHemodynamicStability).toBe(true);
    expect(afterNotFound.geminiModelUsed).toBeNull();
    expect(afterNotFound.fallbackReason).toBe("Gemini gemini-2.5-pro returned HTTP 404 NOT_FOUND");
    expect(calls).toHaveLength(3);

    vi.restoreAllMocks();
    mockGemini(() => {
      throw new DOMException("aborted", "AbortError");
    });
    const afterAbort = await extractClinicalSignalsWithOptionalGemini(narrative, true);
    expect(afterAbort.signals.extractionMode).toBe("deterministic-lexicon");
    expect(afterAbort.fallbackReason).toBe("Gemini gemini-2.5-flash timed out after 12s");
  });

  it("GET /api/v1/meta treats a whitespace-only GEMINI_API_KEY as unset", async () => {
    const readConfigured = async () => {
      const res = await getMeta(new Request("http://localhost:3000/api/v1/meta"));
      return z.object({ data: MetaDataSchema }).parse(await res.json()).data.geminiConfigured;
    };
    process.env.GEMINI_API_KEY = "   ";
    expect(await readConfigured()).toBe(false);
    process.env.GEMINI_API_KEY = " key ";
    expect(await readConfigured()).toBe(true);
  });
});

describe("POST /api/v1/claims/clarification", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.GEMINI_API_KEY;
  });

  it("drafts a deterministic physician query without calling Gemini when the key is unset", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await postClarification(
      clarificationRequest({ bundle: UPCODED_BUNDLE, audience: "physician_query", useGemini: true })
    );
    expect(res.status).toBe(200);
    const data = await readDraft(res);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(data.geminiConfigured).toBe(false);
    expect(data.draft.generationMode).toBe("deterministic-template");
    expect(data.draft.audience).toBe("physician_query");
    expect(data.draft.subject).toContain("R57.1");
    expect(data.draft.memo).toContain("118 mmHg");
    expect(data.draft.memo.length).toBeLessThanOrEqual(500);
    expect(data.draft.memo).not.toMatch(/[\u2013\u2014]/);
    expect(data.draft.citedFhirRefs).toContain("Observation/obs-bp-s-0104");
  });

  it("drafts a deterministic payer rationale whose figures match auditClaimBundle()", async () => {
    const report = auditClaimBundle(OVERLAP_BUNDLE, HISTORICAL_CLAIM_LEDGER);
    const res = await postClarification(
      clarificationRequest({ bundle: OVERLAP_BUNDLE, audience: "payer_determination" })
    );
    const { draft } = await readDraft(res);

    expect(draft.generationMode).toBe("deterministic-template");
    expect(draft.memo).toContain(`Risk ${report.totalScore}/100`);
    expect(draft.memo).toContain(report.engineVersion);
    expect(draft.citedFhirRefs).toEqual(expect.arrayContaining(["Encounter/enc-0109", "PriorClaim/CLM-2026-0088"]));
  });

  it("uses the discovered Gemini Flash model, strips em dashes, and never sends patient PII upstream", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const calls = mockGemini(() =>
      geminiResponse({
        subject: "Query \u2014 CLM-2026-0109 overlap",
        memo: "Please confirm the admission dates \u2014 the record overlaps another inpatient stay.",
      })
    );

    for (const bundle of [UPCODED_BUNDLE, OVERLAP_BUNDLE]) {
      for (const audience of ["physician_query", "payer_determination"] as const) {
        const res = await postClarification(clarificationRequest({ bundle, audience, useGemini: true }));
        expect(res.status).toBe(200);
        const data = await readDraft(res);
        expect(data.geminiConfigured).toBe(true);
        expect(data.draft.generationMode).toBe("gemini-2.5-flash");
        expect(data.draft.memo).toBe(
          "Please confirm the admission dates, the record overlaps another inpatient stay."
        );
        expect(data.draft.subject).not.toContain("\u2014");
      }
    }

    expect(calls).toHaveLength(4);
    const upstream = calls.map((c) => c.body).join("\n");
    for (const bundle of [UPCODED_BUNDLE, OVERLAP_BUNDLE]) {
      expect(upstream).not.toContain(bundle.patient.nationalIdRaw);
      expect(upstream).not.toContain(bundle.patient.displayInitials);
      expect(upstream).not.toContain(bundle.encounter.facilityId);
    }
    expect(upstream).not.toMatch(/sha256:[0-9a-f]/);
    expect(upstream).toContain("R57.1");
    for (const call of calls) {
      expect(call.url).toContain("/models/gemini-2.5-flash:generateContent");
      const body = RequestBodySchema.parse(JSON.parse(call.body));
      expect(body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
    }
  });

  it("falls back to the template when Gemini returns off-schema output", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    mockGemini(() => geminiResponse({ memo: 42 }));
    const res = await postClarification(
      clarificationRequest({ bundle: UPCODED_BUNDLE, audience: "physician_query", useGemini: true })
    );
    const data = await readDraft(res);
    expect(data.geminiConfigured).toBe(true);
    expect(data.draft.generationMode).toBe("deterministic-template");
  });

  it("rejects an unknown audience with 400 VALIDATION_ERROR", async () => {
    const res = await postClarification(clarificationRequest({ bundle: UPCODED_BUNDLE, audience: "patient_letter" }));
    expect(res.status).toBe(400);
    const json = z.object({ error: z.object({ code: z.string() }) }).parse(await res.json());
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });
});
