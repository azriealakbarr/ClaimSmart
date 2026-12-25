import { z } from "zod";

/** Model resource IDs as they appear in a `generateContent` URL path (`models/{id}:generateContent`). */
export type GeminiModelId = `gemini-${string}`;

type GeminiOutcome<T> =
  | { ok: true; model: GeminiModelId; json: T }
  | { ok: false; reason: string; statusCode: number | null; attemptedModels: GeminiModelId[] };

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

/** Per attempt. Structured output on Flash with thinking disabled returns well inside this. */
const GEMINI_TIMEOUT_MS = 12000;

/** `ListModels` results are reused for this long per API key. */
const MODEL_CACHE_TTL_MS = 10 * 60 * 1000;

/** Models tried per request, in ranked order. */
const MAX_MODEL_ATTEMPTS = 3;

/** Used only when `ListModels` itself fails (network, timeout, non-200, off-schema). */
const FALLBACK_MODELS: readonly GeminiModelId[] = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash"];

/** Non-text or specialized families that cannot answer a JSON extraction prompt. */
const EXCLUDED_MODEL_FRAGMENTS: readonly string[] = [
  "embedding",
  "imagen",
  "image",
  "veo",
  "tts",
  "audio",
  "live",
  "robotics",
  "computer-use",
  "aqa",
  "bisection",
  "learnlm",
  "gemma",
];

/** Keeps the model ID safe to interpolate into a URL path. */
const MODEL_ID_PATTERN = /^gemini-[a-z0-9.-]+$/;

function isGeminiModelId(value: string): value is GeminiModelId {
  return MODEL_ID_PATTERN.test(value);
}

/** `GEMINI_API_KEY` without surrounding whitespace, or `null` when unset or blank. */
export function readGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? key : null;
}

/** `GEMINI_MODEL` override (an optional `models/` prefix is accepted), or `null` when unset or invalid. */
function readGeminiModelOverride(): GeminiModelId | null {
  const raw = process.env.GEMINI_MODEL?.trim().replace(/^models\//, "").toLowerCase();
  return raw && isGeminiModelId(raw) ? raw : null;
}

const ListModelsSchema = z.object({
  models: z
    .array(
      z.object({
        name: z.string(),
        supportedGenerationMethods: z.array(z.string()).optional(),
      })
    )
    .optional()
    .default([]),
});

const GeminiEnvelopeSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().optional() })) }).optional(),
      })
    )
    .optional(),
});

const GoogleErrorSchema = z.object({ error: z.object({ status: z.string().optional() }) });

interface ModelRank {
  family: number;
  version: number;
  preview: number;
}

/** Flash first, then Flash-Lite, then other Gemini text models; newest version and stable builds first. */
function rankOf(id: GeminiModelId): ModelRank {
  const lite = id.includes("flash-lite");
  const flash = id.includes("flash");
  const version = id.endsWith("-latest") ? Number.POSITIVE_INFINITY : Number(id.match(/^gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
  return {
    family: flash && !lite ? 0 : lite ? 1 : 2,
    version,
    preview: /preview|exp/.test(id) ? 1 : 0,
  };
}

function compareModels(a: GeminiModelId, b: GeminiModelId): number {
  const ra = rankOf(a);
  const rb = rankOf(b);
  return (
    ra.family - rb.family ||
    rb.version - ra.version ||
    ra.preview - rb.preview ||
    a.length - b.length ||
    a.localeCompare(b)
  );
}

function selectTextModels(models: z.output<typeof ListModelsSchema>["models"]): GeminiModelId[] {
  const ids = new Set<GeminiModelId>();
  for (const model of models) {
    if (!model.supportedGenerationMethods?.includes("generateContent")) continue;
    const id = model.name.replace(/^models\//, "");
    if (!isGeminiModelId(id)) continue;
    if (EXCLUDED_MODEL_FRAGMENTS.some((fragment) => id.includes(fragment))) continue;
    ids.add(id);
  }
  return [...ids].sort(compareModels);
}

let modelCache: { apiKey: string; models: GeminiModelId[]; expiresAt: number } | null = null;

/**
 * Text models this API key can call, ranked fastest Flash first. Successful `ListModels`
 * results are cached for 10 minutes; a failed listing returns the static fallback list uncached.
 */
export async function resolveAvailableGeminiModels(apiKey: string): Promise<GeminiModelId[]> {
  if (modelCache && modelCache.apiKey === apiKey && modelCache.expiresAt > Date.now()) {
    return modelCache.models;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const response = await fetch(`${GEMINI_API_BASE}/models?pageSize=1000`, {
      headers: { "x-goog-api-key": apiKey },
      signal: controller.signal,
    });
    if (!response.ok) return [...FALLBACK_MODELS];
    const parsed = ListModelsSchema.safeParse(await response.json());
    const models = parsed.success ? selectTextModels(parsed.data.models) : [];
    if (models.length === 0) return [...FALLBACK_MODELS];
    modelCache = { apiKey, models, expiresAt: Date.now() + MODEL_CACHE_TTL_MS };
    return models;
  } catch {
    return [...FALLBACK_MODELS];
  } finally {
    clearTimeout(timer);
  }
}

function firstCandidateText(payload: unknown): string {
  const parsed = GeminiEnvelopeSchema.safeParse(payload);
  if (!parsed.success) return "";
  return parsed.data.candidates?.[0]?.content?.parts[0]?.text ?? "";
}

async function httpReason(response: Response): Promise<string> {
  const parsed = GoogleErrorSchema.safeParse(await response.json().catch(() => null));
  const status = parsed.success ? parsed.data.error.status : undefined;
  return `HTTP ${response.status}${status ? ` ${status}` : ""}`;
}

type Attempt =
  | { kind: "ok"; text: string }
  | { kind: "http"; status: number; reason: string }
  | { kind: "failed"; reason: string };

/**
 * `strict` sends `responseSchema` plus `thinkingConfig` (thinking off keeps latency low).
 * `relaxed` drops both for models that reject them with `400`, and states the schema in the prompt.
 */
async function callModel(
  apiKey: string,
  model: GeminiModelId,
  prompt: string,
  responseSchema: Record<string, unknown>,
  variant: "strict" | "relaxed"
): Promise<Attempt> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  const text =
    variant === "strict"
      ? prompt
      : `${prompt}\n\nRespond with one JSON object only, matching this schema:\n${JSON.stringify(responseSchema)}`;
  try {
    const response = await fetch(`${GEMINI_API_BASE}/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
          ...(variant === "strict" ? { responseSchema, thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
    });
    if (!response.ok) return { kind: "http", status: response.status, reason: await httpReason(response) };
    const output = firstCandidateText(await response.json().catch(() => null));
    return output ? { kind: "ok", text: output } : { kind: "failed", reason: "empty response" };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return { kind: "failed", reason: aborted ? `timed out after ${GEMINI_TIMEOUT_MS / 1000}s` : "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Status codes that mean "try the next discovered model" (not served, rate limited, or overloaded). */
function shouldAdvance(status: number): boolean {
  return status === 404 || status === 429 || status >= 500;
}

/**
 * Calls Gemini for strict JSON validated by `schema`, trying up to three discovered models
 * (`GEMINI_MODEL` first when set). `400` retries the same model once in relaxed mode;
 * `404`, `429`, and `5xx` advance to the next model. Auth errors, timeouts, network failures,
 * and off-schema output stop immediately. Failure reasons never include the API key.
 */
export async function generateGeminiJson<T>(
  apiKey: string,
  prompt: string,
  responseSchema: Record<string, unknown>,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>
): Promise<GeminiOutcome<T>> {
  const override = readGeminiModelOverride();
  const discovered = await resolveAvailableGeminiModels(apiKey);
  const candidates = (override ? [override, ...discovered.filter((m) => m !== override)] : discovered).slice(
    0,
    MAX_MODEL_ATTEMPTS
  );
  const attemptedModels: GeminiModelId[] = [];
  let last: { reason: string; statusCode: number | null } = {
    reason: "No Gemini text model is available for this API key",
    statusCode: null,
  };

  for (const model of candidates) {
    attemptedModels.push(model);
    let attempt = await callModel(apiKey, model, prompt, responseSchema, "strict");
    if (attempt.kind === "http" && attempt.status === 400) {
      attempt = await callModel(apiKey, model, prompt, responseSchema, "relaxed");
    }
    if (attempt.kind === "http") {
      last = { reason: `Gemini ${model} returned ${attempt.reason}`, statusCode: attempt.status };
      if (shouldAdvance(attempt.status)) continue;
      break;
    }
    if (attempt.kind === "failed") {
      last = { reason: `Gemini ${model} ${attempt.reason}`, statusCode: null };
      break;
    }
    const validated = schema.safeParse(parseJson(attempt.text));
    if (validated.success) return { ok: true, model, json: validated.data };
    last = { reason: `Gemini ${model} returned output that did not match the schema`, statusCode: 200 };
    break;
  }
  return { ok: false, ...last, attemptedModels };
}
