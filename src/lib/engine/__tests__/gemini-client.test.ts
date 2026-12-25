import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { generateGeminiJson, resolveAvailableGeminiModels } from "@/lib/engine/gemini-client";

const LIST_URL = "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000";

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
  body: z.infer<typeof GenerateBodySchema> | null;
}

let keyCounter = 0;
/** The discovery cache is keyed by API key, so each test gets a fresh one. */
function freshKey(): string {
  keyCounter += 1;
  return `unit-key-${keyCounter}`;
}

function listModels(names: { name: string; methods?: string[] }[]): Response {
  return Response.json({
    models: names.map(({ name, methods = ["generateContent", "countTokens"] }) => ({
      name: `models/${name}`,
      supportedGenerationMethods: methods,
    })),
  });
}

function answer(text: string): Response {
  return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
}

function googleError(code: number, status: string): Response {
  return Response.json({ error: { code, status, message: "details" } }, { status: code });
}

/** Fake Generative Language API: `list` answers ListModels, `generate` answers each generateContent call. */
function fakeGemini(list: () => Response, generate: (model: string, call: Call) => Response): Call[] {
  const calls: Call[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    const model = url.match(/models\/([^:]+):generateContent$/)?.[1] ?? null;
    const call: Call = {
      url,
      model,
      apiKeyHeader: headers.get("x-goog-api-key"),
      body: typeof init?.body === "string" ? GenerateBodySchema.parse(JSON.parse(init.body)) : null,
    };
    calls.push(call);
    return model ? generate(model, call) : list();
  });
  return calls;
}

const generateCalls = (calls: Call[]) => calls.filter((c) => c.model !== null);

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.GEMINI_MODEL;
});

describe("resolveAvailableGeminiModels", () => {
  it("keeps generateContent text models, drops specialized families, and ranks Flash first", async () => {
    const calls = fakeGemini(
      () =>
        listModels([
          { name: "gemini-2.5-pro" },
          { name: "gemini-2.0-flash-lite" },
          { name: "gemini-2.0-flash" },
          { name: "gemini-2.5-flash" },
          { name: "gemini-2.5-flash-preview-09-2025" },
          { name: "gemini-flash-latest" },
          { name: "gemini-2.5-flash-lite" },
          { name: "gemini-embedding-001", methods: ["embedContent"] },
          { name: "text-embedding-004", methods: ["embedContent"] },
          { name: "imagen-4.0-generate-001", methods: ["predict"] },
          { name: "gemini-2.5-flash-image" },
          { name: "gemini-2.5-flash-preview-tts" },
          { name: "gemini-2.5-flash-native-audio-latest" },
          { name: "gemini-robotics-er-1.5-preview" },
          { name: "gemini-2.5-computer-use-preview-10-2025" },
          { name: "gemma-3-27b-it" },
          { name: "learnlm-2.0-flash-experimental" },
          { name: "aqa", methods: ["generateAnswer"] },
          { name: "veo-3.0-generate-001", methods: ["predictLongRunning"] },
          { name: "gemini-1.5-flash", methods: ["countTokens"] },
        ]),
      () => answer("{}")
    );

    const key = freshKey();
    const models = await resolveAvailableGeminiModels(key);

    expect(models).toEqual([
      "gemini-flash-latest",
      "gemini-2.5-flash",
      "gemini-2.5-flash-preview-09-2025",
      "gemini-2.0-flash",
      "gemini-2.5-flash-lite",
      "gemini-2.0-flash-lite",
      "gemini-2.5-pro",
    ]);
    expect(calls[0]?.url).toBe(LIST_URL);
    expect(calls[0]?.url).not.toContain(key);
    expect(calls[0]?.apiKeyHeader).toBe(key);
  });

  it("caches a successful listing for 10 minutes per key", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    const calls = fakeGemini(() => listModels([{ name: "gemini-2.5-flash" }]), () => answer("{}"));
    const key = freshKey();

    await resolveAvailableGeminiModels(key);
    now.mockReturnValue(1_000_000 + 9 * 60 * 1000);
    await resolveAvailableGeminiModels(key);
    expect(calls).toHaveLength(1);

    now.mockReturnValue(1_000_000 + 11 * 60 * 1000);
    await resolveAvailableGeminiModels(key);
    expect(calls).toHaveLength(2);
  });

  it("falls back to the static Flash list only when ListModels itself fails", async () => {
    const calls = fakeGemini(() => googleError(403, "PERMISSION_DENIED"), () => answer("{}"));
    const key = freshKey();
    expect(await resolveAvailableGeminiModels(key)).toEqual([
      "gemini-flash-latest",
      "gemini-2.5-flash",
      "gemini-2.0-flash",
    ]);
    // Failures are not cached, so the next request retries discovery.
    await resolveAvailableGeminiModels(key);
    expect(calls).toHaveLength(2);
  });
});

describe("generateGeminiJson", () => {
  it("advances past a 404 NotFound model to the next discovered model", async () => {
    const calls = fakeGemini(
      () => listModels([{ name: "gemini-3-flash-preview" }, { name: "gemini-2.5-flash" }, { name: "gemini-2.5-pro" }]),
      (model) => (model === "gemini-2.5-flash" ? answer('{"answer":"ok"}') : googleError(404, "NOT_FOUND"))
    );

    const outcome = await generateGeminiJson(freshKey(), "prompt", RESPONSE_SCHEMA, AnswerSchema);

    expect(outcome).toEqual({ ok: true, model: "gemini-2.5-flash", json: { answer: "ok" } });
    expect(generateCalls(calls).map((c) => c.model)).toEqual(["gemini-3-flash-preview", "gemini-2.5-flash"]);
  });

  it("sends thinkingConfig and responseSchema first, then retries once without them on 400", async () => {
    const calls = fakeGemini(
      () => listModels([{ name: "gemini-2.5-pro" }]),
      (_model, call) =>
        call.body?.generationConfig.thinkingConfig
          ? googleError(400, "INVALID_ARGUMENT")
          : answer('{"answer":"relaxed"}')
    );

    const outcome = await generateGeminiJson(freshKey(), "prompt", RESPONSE_SCHEMA, AnswerSchema);

    expect(outcome).toEqual({ ok: true, model: "gemini-2.5-pro", json: { answer: "relaxed" } });
    const [strict, relaxed] = generateCalls(calls);
    expect(strict?.body?.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(strict?.body?.generationConfig.responseSchema).toEqual(RESPONSE_SCHEMA);
    expect(relaxed?.body?.generationConfig.thinkingConfig).toBeUndefined();
    expect(relaxed?.body?.generationConfig.responseSchema).toBeUndefined();
    expect(relaxed?.body?.contents[0]?.parts[0]?.text).toContain('"answer"');
  });

  it("reports the last HTTP status and every attempted model when all three fail, without the key", async () => {
    const key = freshKey();
    const calls = fakeGemini(
      () =>
        listModels([
          { name: "gemini-2.5-flash" },
          { name: "gemini-2.0-flash" },
          { name: "gemini-2.5-flash-lite" },
          { name: "gemini-2.5-pro" },
        ]),
      (model) => (model === "gemini-2.0-flash" ? googleError(429, "RESOURCE_EXHAUSTED") : googleError(404, "NOT_FOUND"))
    );

    const outcome = await generateGeminiJson(key, "prompt", RESPONSE_SCHEMA, AnswerSchema);

    expect(outcome).toEqual({
      ok: false,
      reason: "Gemini gemini-2.5-flash-lite returned HTTP 404 NOT_FOUND",
      statusCode: 404,
      attemptedModels: ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite"],
    });
    expect(generateCalls(calls)).toHaveLength(3);
    expect(JSON.stringify(outcome)).not.toContain(key);
  });

  it("stops on an auth error instead of burning the remaining models", async () => {
    const calls = fakeGemini(
      () => listModels([{ name: "gemini-2.5-flash" }, { name: "gemini-2.0-flash" }]),
      () => googleError(403, "PERMISSION_DENIED")
    );
    const outcome = await generateGeminiJson(freshKey(), "prompt", RESPONSE_SCHEMA, AnswerSchema);
    expect(outcome).toMatchObject({ ok: false, statusCode: 403, attemptedModels: ["gemini-2.5-flash"] });
    expect(generateCalls(calls)).toHaveLength(1);
  });

  it("puts a valid GEMINI_MODEL override ahead of the discovered models", async () => {
    process.env.GEMINI_MODEL = "  models/gemini-2.5-pro ";
    const calls = fakeGemini(
      () => listModels([{ name: "gemini-2.5-flash" }, { name: "gemini-2.5-pro" }]),
      () => answer('{"answer":"pro"}')
    );
    const outcome = await generateGeminiJson(freshKey(), "prompt", RESPONSE_SCHEMA, AnswerSchema);
    expect(outcome).toMatchObject({ ok: true, model: "gemini-2.5-pro" });
    expect(generateCalls(calls).map((c) => c.model)).toEqual(["gemini-2.5-pro"]);
  });

  it("returns a schema reason for off-schema output and a timeout reason for an aborted call", async () => {
    fakeGemini(() => listModels([{ name: "gemini-2.5-flash" }]), () => answer('{"answer":42}'));
    expect(await generateGeminiJson(freshKey(), "prompt", RESPONSE_SCHEMA, AnswerSchema)).toMatchObject({
      ok: false,
      reason: "Gemini gemini-2.5-flash returned output that did not match the schema",
    });

    vi.restoreAllMocks();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input) === LIST_URL) return listModels([{ name: "gemini-2.5-flash" }]);
      throw new DOMException("aborted", "AbortError");
    });
    expect(await generateGeminiJson(freshKey(), "prompt", RESPONSE_SCHEMA, AnswerSchema)).toMatchObject({
      ok: false,
      reason: "Gemini gemini-2.5-flash timed out after 12s",
      statusCode: null,
    });
  });
});
