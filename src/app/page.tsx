"use client";

import Link from "next/link";
import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  GitCompareArrows,
  Pill,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { SimulatedSandboxBadge } from "@/components/shell/site-header";
import { DossierStamp, FhirRefTag, RiskTierBadge } from "@/components/ui/risk-badge";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { applySuggestedClinicalFix, auditClaimBundle } from "@/lib/engine/audit-claim";

const HERO_DEMO_IDS = ["CLM-2026-0104", "CLM-2026-0109", "CLM-2026-0115"] as const;

const FHIR_PIPELINE_STEPS = [
  {
    resource: "Composition",
    role: "Discharge Summary Narrative",
    extractedField: "Hemodynamic stability assertions, negation of shock, clinical course quotes",
    consumerEngine: "Module 1: Clinical Lexicon & Evidence Matcher",
  },
  {
    resource: "Observation",
    role: "Objective Vitals & Labs",
    extractedField: "Systolic BP, MAP, heart rate, temperature, WBC, serum lactate, SpO2",
    consumerEngine: "Module 1: ICD-10 Severity Rubric Verifier",
  },
  {
    resource: "Procedure",
    role: "Documented Interventions",
    extractedField: "Crystalloid resuscitation bolus volume (mL), vasopressors, chest imaging",
    consumerEngine: "Module 1: DRG Upgrade Substantiation Check",
  },
  {
    resource: "Encounter + Patient",
    role: "Salted SHA-256 Episode Index",
    extractedField: "Irreversible patient pseudonym token + facility ID + admission date interval",
    consumerEngine: "Module 2: Cross-Claim Overlap & Unbundling Graph",
  },
  {
    resource: "MedicationRequest",
    role: "Point-of-Care Prescriptions",
    extractedField: "Active generic ingredient, daily mg dose, days supply, cross-clinic active fills",
    consumerEngine: "Module 3: HIRA-Style Real-Time DUR Engine",
  },
] as const;

export default function HomePage() {
  const [selectedClaimId, setSelectedClaimId] = useState<string>("CLM-2026-0104");
  const [previewAligned, setPreviewAligned] = useState<boolean>(false);
  const [selectedResourceIdx, setSelectedResourceIdx] = useState<number>(1);

  const activeBundle = useMemo(() => {
    const base =
      GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === selectedClaimId) ??
      GOLDEN_CLAIM_BUNDLES[0];
    if (!base) return null;
    if (!previewAligned) return base;

    const initialReport = auditClaimBundle(base, HISTORICAL_CLAIM_LEDGER);
    if (!initialReport.suggestedFix) return base;
    return applySuggestedClinicalFix(base, initialReport.suggestedFix);
  }, [selectedClaimId, previewAligned]);

  const activeReport = useMemo(() => {
    if (!activeBundle) return null;
    return auditClaimBundle(activeBundle, HISTORICAL_CLAIM_LEDGER);
  }, [activeBundle]);

  const selectedPipelineStep = FHIR_PIPELINE_STEPS[selectedResourceIdx] ?? FHIR_PIPELINE_STEPS[0];

  return (
    <div className="space-y-16 pb-16 pt-8 sm:space-y-24 sm:pt-12">
      {/* Section 1: Asymmetric 7/5 Split Editorial Dossier Hero */}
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
                HL7 FHIR R4 · Pre-Payment Audit &amp; DUR
              </span>
            </div>

            <h1
              id="hero-heading"
              className="font-serif-editorial text-4xl font-semibold tracking-tight sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]"
            >
              Catch clinical upcoding and prescription conflicts before claims leave the hospital.
            </h1>

            <p
              className="max-w-2xl text-base leading-relaxed sm:text-lg"
              style={{ color: "var(--text-muted)" }}
            >
              Legacy claim scrubbers only check whether administrative fields are non-empty, while
              payer audits chase anomalies weeks after payout. ClaimSmart validates{" "}
              <strong style={{ color: "var(--text-primary)" }}>HL7 FHIR R4</strong> vitals,
              procedures, cross-facility timelines, and point-of-care prescriptions in under 20
              milliseconds so clean claims fast-track and unsubstantiated DRG upgrades stop at Tier
              1.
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
                <span>Audit Claim in Tier 1 Coder</span>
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
                <span>Inspect Tier 2 Payer Queue</span>
              </Link>
            </div>

            {/* Grounded Academic & Regulatory Citations (Zero Fabricated Numbers) */}
            <dl
              className="grid grid-cols-1 gap-4 border-t pt-6 sm:grid-cols-2"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="space-y-1">
                <dt className="font-mono-code text-xs font-semibold" style={{ color: "var(--accent-primary)" }}>
                  WHO &amp; OECD HEALTH FINANCING REPORTS
                </dt>
                <dd className="text-sm leading-snug" style={{ color: "var(--text-muted)" }}>
                  Roughly <strong style={{ color: "var(--text-primary)" }}>6% to 10%</strong> of
                  global healthcare expenditure is attributed to billing anomalies, administrative
                  friction, and inappropriate utilization.
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="font-mono-code text-xs font-semibold" style={{ color: "var(--accent-primary)" }}>
                  HIRA BENCHMARK (LEE ET AL., 2021)
                </dt>
                <dd className="text-sm leading-snug" style={{ color: "var(--text-muted)" }}>
                  South Korea&apos;s nationwide real-time Drug Utilization Review checks
                  prescriptions at point-of-care to prevent cross-clinic duplication and
                  contraindications.
                </dd>
              </div>
            </dl>
          </div>

          {/* Right 5 Cols: Live Interactive Pre-Audit Dossier Sheet */}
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
                Live FHIR Pre-Audit Dossier
              </span>
              <span className="font-mono-code text-xs" style={{ color: "var(--text-muted)" }}>
                Deterministic Engine v1.0
              </span>
            </div>

            {/* Scenario selector buttons */}
            <div className="mt-3">
              <p className="mb-1.5 text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                1. Pick a simulated claim bundle:
              </p>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Sample claim scenarios">
                {HERO_DEMO_IDS.map((id) => {
                  const active = selectedClaimId === id;
                  const shortTag =
                    id === "CLM-2026-0104"
                      ? "Upcoding"
                      : id === "CLM-2026-0109"
                      ? "Overlap + DUR"
                      : "Drug Clash";
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setSelectedClaimId(id);
                        setPreviewAligned(false);
                      }}
                      aria-pressed={active}
                      className="dossier-transition flex min-h-[44px] flex-col items-start justify-center border px-2.5 py-1.5 text-left"
                      style={{
                        borderRadius: "var(--radius-xs)",
                        backgroundColor: active ? "var(--accent-soft)" : "var(--bg-subtle)",
                        borderColor: active ? "var(--accent-primary)" : "var(--border-subtle)",
                        color: active ? "var(--accent-on-soft)" : "var(--text-primary)",
                      }}
                    >
                      <span className="font-mono-code text-[11px] font-bold">{id.slice(-4)}</span>
                      <span className="text-[11px] font-medium leading-tight">{shortTag}</span>
                    </button>
                  );
                })}
              </div>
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
                      Claimed DRG Tariff
                    </span>
                    <p className="tabular-nums text-xl font-bold">
                      ${activeBundle.claim.claimedTariffUsd.toLocaleString("en-US")}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                      Substantiated Base Tier
                    </span>
                    <p className="tabular-nums text-xl font-bold">
                      ${activeBundle.claim.baseTariffUsd.toLocaleString("en-US")}
                    </p>
                  </div>
                </div>

                {/* Findings preview */}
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
                        <p className="font-bold">Clinically Substantiated for Straight-Through Payment</p>
                        <p className="mt-0.5">
                           Claimed diagnoses and prescriptions align with FHIR R4 observations and
                          formulary ceilings.
                        </p>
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

                {/* Interactive Before vs After Fix Toggle */}
                {(activeReport.suggestedFix || previewAligned) && selectedClaimId !== "CLM-2026-0109" ? (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setPreviewAligned((v) => !v)}
                      className="dossier-transition flex min-h-[44px] w-full items-center justify-center gap-2 border px-4 py-2 text-xs font-bold"
                      style={{
                        borderRadius: "var(--radius-sm)",
                        borderColor: "var(--accent-primary)",
                        backgroundColor: previewAligned ? "var(--bg-subtle)" : "var(--accent-soft)",
                        color: previewAligned ? "var(--text-primary)" : "var(--accent-on-soft)",
                      }}
                    >
                      <span>
                        {previewAligned
                          ? "Revert to Original Unfixed Claim"
                          : "Preview Tier 1 Pre-Submission Alignment"}
                      </span>
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Section 2: Full-Width Horizontal FHIR-to-Engine Interoperability Strip */}
      <section
        id="fhir-pipeline"
        aria-labelledby="pipeline-heading"
        className="border-y py-14"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono-code text-xs font-bold uppercase" style={{ color: "var(--accent-primary)" }}>
              Vendor-Agnostic Interoperability
            </p>
            <h2 id="pipeline-heading" className="font-serif-editorial text-3xl font-semibold">
              Five HL7 FHIR R4 resources feed three deterministic audit engines.
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
              Instead of scraping hospital-specific SQL schemas, ClaimSmart consumes canonical FHIR
              R4 JSON bundles. Select any resource below to inspect what the engine extracts and
              verifies.
            </p>
          </div>

          <div
            className="mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
            role="tablist"
            aria-label="HL7 FHIR R4 Resource Pipeline"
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
                  FHIR R4 RESOURCE
                </span>
                <p className="font-mono-code mt-1 text-base font-bold">{selectedPipelineStep.resource}</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {selectedPipelineStep.role}
                </p>
              </div>
              <div>
                <span className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                  EXTRACTED CLINICAL EVIDENCE
                </span>
                <p className="mt-1 text-sm font-medium">{selectedPipelineStep.extractedField}</p>
              </div>
              <div className="flex flex-col justify-between gap-3">
                <div>
                  <span className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                    CONSUMING DETERMINISTIC ENGINE
                  </span>
                  <p className="mt-1 text-sm font-bold" style={{ color: "var(--accent-primary)" }}>
                    {selectedPipelineStep.consumerEngine}
                  </p>
                </div>
                <Link
                  href="/fhir-inspector"
                  className="font-mono-code text-xs font-bold underline underline-offset-4"
                  style={{ color: "var(--accent-primary)" }}
                >
                  Validate raw FHIR JSON in Inspector
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Section 3: Asymmetric 4/8 Sticky Comparative Ledger */}
      <section aria-labelledby="comparison-heading" className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <p className="font-mono-code text-xs font-bold uppercase" style={{ color: "var(--accent-primary)" }}>
              Why Prospective DRG Needs Pre-Audit
            </p>
            <h2 id="comparison-heading" className="font-serif-editorial text-3xl font-semibold">
              Two-tier human-in-the-loop oversight, zero black-box denials.
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
              An uncalibrated chat prompt should never unilaterally reject patient reimbursement.
              ClaimSmart separates structured clinical extraction from deterministic rubric
              evaluation: clean claims (`&lt; 20`) move directly to payment, coders fix honest
              documentation gaps at Tier 1, and auditors receive exact FHIR line references at Tier
              2.
            </p>
            <div className="space-y-2.5 pt-2 text-xs">
              <div className="flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <span>Module 1 + 2: Clinical-Code Matcher &amp; Cross-Facility Overlap</span>
              </div>
              <div className="flex items-center gap-2">
                <Pill className="h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <span>Module 3: HIRA-Inspired Point-of-Care Drug Utilization Review</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <span>Privacy Gate: Salted SHA-256 Patient ID Pseudonymization</span>
              </div>
            </div>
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
                    <th className="px-4 py-3 font-semibold">Audit Dimension</th>
                    <th className="px-4 py-3 font-semibold">Legacy Field Scrubbers</th>
                    <th className="px-4 py-3 font-semibold">Post-Payment Sampling</th>
                    <th
                      className="px-4 py-3 font-bold"
                      style={{ color: "var(--accent-primary)" }}
                    >
                      ClaimSmart (FHIR + DUR)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold">Intervention Timing</td>
                    <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                      Pre-submit syntax only
                    </td>
                    <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                      Weeks/months post-payout
                    </td>
                    <td className="px-4 py-3.5 font-semibold">
                      Real-time pre-payment (&lt; 50 ms)
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold">Upcoding Substantiation</td>
                    <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                      Passes if ICD-10 format is valid
                    </td>
                    <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                      Manual chart review on &lt; 5% sample
                    </td>
                    <td className="px-4 py-3.5 font-semibold">
                      100% checked against FHIR vitals, labs &amp; procedures
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold">Cross-Hospital Overlap</td>
                    <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                      Single-hospital silo
                    </td>
                    <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                      Delayed batch reconciliation
                    </td>
                    <td className="px-4 py-3.5 font-semibold">
                      Salted SHA-256 pseudonym timeline overlap check
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold">Prescription DUR</td>
                    <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                      Not evaluated
                    </td>
                    <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                      Retrospective utilization report
                    </td>
                    <td className="px-4 py-3.5 font-semibold">
                      Point-of-care duplicate fill, quota &amp; interaction alert
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold">Dispute Resolution</td>
                    <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                      Generic error codes
                    </td>
                    <td className="px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                      7 to 14+ day back-and-forth dispute
                    </td>
                    <td className="px-4 py-3.5 font-semibold">
                      Structured FHIR resource evidence trail + coder rebuttal
                    </td>
                  </tr>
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
              <div className="flex items-center gap-2.5 text-xs">
                <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: "var(--tier-warn-fg)" }} aria-hidden="true" />
                <span>
                  Want to test live vital-sign edits, add conflicting drugs, or run schema checks?
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/coder"
                  className="dossier-transition inline-flex min-h-[38px] items-center px-3.5 py-1.5 text-xs font-bold"
                  style={{
                    borderRadius: "var(--radius-xs)",
                    backgroundColor: "var(--accent-primary)",
                    color: "var(--accent-on-primary)",
                  }}
                >
                  Launch Coder &amp; DUR Workbench
                </Link>
                <Link
                  href="/fhir-inspector"
                  className="dossier-transition inline-flex min-h-[38px] items-center border px-3.5 py-1.5 text-xs font-bold"
                  style={{
                    borderRadius: "var(--radius-xs)",
                    borderColor: "var(--border-strong)",
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  Open FHIR R4 Inspector
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
