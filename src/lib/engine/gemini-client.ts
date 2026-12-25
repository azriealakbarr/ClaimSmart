import { z } from "zod";

type GeminiModel = "gemini-2.5-flash" | "gemini-2.0-flash";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

/** Per attempt. Structured output on 2.5 Flash with thinking disabled returns well inside this. */
const GEMINI_TIMEOUT_MS = 12000;

/** `GEMINI_API_KEY` without surrounding whitespace, or `null` when unset or blank. */
export function readGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? key : null;
}

const GeminiEnvelopeSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().optional() })) }).optional(),
      })
    )
    .optional(),
});

function firstCandidateText(payload: unknown): string {
  const parsed = GeminiEnvelopeSchema.safeParse(payload);
  if (!parsed.success) return "";
  return parsed.data.candidates?.[0]?.content?.parts[0]?.text ?? "";
}

/**
 * Calls Gemini with a strict JSON response schema, trying each model in order.
 * A non-200 response moves on to the next model. A timeout, network failure, or
 * unparsable body returns `null` so the caller falls back to its deterministic path.
 */
export async function generateGeminiJson(
  apiKey: string,
  prompt: string,
  responseSchema: Record<string, unknown>,
  models: readonly GeminiModel[]
): Promise<{ model: GeminiModel; json: unknown } | null> {
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
    try {
      const response = await fetch(`${GEMINI_BASE_URL}/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
            responseSchema,
            // 2.5 Flash thinks by default; structured extraction does not need it and it
            // pushes latency past the timeout. 2.0 Flash rejects the field.
            ...(model === "gemini-2.5-flash" ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      });
      if (!response.ok) continue;
      const text = firstCandidateText(await response.json());
      if (!text) return null;
      return { model, json: JSON.parse(text) };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}
