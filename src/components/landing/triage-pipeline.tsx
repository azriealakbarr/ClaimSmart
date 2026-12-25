import React from "react";
import { auditedGolden } from "@/components/landing/golden-audits";
import { SpotlightCard } from "@/components/ui/spotlight-card";

const SAMPLE_CLAIM_ID = "CLM-2026-0104";

/**
 * Four-stage triage preview in the comparison section. Every value comes from `auditClaimBundle()` on the
 * golden CLM-2026-0104 fixture, so the strip changes when the engine does.
 */
export function TriagePipeline() {
  const audited = auditedGolden(SAMPLE_CLAIM_ID);
  if (!audited) return null;
  const { bundle, report } = audited;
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
    <ol className="pipeline" aria-label={`Triage pipeline for ${bundle.claim.claimId}, Simulated FHIR Sandbox`}>
      {steps.map((step, i) => (
        <SpotlightCard
          as="li"
          key={step.index}
          className="pipeline-step"
          data-tone={"tone" in step ? step.tone : undefined}
          style={{ "--i": i }}
        >
          <span className="pipeline-index">{step.index}</span>
          <span className="pipeline-title">{step.title}</span>
          <span className="pipeline-value">{step.value}</span>
        </SpotlightCard>
      ))}
    </ol>
  );
}
