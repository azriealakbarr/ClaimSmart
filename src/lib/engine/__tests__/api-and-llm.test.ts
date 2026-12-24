import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/audit/route";
import { GOLDEN_CLAIM_BUNDLES } from "@/lib/demo/scenarios";
import { extractClinicalSignalsWithOptionalGemini } from "@/lib/engine/llm-extractor";

describe("Optional Gemini Structured Extractor & POST /api/audit Route", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.GEMINI_API_KEY;
  });

  it("falls back cleanly to deterministic lexicon when GEMINI_API_KEY is unset", async () => {
    const signals = await extractClinicalSignalsWithOptionalGemini(
      "Patient remained hemodynamically stable with mild dehydration and no signs of shock.",
      true
    );
    expect(signals.extractionMode).toBe("deterministic-lexicon");
    expect(signals.assertsHemodynamicStability).toBe(true);
    expect(signals.negatesShockOrHypotension).toBe(true);
  });

  it("parses structured JSON output when GEMINI_API_KEY is configured and endpoint responds", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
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
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const signals = await extractClinicalSignalsWithOptionalGemini(
      "Patient remained hemodynamically stable.",
      true
    );
    expect(signals.extractionMode).toBe("gemini-structured");
    expect(signals.evidenceQuotes).toContain("hemodynamically stable");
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
});
