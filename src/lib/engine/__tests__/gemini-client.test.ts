import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODEL,
  generateGeminiJson,
  resolveGeminiModelChain,
  type GeminiCallLog,
} from "@/lib/engine/gemini-client";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const AnswerSchema = z.object({ answer: z.string() });
const RESPONSE_SCHEMA = { type: "OBJECT", properties: { answer: { type: "STRING" } }, required: ["answer"] };

const GenerateBodySchema = z.object({
  contents: z.array(z.object({ parts: z.array(z.object({ text: z.string() })) })),
  generationConfig: z.object({
    responseSchema: z.record(z.unknown()).optional(),
    thinkingConfig: z.object({ thinkingBudget: z.number() }).optional(),
  }),
});

interface Call {
  url: string;
  model: string | null;
  apiKeyHeader: string | null;
  body: z.infer<typeof GenerateBodySchema>;
  at: number;
}

type Reply = Response | "timeout" | "network";

function answer(text: string, usage = { promptTokenCount: 120, candidatesTokenCount: 34 }, modelVersion?: string) {
  return Response.json({
    candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }],
    usageMetadata: usage,
    ...(modelVersion ? { modelVersion } : {}),
  });
}

function googleError(code: number, status: string, retryDelay?: string): Response {
  const details = retryDelay ? [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay }] : [];
  return Response.json({ error: { code, status, message: "details", details } }, { status: code });
}

/**
 * Fake Gemini API plus a virtual clock: `sleep` and each call advance `now` instead of waiting,
 * so retry, backoff and budget behaviour run instantly and deterministically.
 */
function harness(reply: (model: string, call: Call) => Reply, latencyMs = 200) {
  const startedAt = 1_000_000;
  let now = startedAt;
  const calls: Call[] = [];
  const sleeps: number[] = [];
  const logs: GeminiCallLog[] = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const call: Call = {
      url,
      model: url.match(/models\/([^:]+):generateContent$/)?.[1] ?? null,
      apiKeyHeader: new Headers(init?.headers).get("x-goog-api-key"),
      body: GenerateBodySchema.parse(JSON.parse(typeof init?.body === "string" ? init.body : "{}")),
      at: now,
    };
    calls.push(call);
    const result = reply(call.model ?? "", call);
    if (result === "timeout") {
      // A hung request lasts until the client aborts it: 8 s, or whatever is left of the 15 s budget.
      now += Math.min(8000, 15_000 - (now - startedAt));
      throw new DOMException("aborted", "AbortError");
    }
    now += latencyMs;
    if (result === "network") throw new TypeError("fetch failed");
    return result;
  };
  const deps = {
    fetch: fakeFetch,
    now: () => now,
    sleep: async (ms: number) => {
      sleeps.push(ms);
      now += ms;
    },
    random: () => 0.5,
    log: (entry: GeminiCallLog) => logs.push(entry),
  };
  const run = (key = "unit-key") => generateGeminiJson(key, "prompt", RESPONSE_SCHEMA, AnswerSchema, deps);
  return { calls, sleeps, logs, run };
}

afterEach(() => {
  delete process.env.GEMINI_MODEL;
});

describe("resolveGeminiModelChain", () => {
  it("defaults to gemini-2.5-flash with gemini-2.5-flash-lite as the fallback", () => {
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-2.5-flash");
    expect(FALLBACK_GEMINI_MODEL).toBe("gemini-2.5-flash-lite");
    expect(resolveGeminiModelChain()).toEqual({
      models: ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
      ignoredOverride: null,
    });
  });

  it("puts a valid GEMINI_MODEL first (trimmed, models/ prefix stripped) and keeps the fallback", () => {
    process.env.GEMINI_MODEL = "  models/Gemini-3.5-Flash-Lite ";
    expect(resolveGeminiModelChain().models).toEqual(["gemini-3.5-flash-lite", "gemini-2.5-flash-lite"]);
    process.env.GEMINI_MODEL = "gemini-2.5-flash-lite";
    expect(resolveGeminiModelChain().models).toEqual(["gemini-2.5-flash-lite"]);
  });

  it("ignores retired and alias IDs that 404 for new projects, and malformed values", () => {
    for (const retired of ["gemini-flash-latest", "gemini-2.0-flash", "gemini-1.5-flash", "gemini-pro", "gemini-flash-lite-latest"]) {
      process.env.GEMINI_MODEL = retired;
      const chain = resolveGeminiModelChain();
      expect(chain.models).toEqual(["gemini-2.5-flash", "gemini-2.5-flash-lite"]);
      expect(chain.ignoredOverride?.value).toBe(retired);
    }
    process.env.GEMINI_MODEL = "gpt-4o/../../x";
    expect(resolveGeminiModelChain().ignoredOverride?.reason).toBe("not a gemini-* model ID");
  });
});

describe("generateGeminiJson", () => {
  it("calls v1beta generateContent with the key in a header and reports latency and token counts", async () => {
    const { calls, logs, run } = harness(() => answer('{"answer":"ok"}', undefined, "gemini-2.5-flash"));
    const outcome = await run("secret-key");

    expect(outcome).toMatchObject({ ok: true, model: "gemini-2.5-flash", json: { answer: "ok" } });
    expect(outcome.diagnostics).toEqual({
      status: "live",
      model: "gemini-2.5-flash",
      servedBy: "gemini-2.5-flash",
      httpStatus: 200,
      latencyMs: 200,
      attempts: 1,
      promptTokenCount: 120,
      candidatesTokenCount: 34,
      reason: null,
    });
    expect(calls[0]?.url).toBe(`${API_BASE}/models/gemini-2.5-flash:generateContent`);
    expect(calls[0]?.url).not.toContain("secret-key");
    expect(calls[0]?.apiKeyHeader).toBe("secret-key");
    expect(calls[0]?.body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(logs).toEqual([
      {
        model: "gemini-2.5-flash",
        attempt: 1,
        httpStatus: 200,
        latencyMs: 200,
        outcome: "ok",
        promptTokenCount: 120,
        candidatesTokenCount: 34,
        servedBy: "gemini-2.5-flash",
        reason: null,
      },
    ]);
    expect(JSON.stringify(logs)).not.toContain("secret-key");
  });

  it("never retries a 404: it tries the fallback model exactly once", async () => {
    const { calls, sleeps, run } = harness((model) =>
      model === "gemini-2.5-flash" ? googleError(404, "NOT_FOUND") : answer('{"answer":"lite"}')
    );
    const outcome = await run();
    expect(outcome).toMatchObject({ ok: true, model: "gemini-2.5-flash-lite", json: { answer: "lite" } });
    expect(calls.map((c) => c.model)).toEqual(["gemini-2.5-flash", "gemini-2.5-flash-lite"]);
    expect(sleeps).toEqual([]);
  });

  it("stops after one 404 per model when both are not served", async () => {
    const { calls, run } = harness(() => googleError(404, "NOT_FOUND"));
    const outcome = await run();
    expect(outcome).toMatchObject({
      ok: false,
      statusCode: 404,
      reason: "Gemini gemini-2.5-flash-lite returned HTTP 404 NOT_FOUND",
      attemptedModels: ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
    });
    expect(outcome.diagnostics).toMatchObject({ status: "fallback", httpStatus: 404, attempts: 2 });
    expect(calls).toHaveLength(2);
  });

  it("retries 503 with exponential backoff and jitter, then succeeds on the same model", async () => {
    let n = 0;
    const { calls, sleeps, run } = harness(() => {
      n += 1;
      return n === 1 ? googleError(503, "UNAVAILABLE") : answer('{"answer":"second"}');
    });
    const outcome = await run();
    expect(outcome).toMatchObject({ ok: true, model: "gemini-2.5-flash" });
    expect(outcome.diagnostics.attempts).toBe(2);
    expect(calls.map((c) => c.model)).toEqual(["gemini-2.5-flash", "gemini-2.5-flash"]);
    // 400 ms base plus 0.5 * 250 ms jitter.
    expect(sleeps).toEqual([525]);
  });

  it("falls back to the secondary model after two 503s and to the lexicon after two more", async () => {
    const { calls, sleeps, run } = harness(() => googleError(503, "UNAVAILABLE"));
    const outcome = await run();
    expect(outcome).toMatchObject({
      ok: false,
      statusCode: 503,
      reason: "Gemini gemini-2.5-flash-lite returned HTTP 503 UNAVAILABLE",
    });
    expect(calls.map((c) => c.model)).toEqual([
      "gemini-2.5-flash",
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-2.5-flash-lite",
    ]);
    expect(sleeps).toEqual([525, 525]);
  });

  it("skips the same-model retry when a 429 retryDelay exceeds the budget, and moves to the fallback", async () => {
    const { calls, sleeps, run } = harness((model) =>
      model === "gemini-2.5-flash" ? googleError(429, "RESOURCE_EXHAUSTED", "37s") : answer('{"answer":"lite"}')
    );
    const outcome = await run();
    expect(outcome).toMatchObject({ ok: true, model: "gemini-2.5-flash-lite" });
    expect(calls.map((c) => c.model)).toEqual(["gemini-2.5-flash", "gemini-2.5-flash-lite"]);
    expect(sleeps).toEqual([]);
  });

  it("stops on 401/403 instead of burning the fallback model", async () => {
    for (const [code, status] of [
      [401, "UNAUTHENTICATED"],
      [403, "PERMISSION_DENIED"],
    ] as const) {
      const { calls, run } = harness(() => googleError(code, status));
      const outcome = await run();
      expect(outcome).toMatchObject({ ok: false, statusCode: code, attemptedModels: ["gemini-2.5-flash"] });
      expect(calls).toHaveLength(1);
    }
  });

  it("retries a 400 once without responseSchema and thinkingConfig", async () => {
    const { calls, run } = harness((_model, call) =>
      call.body.generationConfig.thinkingConfig ? googleError(400, "INVALID_ARGUMENT") : answer('{"answer":"relaxed"}')
    );
    const outcome = await run();
    expect(outcome).toMatchObject({ ok: true, model: "gemini-2.5-flash", json: { answer: "relaxed" } });
    const [strict, relaxed] = calls;
    expect(strict?.body.generationConfig.responseSchema).toEqual(RESPONSE_SCHEMA);
    expect(relaxed?.body.generationConfig.thinkingConfig).toBeUndefined();
    expect(relaxed?.body.generationConfig.responseSchema).toBeUndefined();
    expect(relaxed?.body.contents[0]?.parts[0]?.text).toContain('"answer"');
  });

  it("keeps the whole call inside the 15 s budget when every attempt times out", async () => {
    const { calls, run } = harness(() => "timeout");
    const outcome = await run();
    expect(outcome.ok).toBe(false);
    expect(outcome.diagnostics.latencyMs).toBeLessThanOrEqual(15_000);
    expect(outcome.diagnostics.reason).toContain("timed out");
    // 8 s, 525 ms backoff, then the 6.475 s left: no third attempt starts.
    expect(calls).toHaveLength(2);
    expect(calls.map((c) => c.model)).toEqual(["gemini-2.5-flash", "gemini-2.5-flash"]);
  });

  it("reports off-schema and empty output as fallbacks, never as live output", async () => {
    const offSchema = await harness(() => answer('{"answer":42}')).run();
    expect(offSchema).toMatchObject({
      ok: false,
      reason: "Gemini gemini-2.5-flash returned output that did not match the schema",
    });
    expect(offSchema.diagnostics.status).toBe("fallback");

    const empty = await harness(() =>
      Response.json({ candidates: [{ finishReason: "SAFETY" }], usageMetadata: { promptTokenCount: 80, candidatesTokenCount: 0 } })
    ).run();
    expect(empty).toMatchObject({ ok: false, reason: "Gemini gemini-2.5-flash returned no text (finishReason SAFETY)" });
    expect(empty.diagnostics.status).toBe("fallback");
  });

  it("names an ignored GEMINI_MODEL in the outcome so the UI can show it", async () => {
    process.env.GEMINI_MODEL = "gemini-flash-latest";
    const { calls, run } = harness(() => answer('{"answer":"ok"}'));
    const outcome = await run();
    expect(calls[0]?.model).toBe("gemini-2.5-flash");
    expect(outcome.diagnostics.reason).toBe(
      "GEMINI_MODEL=gemini-flash-latest ignored (retired or alias ID that returns 404 for new projects)"
    );
  });

  it("retries a network error once before falling back", async () => {
    let n = 0;
    const { calls, run } = harness(() => {
      n += 1;
      return n === 1 ? "network" : answer('{"answer":"ok"}');
    });
    expect(await run()).toMatchObject({ ok: true, model: "gemini-2.5-flash" });
    expect(calls).toHaveLength(2);
  });
});
