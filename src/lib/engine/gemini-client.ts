import { z } from "zod";
import type { GeminiDiagnostics } from "@/lib/api/schemas";

/** Model resource IDs as they appear in a `generateContent` URL path (`models/{id}:generateContent`). */
export type GeminiModelId = `gemini-${string}`;

/** Stable Flash model on the Gemini Developer API free tier. `GEMINI_MODEL` replaces it. */
export const DEFAULT_GEMINI_MODEL: GeminiModelId = "gemini-3.8-flash";
/** Tried once the primary model is not served (`404`) or stays overloaded after retries. */
export const FALLBACK_GEMINI_MODEL: GeminiModelId = "gemini-3.5-flash-lite";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

/** Whole call, every model and retry included. Keeps a serverless request well under its limit. */
const TOTAL_BUDGET_MS = 15_000;
/** Per HTTP attempt, capped by what is left of the total budget. */
const ATTEMPT_TIMEOUT_MS = 8_000;
/** An attempt is not started with less budget than this left. */
const MIN_ATTEMPT_MS = 1_500;
/** Attempts per model for transient errors (`429`, `5xx`, timeout, network). */
const MAX_ATTEMPTS_PER_MODEL = 2;
const BACKOFF_BASE_MS = 400;
const BACKOFF_JITTER_MS = 250;

/**
 * IDs that the Gemini API answers with `404 NOT_FOUND` for new projects: retired 1.x and 2.0
 * models, the bare `gemini-pro`, and `-latest` aliases. A `GEMINI_MODEL` override that matches
 * is ignored instead of failing every request.
 */
const RETIRED_MODEL_PATTERNS: readonly RegExp[] = [
  /^gemini-1\./,
  /^gemini-2\.[05]-/, // <-- tambahkan 2.5 di sini
  /^gemini-pro(-vision)?$/,
  /-latest$/,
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

interface ModelChain {
  models: GeminiModelId[];
  /** A `GEMINI_MODEL` value that was set but not used, with the reason. */
  ignoredOverride: { value: string; reason: string } | null;
}

/** Models tried in order: `GEMINI_MODEL` (when valid and not retired) or the default, then the fallback. */
export function resolveGeminiModelChain(): ModelChain {
  const raw = process.env.GEMINI_MODEL?.trim().replace(/^models\//, "").toLowerCase() ?? "";
  let primary = DEFAULT_GEMINI_MODEL;
  let ignoredOverride: ModelChain["ignoredOverride"] = null;
  if (raw) {
    if (!isGeminiModelId(raw)) {
      ignoredOverride = { value: raw, reason: "not a gemini-* model ID" };
    } else if (RETIRED_MODEL_PATTERNS.some((pattern) => pattern.test(raw))) {
      ignoredOverride = { value: raw, reason: "retired or alias ID that returns 404 for new projects" };
    } else {
      primary = raw;
    }
  }
  const models = primary === FALLBACK_GEMINI_MODEL ? [primary] : [primary, FALLBACK_GEMINI_MODEL];
  return { models, ignoredOverride };
}

const UsageSchema = z
  .object({
    promptTokenCount: z.number().int().nonnegative().optional(),
    candidatesTokenCount: z.number().int().nonnegative().optional(),
  })
  .optional();

const GeminiEnvelopeSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({ parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })) })
          .optional(),
        finishReason: z.string().optional(),
      })
    )
    .optional(),
  usageMetadata: UsageSchema,
  modelVersion: z.string().optional(),
});

const GoogleErrorSchema = z.object({
  error: z.object({
    status: z.string().optional(),
    details: z.array(z.object({ retryDelay: z.string().optional() }).passthrough()).optional(),
  }),
});

type Attempt =
  | {
      kind: "ok";
      text: string;
      servedBy: string | null;
      promptTokenCount: number | null;
      candidatesTokenCount: number | null;
    }
  | { kind: "empty"; reason: string; promptTokenCount: number | null; candidatesTokenCount: number | null }
  | { kind: "http"; status: number; reason: string; retryAfterMs: number | null }
  | { kind: "timeout" }
  | { kind: "network" };

/** One structured log line per attempt. Never contains the API key or the prompt. */
export interface GeminiCallLog {
  model: GeminiModelId;
  attempt: number;
  httpStatus: number | null;
  latencyMs: number;
  outcome: "ok" | "empty" | "http_error" | "timeout" | "network" | "schema_mismatch";
  promptTokenCount: number | null;
  candidatesTokenCount: number | null;
  servedBy: string | null;
  reason: string | null;
}

interface GeminiDeps {
  fetch: typeof fetch;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  random: () => number;
  log: (entry: GeminiCallLog) => void;
}

function writeLog(entry: GeminiCallLog): void {
  const line = JSON.stringify({ event: "gemini.call", ...entry });
  if (entry.outcome === "ok") console.info(line);
  else console.warn(line);
}

const DEFAULT_DEPS: GeminiDeps = {
  fetch: (input, init) => fetch(input, init),
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  random: () => Math.random(),
  log: writeLog,
};

/** `"37s"` / `"1.5s"` from a `RetryInfo` detail, in milliseconds. */
function parseRetryDelay(details: { retryDelay?: string }[] | undefined): number | null {
  for (const detail of details ?? []) {
    const match = detail.retryDelay?.match(/^(\d+(?:\.\d+)?)s$/);
    if (match?.[1]) return Math.round(Number(match[1]) * 1000);
  }
  return null;
}

async function httpFailure(response: Response): Promise<Extract<Attempt, { kind: "http" }>> {
  const parsed = GoogleErrorSchema.safeParse(await response.json().catch(() => null));
  const status = parsed.success ? parsed.data.error.status : undefined;
  return {
    kind: "http",
    status: response.status,
    reason: `HTTP ${response.status}${status ? ` ${status}` : ""}`,
    retryAfterMs: parsed.success ? parseRetryDelay(parsed.data.error.details) : null,
  };
}

function readSuccess(payload: unknown): Attempt {
  const parsed = GeminiEnvelopeSchema.safeParse(payload);
  if (!parsed.success) {
    return { kind: "empty", reason: "response was not a generateContent envelope", promptTokenCount: null, candidatesTokenCount: null };
  }
  const { candidates, usageMetadata, modelVersion } = parsed.data;
  const promptTokenCount = usageMetadata?.promptTokenCount ?? null;
  const candidatesTokenCount = usageMetadata?.candidatesTokenCount ?? null;
  const [first] = candidates ?? [];
  const text = (first?.content?.parts ?? [])
    .filter((part) => part.thought !== true)
    .map((part) => part.text ?? "")
    .join("");
  if (!text) {
    const finish = first?.finishReason ? ` (finishReason ${first.finishReason})` : "";
    return { kind: "empty", reason: `returned no text${finish}`, promptTokenCount, candidatesTokenCount };
  }
  return { kind: "ok", text, servedBy: modelVersion ?? null, promptTokenCount, candidatesTokenCount };
}

/**
 * `strict` sends `responseSchema` plus `thinkingConfig` (thinking off keeps latency low).
 * `relaxed` drops both for models that reject them with `400`, and states the schema in the prompt.
 */
async function callModel(
  deps: GeminiDeps,
  apiKey: string,
  model: GeminiModelId,
  prompt: string,
  responseSchema: Record<string, unknown>,
  variant: "strict" | "relaxed",
  timeoutMs: number
): Promise<Attempt> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const text =
    variant === "strict"
      ? prompt
      : `${prompt}\n\nRespond with one JSON object only, matching this schema:\n${JSON.stringify(responseSchema)}`;
  try {
    const response = await deps.fetch(`${GEMINI_API_BASE}/models/${model}:generateContent`, {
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
    if (!response.ok) return await httpFailure(response);
    return readSuccess(await response.json().catch(() => null));
  } catch (error) {
    return error instanceof Error && error.name === "AbortError" ? { kind: "timeout" } : { kind: "network" };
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

function isTransient(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

type GeminiOutcome<T> =
  | { ok: true; model: GeminiModelId; json: T; diagnostics: GeminiDiagnostics }
  | { ok: false; reason: string; statusCode: number | null; attemptedModels: GeminiModelId[]; diagnostics: GeminiDiagnostics };

/** Diagnostics for a response where Gemini was never called. */
export function geminiNotCalled(
  status: "not_configured" | "not_requested",
  reason: string | null
): GeminiDiagnostics {
  return {
    status,
    model: null,
    servedBy: null,
    httpStatus: null,
    latencyMs: 0,
    attempts: 0,
    promptTokenCount: null,
    candidatesTokenCount: null,
    reason,
  };
}

/**
 * Calls Gemini for strict JSON validated by `schema`, inside a 15 s total budget.
 *
 * - `429`, `408`, `5xx`, timeouts and network errors retry the same model once with
 *   exponential backoff and jitter (skipped when `retryDelay` exceeds the budget), then fall back.
 * - `404` is never retried: the next model in the chain is tried once.
 * - `400` retries the same model once in relaxed mode (no `responseSchema` / `thinkingConfig`).
 * - `401`, `403`, other `4xx`, empty output and off-schema output stop immediately.
 *
 * Every attempt is logged with model, HTTP status, latency and token counts. Failure reasons
 * never include the API key.
 */
export async function generateGeminiJson<T>(
  apiKey: string,
  prompt: string,
  responseSchema: Record<string, unknown>,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  deps: GeminiDeps = DEFAULT_DEPS
): Promise<GeminiOutcome<T>> {
  const startedAt = deps.now();
  const { models, ignoredOverride } = resolveGeminiModelChain();
  const attemptedModels: GeminiModelId[] = [];
  let attempts = 0;
  let last: { model: GeminiModelId | null; reason: string; statusCode: number | null } = {
    model: null,
    reason: "Gemini budget exhausted before the first call",
    statusCode: null,
  };
  const prefix = ignoredOverride ? `GEMINI_MODEL=${ignoredOverride.value} ignored (${ignoredOverride.reason}); ` : "";
  const remaining = () => TOTAL_BUDGET_MS - (deps.now() - startedAt);

  const fail = (): GeminiOutcome<T> => ({
    ok: false,
    reason: `${prefix}${last.reason}`,
    statusCode: last.statusCode,
    attemptedModels,
    diagnostics: {
      status: "fallback",
      model: last.model,
      servedBy: null,
      httpStatus: last.statusCode,
      latencyMs: Math.max(0, Math.round(deps.now() - startedAt)),
      attempts,
      promptTokenCount: null,
      candidatesTokenCount: null,
      reason: `${prefix}${last.reason}`,
    },
  });

  for (const model of models) {
    attemptedModels.push(model);
    let variant: "strict" | "relaxed" = "strict";
    let transientTries = 0;

    for (;;) {
      if (remaining() < MIN_ATTEMPT_MS) {
        last = { ...last, reason: `${last.reason}; total Gemini budget of ${TOTAL_BUDGET_MS / 1000}s used up` };
        return fail();
      }
      attempts += 1;
      const attemptStart = deps.now();
      const attempt = await callModel(
        deps,
        apiKey,
        model,
        prompt,
        responseSchema,
        variant,
        Math.min(ATTEMPT_TIMEOUT_MS, remaining())
      );
      const latencyMs = Math.max(0, Math.round(deps.now() - attemptStart));
      const base = { model, attempt: attempts, latencyMs, servedBy: null, promptTokenCount: null, candidatesTokenCount: null };

      if (attempt.kind === "ok") {
        const validated = schema.safeParse(parseJson(attempt.text));
        const tokens = {
          promptTokenCount: attempt.promptTokenCount,
          candidatesTokenCount: attempt.candidatesTokenCount,
        };
        if (validated.success) {
          deps.log({ ...base, ...tokens, servedBy: attempt.servedBy, httpStatus: 200, outcome: "ok", reason: null });
          return {
            ok: true,
            model,
            json: validated.data,
            diagnostics: {
              status: "live",
              model,
              servedBy: attempt.servedBy,
              httpStatus: 200,
              latencyMs: Math.max(0, Math.round(deps.now() - startedAt)),
              attempts,
              ...tokens,
              reason: ignoredOverride ? prefix.replace(/; $/, "") : null,
            },
          };
        }
        last = { model, reason: `Gemini ${model} returned output that did not match the schema`, statusCode: 200 };
        deps.log({ ...base, ...tokens, servedBy: attempt.servedBy, httpStatus: 200, outcome: "schema_mismatch", reason: last.reason });
        return fail();
      }

      if (attempt.kind === "empty") {
        last = { model, reason: `Gemini ${model} ${attempt.reason}`, statusCode: 200 };
        deps.log({
          ...base,
          promptTokenCount: attempt.promptTokenCount,
          candidatesTokenCount: attempt.candidatesTokenCount,
          httpStatus: 200,
          outcome: "empty",
          reason: last.reason,
        });
        return fail();
      }

      if (attempt.kind === "http") {
        last = { model, reason: `Gemini ${model} returned ${attempt.reason}`, statusCode: attempt.status };
        deps.log({ ...base, httpStatus: attempt.status, outcome: "http_error", reason: last.reason });
        if (attempt.status === 400 && variant === "strict") {
          variant = "relaxed";
          continue;
        }
        if (attempt.status === 404) break;
        if (!isTransient(attempt.status)) return fail();
      } else {
        const what = attempt.kind === "timeout" ? "timed out" : "was unreachable";
        last = { model, reason: `Gemini ${model} ${what}`, statusCode: null };
        deps.log({ ...base, httpStatus: null, outcome: attempt.kind, reason: last.reason });
      }

      transientTries += 1;
      if (transientTries >= MAX_ATTEMPTS_PER_MODEL) break;
      const backoff = BACKOFF_BASE_MS * 2 ** (transientTries - 1) + Math.round(deps.random() * BACKOFF_JITTER_MS);
      const retryAfter = attempt.kind === "http" ? (attempt.retryAfterMs ?? 0) : 0;
      const wait = Math.max(backoff, retryAfter);
      if (wait + MIN_ATTEMPT_MS > remaining()) break;
      await deps.sleep(wait);
    }
  }
  return fail();
}
