import { beforeEach, describe, expect, it } from "vitest";
import { PUT as putClaim } from "@/app/api/v1/claims/[claimId]/route";
import { POST as postReset } from "@/app/api/v1/demo/reset/route";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle } from "@/lib/engine/audit-claim";
import { extractClinicalSignalsDeterministic } from "@/lib/engine/clinical-lexicon";
import type { ClaimBundle } from "@/lib/fhir/schemas";
import { z } from "zod";

const UPCODED_CLAIM = "CLM-2026-0104";
const CLEAN_CLAIM = "CLM-2026-0121";

const ErrorEnvelopeSchema = z.object({
  success: z.literal(false),
  error: z.object({ code: z.string(), message: z.string() }),
});

function goldenBundle(claimId: string): ClaimBundle {
  const bundle = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
  if (!bundle) throw new Error(`Missing golden bundle ${claimId}`);
  return structuredClone(bundle);
}

function audit(bundle: ClaimBundle) {
  return auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
}

function withExtraCondition(claimId: string, icd10Code: string): ClaimBundle {
  const bundle = goldenBundle(claimId);
  bundle.conditions.push({
    resourceType: "Condition",
    id: `cond-guard-${icd10Code}`,
    role: "secondary",
    icd10Code,
    display: "Code outside the evidence rubric",
  });
  return bundle;
}

describe("Golden demo scores", () => {
  it("stay pinned at [84, 92, 63, 0, 0]", () => {
    expect(GOLDEN_CLAIM_BUNDLES.map((b) => audit(b).totalScore)).toEqual([84, 92, 63, 0, 0]);
  });
});

describe("Unsupported tariff guard", () => {
  it("routes a $999,999 MCC claim with the secondary diagnosis stripped to TIER_2_AUDITOR_FLAG", () => {
    const bundle = goldenBundle(UPCODED_CLAIM);
    bundle.conditions = bundle.conditions.filter((c) => c.role === "primary");
    bundle.claim.claimedTariffUsd = 999_999;

    const report = audit(bundle);
    expect(report.tier.code).toBe("TIER_2_AUDITOR_FLAG");
    expect(report.findings.map((f) => f.id)).toContain("TARIFF-UNSUPPORTED");
    expect(report.tariffVarianceUsd).toBe(999_999 - bundle.claim.baseTariffUsd);
  });
});

describe("ICD-10 code normalization and unknown-code hold", () => {
  it.each(["R65.21", "I21.0"])("holds unknown code %s for manual coder review", (code) => {
    const report = audit(withExtraCondition(CLEAN_CLAIM, code));
    expect(report.totalScore).toBeGreaterThanOrEqual(20);
    expect(report.tier.code).not.toBe("FAST_TRACK");
    expect(report.findings.map((f) => f.id)).toContain(`NO-RUBRIC-${code}`);
  });

  it("scores lowercase r57.1 the same as R57.1", () => {
    const bundle = goldenBundle(UPCODED_CLAIM);
    bundle.conditions = bundle.conditions.map((c) =>
      c.icd10Code === "R57.1" ? { ...c, icd10Code: "r57.1" } : c
    );
    expect(audit(bundle).totalScore).toBe(84);
  });

  it("counts a duplicated code once", () => {
    const bundle = withExtraCondition(UPCODED_CLAIM, "R57.1");
    expect(audit(bundle).totalScore).toBe(84);
  });
});

describe("Clinical lexicon negation guard", () => {
  it("ignores negated resuscitation and stability phrases", () => {
    const signals = extractClinicalSignalsDeterministic(
      "No rapid IV bolus given. Not hemodynamically stable."
    );
    expect(signals.mentionsShockResuscitation).toBe(false);
    expect(signals.assertsHemodynamicStability).toBe(false);
  });

  it("still detects affirmed phrases", () => {
    const signals = extractClinicalSignalsDeterministic(
      "Rapid IV bolus given. Patient hemodynamically stable."
    );
    expect(signals.mentionsShockResuscitation).toBe(true);
    expect(signals.assertsHemodynamicStability).toBe(true);
  });
});

describe("Submit integrity guard", () => {
  beforeEach(async () => {
    await postReset();
  });

  async function submit(bundle: ClaimBundle) {
    const claimId = bundle.claim.claimId;
    const response = await putClaim(
      new Request(`http://localhost:3000/api/v1/claims/${claimId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-Demo-Role": "coder" },
        body: JSON.stringify({ bundle }),
      }),
      { params: Promise.resolve({ claimId }) }
    );
    return { status: response.status, body: ErrorEnvelopeSchema.parse(await response.json()) };
  }

  it("rejects a tampered baseTariffUsd with 422 UNPROCESSABLE", async () => {
    const bundle = goldenBundle(UPCODED_CLAIM);
    bundle.claim.baseTariffUsd = bundle.claim.claimedTariffUsd;
    const { status, body } = await submit(bundle);
    expect(status).toBe(422);
    expect(body.error.code).toBe("UNPROCESSABLE");
  });

  it("rejects a tampered patient.nationalIdRaw with 422 UNPROCESSABLE", async () => {
    const bundle = goldenBundle(UPCODED_CLAIM);
    bundle.patient.nationalIdRaw = "SIM-NID-0000000000";
    const { status, body } = await submit(bundle);
    expect(status).toBe(422);
    expect(body.error.code).toBe("UNPROCESSABLE");
  });
});
