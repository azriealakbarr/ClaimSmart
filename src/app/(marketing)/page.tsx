"use client";

import Link from "next/link";
import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  FileCheck2,
  GitCompareArrows,
  Pill,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { SimulatedSandboxBadge } from "@/components/shell/sandbox-badge";
import { DossierStamp, FhirRefTag, RiskTierBadge } from "@/components/ui/risk-badge";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import {
  applySuggestedClinicalFix,
  auditClaimBundle,
  fixActionLabel,
} from "@/lib/engine/audit-claim";
import { workspaceTitle } from "@/lib/nav";

const HERO_SCENARIOS = [
  { claimId: "CLM-2026-0104", tag: "Upcoding" },
  { claimId: "CLM-2026-0109", tag: "Overlap + DUR" },
  { claimId: "CLM-2026-0115", tag: "DDI + readmit" },
] as const;

const FHIR_PIPELINE_STEPS = [
  {
    resource: "Composition",
    role: "Discharge summary",
    extractedField: "Stability statements, negated shock, quoted clinical course",
    consumerEngine: "Module 1 · Clinical lexicon",
  },
  {
    resource: "Observation",
    role: "Vitals and labs",
    extractedField: "Systolic BP, MAP, heart rate, temperature, WBC, serum lactate, SpO2",
    consumerEngine: "Module 1 · ICD-10 severity rubric",
  },
  {
    resource: "Procedure",
    role: "Interventions",
    extractedField: "Crystalloid bolus volume (mL), vasopressors, chest imaging",
    consumerEngine: "Module 1 · DRG upgrade check",
  },
  {
    resource: "Encounter + Patient",
    role: "Episode index",
    extractedField: "Salted SHA-256 patient token, facility, admit and discharge dates",
    consumerEngine: "Module 2 · Cross-claim overlap",
  },
  {
    resource: "MedicationRequest",
    role: "Prescriptions",
    extractedField: "Ingredient, daily dose, days supply, active fills at other facilities",
    consumerEngine: "Module 3 · HIRA-style DUR",
  },
] as const;

const COMPARISON_ROWS = [
  {
    check: "Timing",
    scrubber: "Before submission, format only",
    postPayment: "After payment",
    claimSmart: "Before submission, under 20 ms",
  },
  {
    check: "Upcoding",
    scrubber: "Any valid ICD-10 code passes",
    postPayment: "Manual chart review on a sample",
    claimSmart: "Upgrade checked against vitals, labs, and procedures",
  },
  {
    check: "Cross-facility overlap",
    scrubber: "One hospital's data only",
    postPayment: "Batch reconciliation",
    claimSmart: "Shared pseudonym token, date-range overlap",
  },
  {
    check: "Prescriptions",
    scrubber: "Not checked",
    postPayment: "Utilization reports",
    claimSmart: "Duplicate fill, quota, and interaction alerts at prescribing",
  },
  {
    check: "Disputes",
    scrubber: "Edit codes",
    postPayment: "Record requests after payment",
    claimSmart: "FHIR evidence trail and addendum request",
  },
] as const;

export default function HomePage() {
  const [selectedClaimId, setSelectedClaimId] = useState<string>("CLM-2026-0104");
  const [previewAligned, setPreviewAligned] = useState<boolean>(false);
  const [selectedResourceIdx, setSelectedResourceIdx] = useState<number>(1);

  const baseBundle = useMemo(
    () =>
      GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === selectedClaimId) ??
      GOLDEN_CLAIM_BUNDLES[0] ??
      null,
    [selectedClaimId]
  );

  const baseReport = useMemo(
    () => (baseBundle ? auditClaimBundle(baseBundle, HISTORICAL_CLAIM_LEDGER) : null),
    [baseBundle]
  );

  const activeBundle = useMemo(() => {
    if (!baseBundle || !baseReport?.suggestedFix || !previewAligned) return baseBundle;
    return applySuggestedClinicalFix(baseBundle, baseReport.suggestedFix);
  }, [baseBundle, baseReport, previewAligned]);

  const activeReport = useMemo(() => {
    if (!activeBundle) return null;
    return auditClaimBundle(activeBundle, HISTORICAL_CLAIM_LEDGER);
  }, [activeBundle]);

  const selectedPipelineStep = FHIR_PIPELINE_STEPS[selectedResourceIdx] ?? FHIR_PIPELINE_STEPS[0];
  const previewFix =
    baseReport?.suggestedFix && baseBundle && selectedClaimId !== "CLM-2026-0109"
      ? fixActionLabel(baseReport.suggestedFix, baseBundle.claim.drgCode)
      : null;

  return (
    <div className="space-y-16 pb-16 pt-8 sm:space-y-24 sm:pt-12">
      {/* Section 1: Asymmetric 7/5 split editorial hero + live dossier */}
      <section aria-labelledby="hero-heading" className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <SimulatedSandboxBadge />
              <span
                className="font-mono-code px-2.5 py-1 text-xs font-medium"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text-muted)",
                  borderRadius: "var(--radius-xs)",
                }}
              >
                HL7 FHIR R4 · Pre-payment audit · DUR
              </span>
            </div>

            <h1
              id="hero-heading"
              className="font-serif-editorial text-4xl font-semibold tracking-tight sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]"
            >
              Catch upcoding and prescription conflicts before the claim leaves the hospital.
            </h1>

            <p
              className="max-w-2xl text-base leading-relaxed sm:text-lg"
              style={{ color: "var(--text-muted)" }}
            >
              Claim scrubbers validate code formats. Post-payment audits find unsupported DRGs
              after the money has moved. ClaimSmart checks billed diagnoses, DRG tiers, and
              prescriptions against the{" "}
              <strong style={{ color: "var(--text-primary)" }}>HL7 FHIR R4</strong> evidence in
              the same bundle, before submission.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={`/coder?claim=${selectedClaimId}`}
                className="dossier-transition inline-flex min-h-[46px] items-center gap-2 px-5 py-2.5 text-sm font-semibold hover:-translate-y-0.5 active:translate-y-0"
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-on-primary)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                <span>Open {workspaceTitle("/coder")}</span>
              </Link>

              <Link
                href="/auditor"
                className="dossier-transition inline-flex min-h-[46px] items-center gap-2 border px-5 py-2.5 text-sm font-semibold hover:-translate-y-0.5 active:translate-y-0"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  borderColor: "var(--border-strong)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>Open {workspaceTitle("/auditor")}</span>
              </Link>
            </div>

            {/* Cited benchmarks only (no fabricated figures) */}
            <dl
              className="grid grid-cols-1 gap-4 border-t pt-6 sm:grid-cols-2"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="space-y-1">
                <dt className="font-mono-code text-xs font-semibold" style={{ color: "var(--accent-primary)" }}>
                  OECD, TACKLING WASTEFUL SPENDING ON HEALTH (2017)
                </dt>
                <dd className="text-sm leading-snug" style={{ color: "var(--text-muted)" }}>
                  Losses to fraud and error average about{" "}
                  <strong style={{ color: "var(--text-primary)" }}>6%</strong> of health
                  spending.
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="font-mono-code text-xs font-semibold" style={{ color: "var(--accent-primary)" }}>
                  HIRA DUR, SOUTH KOREA (LEE ET AL., 2021)
                </dt>
                <dd className="text-sm leading-snug" style={{ color: "var(--text-muted)" }}>
                  Each prescription is checked against the patient&apos;s fills at every clinic
                  at the point of prescribing.
                </dd>
              </div>
            </dl>
          </div>

          {/* Right 5 cols: pre-audit dossier sheet */}
          <div
            className="border p-5 sm:p-6 lg:col-span-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
              borderRadius: "var(--radius-md)",
              boxShadow: "var(--shadow-overlay)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
              <span className="font-mono-code text-xs font-bold uppercase tracking-wide">
                Pre-audit dossier
              </span>
              <span className="font-mono-code text-xs" style={{ color: "var(--text-muted)" }}>
                {activeReport?.engineVersion}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-1.5" role="group" aria-label="Sample claim">
              {HERO_SCENARIOS.map(({ claimId, tag }) => {
                const active = selectedClaimId === claimId;
                return (
                  <button
                    key={claimId}
                    type="button"
                    onClick={() => {
                      setSelectedClaimId(claimId);
                      setPreviewAligned(false);
                    }}
                    aria-pressed={active}
                    aria-label={`${claimId}, ${tag}`}
                    className="dossier-transition flex min-h-[44px] flex-col items-start justify-center border px-2.5 py-1.5 text-left"
                    style={{
                      borderRadius: "var(--radius-xs)",
                      backgroundColor: active ? "var(--accent-soft)" : "var(--bg-subtle)",
                      borderColor: active ? "var(--accent-primary)" : "var(--border-subtle)",
                      color: active ? "var(--accent-on-soft)" : "var(--text-primary)",
                    }}
                  >
                    <span className="font-mono-code text-[11px] font-bold">{claimId.slice(-4)}</span>
                    <span className="text-[11px] font-medium leading-tight">{tag}</span>
                  </button>
                );
              })}
            </div>

            {activeBundle && activeReport ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                      {activeBundle.claim.claimId} · {activeBundle.encounter.facilityName}
                    </p>
                    <h2 className="text-base font-bold">{activeBundle.claim.drgTitle}</h2>
                  </div>
                  <RiskTierBadge tier={activeReport.tier} score={activeReport.totalScore} />
                </div>

                <DossierStamp
                  satisfiedCount={activeReport.evidenceChecklist.filter((e) => e.satisfied).length}
                  totalCriteriaCount={activeReport.evidenceChecklist.length}
                  tariffVarianceUsd={activeReport.tariffVarianceUsd}
                  rulesEvaluatedCount={activeReport.rulesEvaluatedCount}
                />

                <div
                  className="grid grid-cols-2 gap-3 border p-3"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-subtle)",
                  }}
                >
                  <div>
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                      Billed <span className="font-mono-code">{activeBundle.claim.drgCode}</span>
                    </span>
                    <p className="tabular-nums text-xl font-bold">
                      ${activeBundle.claim.claimedTariffUsd.toLocaleString("en-US")}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                      Base <span className="font-mono-code">{activeBundle.claim.baseDrgCode}</span>
                    </span>
                    <p className="tabular-nums text-xl font-bold">
                      ${activeBundle.claim.baseTariffUsd.toLocaleString("en-US")}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {activeReport.findings.length === 0 ? (
                    <div
                      className="flex items-start gap-2.5 border p-3 text-xs"
                      style={{
                        borderRadius: "var(--radius-sm)",
                        backgroundColor: "var(--tier-fast-bg)",
                        color: "var(--tier-fast-fg)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-bold">No findings</p>
                        <p className="mt-0.5">Route: {activeReport.tier.gatekeeperAction}.</p>
                      </div>
                    </div>
                  ) : (
                    activeReport.findings.map((finding) => (
                      <div
                        key={finding.id}
                        className="border p-3 text-xs"
                        style={{
                          borderRadius: "var(--radius-sm)",
                          borderColor: "var(--border-subtle)",
                          backgroundColor: "var(--bg-canvas)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">{finding.title}</span>
                          <span
                            className="font-mono-code tabular-nums shrink-0 font-bold"
                            style={{ color: "var(--tier-crit-fg)" }}
                          >
                            +{finding.scoreContribution} pts
                          </span>
                        </div>
                        <p className="mt-1 leading-relaxed" style={{ color: "var(--text-muted)" }}>
                          {finding.explanation}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {finding.fhirReferences.slice(0, 3).map((ref) => (
                            <FhirRefTag key={ref} reference={ref} />
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {previewFix ? (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setPreviewAligned((v) => !v)}
                      aria-pressed={previewAligned}
                      className="dossier-transition flex min-h-[44px] w-full items-center justify-center gap-2 border px-4 py-2 text-xs font-bold"
                      style={{
                        borderRadius: "var(--radius-sm)",
                        borderColor: "var(--accent-primary)",
                        backgroundColor: previewAligned ? "var(--bg-subtle)" : "var(--accent-soft)",
                        color: previewAligned ? "var(--text-primary)" : "var(--accent-on-soft)",
                      }}
                    >
                      <span>{previewAligned ? "Show as billed" : `Preview: ${previewFix}`}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Section 2: Horizontal FHIR-to-engine strip */}
      <section
        id="fhir-pipeline"
        aria-labelledby="pipeline-heading"
        className="scroll-mt-20 border-y py-14"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono-code text-xs font-bold uppercase" style={{ color: "var(--accent-primary)" }}>
              HL7 FHIR R4 input
            </p>
            <h2 id="pipeline-heading" className="font-serif-editorial text-3xl font-semibold">
              Five FHIR R4 resources feed three deterministic rule engines.
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
              Standard FHIR R4 bundles in, no hospital-specific database access.
            </p>
          </div>

          <div
            className="mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
            role="tablist"
            aria-label="FHIR R4 resources"
          >
            {FHIR_PIPELINE_STEPS.map((step, idx) => {
              const selected = idx === selectedResourceIdx;
              return (
                <button
                  key={step.resource}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="fhir-step-detail"
                  onClick={() => setSelectedResourceIdx(idx)}
                  className="dossier-transition flex min-h-[76px] flex-col items-start justify-between border p-3.5 text-left"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    backgroundColor: selected ? "var(--accent-soft)" : "var(--bg-canvas)",
                    borderColor: selected ? "var(--accent-primary)" : "var(--border-subtle)",
                    color: selected ? "var(--accent-on-soft)" : "var(--text-primary)",
                  }}
                >
                  <span className="font-mono-code text-xs font-bold">{step.resource}</span>
                  <span className="mt-1 text-xs font-medium">{step.role}</span>
                </button>
              );
            })}
          </div>

          {selectedPipelineStep ? (
            <div
              id="fhir-step-detail"
              role="tabpanel"
              className="mt-4 grid grid-cols-1 gap-4 border p-5 md:grid-cols-3"
              style={{
                borderRadius: "var(--radius-md)",
                borderColor: "var(--border-strong)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <div>
                <span className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                  RESOURCE
                </span>
                <p className="font-mono-code mt-1 text-base font-bold">{selectedPipelineStep.resource}</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {selectedPipelineStep.role}
                </p>
              </div>
              <div>
                <span className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                  FIELDS READ
                </span>
                <p className="mt-1 text-sm font-medium">{selectedPipelineStep.extractedField}</p>
              </div>
              <div className="flex flex-col justify-between gap-3">
                <div>
                  <span className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                    CHECKED BY
                  </span>
                  <p className="mt-1 text-sm font-bold" style={{ color: "var(--accent-primary)" }}>
                    {selectedPipelineStep.consumerEngine}
                  </p>
                </div>
                <Link
                  href="/fhir-inspector"
                  className="font-mono-code inline-flex min-h-[44px] items-center text-xs font-bold underline underline-offset-4 lg:min-h-0"
                  style={{ color: "var(--accent-primary)" }}
                >
                  Open in {workspaceTitle("/fhir-inspector")}
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Section 3: Asymmetric 4/8 routing ledger */}
      <section
        id="routing"
        aria-labelledby="routing-heading"
        className="mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-6"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <p className="font-mono-code text-xs font-bold uppercase" style={{ color: "var(--accent-primary)" }}>
              Routing
            </p>
            <h2 id="routing-heading" className="font-serif-editorial text-3xl font-semibold">
              Two human checkpoints. No automatic denials.
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
              The risk index routes each claim; a person makes the call. Clean claims go straight
              to payment, documentation gaps return to the casemix desk, and unsupported upgrades
              pend for payer review with the FHIR evidence attached.
            </p>
            <ul className="space-y-2.5 pt-2 text-xs">
              <li className="flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <span>Modules 1 and 2: clinical-code matcher, cross-facility overlap</span>
              </li>
              <li className="flex items-center gap-2">
                <Pill className="h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <span>Module 3: HIRA-style point-of-care DUR</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <span>Privacy gate: salted SHA-256 patient pseudonyms</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-8">
            <div
              className="overflow-x-auto border"
              style={{
                borderRadius: "var(--radius-md)",
                borderColor: "var(--border-strong)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr
                    className="border-b text-xs uppercase"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <th scope="col" className="px-4 py-3 font-semibold">Check</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Claim scrubber</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Post-payment audit</th>
                    <th scope="col" className="px-4 py-3 font-bold" style={{ color: "var(--accent-primary)" }}>
                      ClaimSmart
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.check}>
                      <th scope="row" className="px-4 py-3.5 font-semibold">{row.check}</th>
                      <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                        {row.scrubber}
                      </td>
                      <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                        {row.postPayment}
                      </td>
                      <td className="px-4 py-3.5 font-semibold">{row.claimSmart}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div
              className="mt-4 flex flex-col items-start justify-between gap-3 border p-4 sm:flex-row sm:items-center"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <p className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                {GOLDEN_CLAIM_BUNDLES.length} SYNTHETIC CLAIMS · 3 RULE ENGINES · FHIR R4 SCHEMA
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/coder"
                  className="dossier-transition inline-flex min-h-[44px] items-center px-3.5 py-1.5 text-xs font-bold"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    backgroundColor: "var(--accent-primary)",
                    color: "var(--accent-on-primary)",
                  }}
                >
                  Open {workspaceTitle("/coder")}
                </Link>
                <Link
                  href="/fhir-inspector"
                  className="dossier-transition inline-flex min-h-[44px] items-center border px-3.5 py-1.5 text-xs font-bold"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--border-strong)",
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  Open {workspaceTitle("/fhir-inspector")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
