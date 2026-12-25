import React from "react";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle } from "@/lib/engine/audit-claim";

const SAMPLE_CLAIM_ID = "CLM-2026-0104";

/**
 * Four-stage triage preview under the hero. Every value comes from `auditClaimBundle()` on the
 * golden CLM-2026-0104 fixture, so the strip changes when the engine does.
 */
export function TriagePipeline() {
  const bundle = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === SAMPLE_CLAIM_ID);
  if (!bundle) return null;
  const report = auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
  // Patient, Encounter and Composition, plus every Condition, Observation, Procedure and MedicationRequest.
  const resources =
    3 + bundle.conditions.length + bundle.observations.length + bundle.procedures.length + bundle.medicationRequests.length;
  const unmet = report.evidenceChecklist.filter((item) => !item.satisfied).length;

  const steps = [
    {
      index: "01",
      title: "Ingest",
      value: (
        <>
          <span className="font-mono-code">{bundle.claim.claimId}</span> · {resources} FHIR R4 resources
        </>
      ),
    },
    {
      index: "02",
      title: "Risk score",
      value: (
        <>
          <span className="font-mono-code tabular-nums">{report.totalScore}/100</span> · {unmet} unmet criteria
        </>
      ),
      tone: "crit",
    },
    {
      index: "03",
      title: "Tier routing",
      value: `${report.tier.shortLabel} ${report.tier.rangeLabel}`,
      tone: "crit",
    },
    {
      index: "04",
      title: "Human decision",
      value: "Payer verifier records the verdict",
      tone: "accent",
    },
  ] as const;

  return (
    <ol className="pipeline mt-10" aria-label={`Triage pipeline for ${bundle.claim.claimId}, Simulated FHIR Sandbox`}>
      {steps.map((step, i) => (
        <li
          key={step.index}
          className="pipeline-step"
          data-tone={"tone" in step ? step.tone : undefined}
          style={{ "--stagger": i }}
        >
          <span className="pipeline-index">{step.index}</span>
          <span className="pipeline-title">{step.title}</span>
          <span className="pipeline-value">{step.value}</span>
        </li>
      ))}
    </ol>
  );
}
