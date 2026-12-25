"use client";

import Link from "next/link";
import React, { useState } from "react";
import { ArrowRight, FileCheck2, GitCompareArrows, ShieldCheck, Stethoscope } from "lucide-react";
import { Cite } from "@/components/landing/citations";
import { auditedGolden, type AuditedClaim } from "@/components/landing/golden-audits";
import { useScrollScene } from "@/components/landing/use-scroll-scene";
import { SimulatedSandboxBadge } from "@/components/shell/sandbox-badge";
import { RiskTierBadge } from "@/components/ui/risk-badge";
import { SignalBeam } from "@/components/ui/signal-beam";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import type { ExplainableAuditReport } from "@/lib/engine/audit-claim";
import { RISK_TIERS, type RiskTierCode } from "@/lib/engine/risk-tiers";
import { workspaceTitle, type WorkspaceHref } from "@/lib/nav";

const UPCODED = auditedGolden("CLM-2026-0104");
const OVERLAP = auditedGolden("CLM-2026-0109");
const INTERACTION = auditedGolden("CLM-2026-0115");
const CLEAN = auditedGolden("CLM-2026-0121");
const TIER_SAMPLES = [UPCODED, OVERLAP, INTERACTION, CLEAN].filter(
  (claim): claim is AuditedClaim => claim !== null
);

const TIER_WORKSPACE: Record<RiskTierCode, { href: WorkspaceHref; action: string }> = {
  FAST_TRACK: { href: "/fhir-inspector", action: "Validate a bundle" },
  TIER_1_CODER_WARNING: { href: "/coder", action: "Fix a claim before submit" },
  TIER_2_AUDITOR_FLAG: { href: "/auditor", action: "Adjudicate a pended claim" },
};

const STAGES = [
  {
    short: "Privacy",
    rail: "Privacy Gate (SHA-256)",
    title: "Privacy gate",
    icon: ShieldCheck,
    body: "The national ID is salted and hashed before any other rule runs. Engines that compare claims across facilities only ever receive the token.",
    facts: ["Reads Patient.identifier", "Emits a salted SHA-256 token", "Raw ID is never indexed"],
  },
  {
    short: "Evidence",
    rail: "Clinical-Code Evidence Matcher",
    title: "Clinical-code evidence matcher",
    icon: Stethoscope,
    body: "Each billed ICD-10 code carries a rubric of required vitals, labs and interventions. R57.1 needs hypotension or hypoperfusion plus a fluid bolus or vasopressor. The bundle records none of them, and the discharge summary negates shock.",
    facts: ["Condition vs Observation", "Procedure volume in mL", "Composition negation"],
  },
  {
    short: "Overlap + DUR",
    rail: "Cross-Facility & HIRA DUR",
    title: "Cross-facility and HIRA DUR gate",
    icon: GitCompareArrows,
    body: "Encounters that share a token sit on one timeline, so two inpatient stays at different hospitals on the same dates surface together. Prescriptions are screened at the point of care, modelled on the Korean HIRA DUR program.",
    facts: ["Inpatient date overlap", "Duplicate active ingredient", "Refill quota and interactions"],
    cite: 3,
  },
  {
    short: "Tier",
    rail: "Deterministic Risk Tier",
    title: "Deterministic risk tier and action",
    icon: FileCheck2,
    body: "Sub-scores from the three engines add up to a 0 to 100 risk index, capped at 100. The tier picks the route: straight to payment, back to the coder, or pended for the payer. A language model may read narrative text, but it never sets the score.",
    facts: ["Three sub-scores", "Capped sum", "One tier helper"],
  },
] as const;

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function findingScore(report: ExplainableAuditReport | undefined, prefix: string): number {
  return report?.findings.find((f) => f.id.startsWith(prefix))?.scoreContribution ?? 0;
}

function StageRow({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    <li className="stage-row" style={{ "--stagger": index }}>
      {children}
    </li>
  );
}

function PrivacyPanel() {
  if (!UPCODED) return null;
  const { bundle, report } = UPCODED;
  return (
    <ol className="stage-flow">
      <StageRow index={0}>
        <span className="stage-label">Patient.identifier</span>
        <span className="stage-value font-mono-code" data-tone="muted">
          {bundle.patient.nationalIdRaw}
        </span>
        <span className="stage-note">Stays inside the gate</span>
      </StageRow>
      <StageRow index={1}>
        <span className="stage-label">Network salt</span>
        <span className="stage-value font-mono-code">SHA-256(salt : ID)</span>
        <span className="stage-note">Same salt on every facility, held server side</span>
      </StageRow>
      <StageRow index={2}>
        <span className="stage-label">Pseudonym token</span>
        <span className="stage-value font-mono-code" data-tone="accent">
          {report.patientPseudonymToken}
        </span>
        <span className="stage-note">The only key Modules 2 and 3 can query</span>
      </StageRow>
    </ol>
  );
}

function EvidencePanel() {
  if (!UPCODED) return null;
  const { bundle, report } = UPCODED;
  const finding = report.findings.find((f) => f.module === "CLINICAL_CODE_MATCHER");
  const condition = bundle.conditions.find((c) => finding?.id.endsWith(c.icd10Code));
  const quote = report.clinicalSignals.evidenceQuotes.find((q) => /shock/i.test(q));
  const valueFor = (ref: string) => {
    const obs = bundle.observations.find((o) => `Observation/${o.id}` === ref);
    return obs ? `${obs.valueNumber} ${obs.unit}` : "Not in bundle";
  };

  return (
    <div className="space-y-3">
      {condition ? (
        <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-semibold">
          <span className="font-mono-code" style={{ color: "var(--text-muted)" }}>
            Condition/{condition.id}
          </span>
          <span>
            {condition.icd10Code} {condition.display}
          </span>
        </p>
      ) : null}
      <ul className="stage-checks">
        {report.evidenceChecklist.map((item, index) => (
          <StageRow key={item.id} index={index}>
            <span className="stage-check-label">{item.requirementLabel}</span>
            <span className="font-mono-code stage-check-value">{valueFor(item.fhirResourceRef)}</span>
            <span className="ws-chip" data-tone={item.satisfied ? "fast" : "crit"}>
              {item.satisfied ? "MET" : "NOT MET"}
            </span>
          </StageRow>
        ))}
        {quote ? (
          <StageRow index={report.evidenceChecklist.length}>
            <span className="stage-check-label">Composition narrative</span>
            <span className="font-mono-code stage-check-value">&quot;{quote}&quot;</span>
            <span className="ws-chip" data-tone="crit">
              CONFLICT
            </span>
          </StageRow>
        ) : null}
      </ul>
      {finding ? (
        <p className="stage-result" data-tone="crit">
          <span className="tabular-nums">+{finding.scoreContribution} pts</span>
          <span>Unsupported MCC flag on {condition?.icd10Code ?? "the claim"}</span>
        </p>
      ) : null}
    </div>
  );
}

function CrossFacilityPanel() {
  const timeline = OVERLAP?.report.crossClaimTimeline ?? [];
  const first = Math.min(...timeline.map((t) => dayNumber(t.startDate)));
  const last = Math.max(...timeline.map((t) => dayNumber(t.endDate)));
  const span = last - first + 1;
  const quotaAlerts = [OVERLAP, INTERACTION].reduce(
    (sum, claim) => sum + (claim?.report.durAlerts.filter((a) => a.category === "QUOTA_EXCEEDED").length ?? 0),
    0
  );
  const duplicate = OVERLAP?.report.durAlerts.find((a) => a.category === "DUPLICATE_THERAPY");
  const interaction = INTERACTION?.report.durAlerts.find((a) => a.category === "DRUG_INTERACTION");

  const durChecks = [
    {
      label: "Duplicate active ingredient",
      detail: duplicate ? `${duplicate.genericIngredient} · ${OVERLAP?.report.claimId}` : "No duplicate",
      points: findingScore(OVERLAP?.report, "DUR-DUP-"),
    },
    {
      label: "30-day chronic refill quota",
      detail: quotaAlerts === 0 ? "Within quota on both claims" : `${quotaAlerts} alert(s)`,
      points: 0,
    },
    {
      label: "High-risk interaction",
      detail: interaction
        ? `${interaction.medicationDisplay.split(" ")[0]?.toLowerCase()} + ${interaction.genericIngredient} · ${INTERACTION?.report.claimId}`
        : "No interaction",
      points: findingScore(INTERACTION?.report, "DDI-"),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <p className="stage-label">
          Same token, two facilities · {OVERLAP?.report.claimId}
        </p>
        <ul className="stage-timeline mt-2" aria-label="Inpatient encounters on one pseudonym">
          {timeline.map((entry, index) => {
            const left = ((dayNumber(entry.startDate) - first) / span) * 100;
            const width = ((dayNumber(entry.endDate) - dayNumber(entry.startDate) + 1) / span) * 100;
            return (
              <StageRow key={entry.claimId} index={index}>
                <span className="stage-check-label">
                  {entry.facilityName}
                  <span className="font-mono-code ml-1.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {shortDate(entry.startDate)} to {shortDate(entry.endDate)}
                  </span>
                </span>
                <span className="stage-track" aria-hidden="true">
                  <span
                    className="stage-bar"
                    data-conflict={entry.conflictKind !== "NONE"}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                </span>
              </StageRow>
            );
          })}
        </ul>
        <p className="stage-result mt-2" data-tone="crit">
          <span className="tabular-nums">+{findingScore(OVERLAP?.report, "OVERLAP-")} pts</span>
          <span>Impossible inpatient overlap</span>
        </p>
      </div>
      <ul className="stage-checks" aria-label="Point-of-care DUR checks">
        {durChecks.map((check, index) => (
          <StageRow key={check.label} index={index + 2}>
            <span className="stage-check-label">{check.label}</span>
            <span className="font-mono-code stage-check-value">{check.detail}</span>
            <span className="ws-chip tabular-nums" data-tone={check.points > 0 ? "crit" : "fast"}>
              {check.points > 0 ? `+${check.points}` : "CLEAR"}
            </span>
          </StageRow>
        ))}
      </ul>
    </div>
  );
}

function TierPanel() {
  return (
    <div className="space-y-4">
      <ul className="stage-checks" aria-label="Sub-score aggregation per claim">
        {TIER_SAMPLES.map(({ report }, index) => (
          <StageRow key={report.claimId} index={index}>
            <span className="font-mono-code stage-check-label text-[12px]">{report.claimId}</span>
            <span className="font-mono-code stage-check-value tabular-nums">
              {report.subScores.clinicalCode} + {report.subScores.crossClaim} + {report.subScores.dur} ={" "}
              <strong style={{ color: "var(--text-primary)" }}>{report.totalScore}</strong>
            </span>
            <RiskTierBadge tier={report.tier} />
          </StageRow>
        ))}
      </ul>
      <ol className="stage-tiers">
        {RISK_TIERS.map((tier, index) => {
          const target = TIER_WORKSPACE[tier.code];
          return (
            <StageRow key={tier.code} index={index + TIER_SAMPLES.length}>
              <span className="stage-tier-head">
                <span className="font-mono-code text-[12px] font-semibold">
                  {tier.shortLabel} · {tier.rangeLabel}
                </span>
                <span className="text-[12px]" style={{ color: "var(--text-muted)" }}>
                  {tier.gatekeeperAction}
                </span>
              </span>
              <Link href={target.href} className="stage-link">
                <span>
                  {target.action} <span className="sr-only">in {workspaceTitle(target.href)}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </StageRow>
          );
        })}
      </ol>
    </div>
  );
}

const PANELS = [PrivacyPanel, EvidencePanel, CrossFacilityPanel, TierPanel] as const;

/** Horizontal position (percent) of a stage node on the signal rail. */
const nodeX = (index: number) => ((index + 0.5) / STAGES.length) * 100;

function SpecimenStage({ step, scrollLinked }: { step: number; scrollLinked: boolean }) {
  const reach = scrollLinked ? "var(--scene-p, 0)" : (step + 0.5) / STAGES.length;
  return (
    <div className="specimen" data-scroll-linked={scrollLinked}>
      <div className="specimen-head">
        <span className="eyebrow" style={{ color: "var(--text-primary)" }}>
          Audit specimen · Stage {String(step + 1).padStart(2, "0")} of {String(STAGES.length).padStart(2, "0")}
        </span>
        <SimulatedSandboxBadge />
      </div>

      <div className="signal" style={{ "--signal-reach": reach }} aria-hidden="true">
        <svg className="signal-rail" viewBox="0 0 100 4" preserveAspectRatio="none" focusable="false">
          <path className="signal-base" d="M0 2 H100" pathLength={1} />
          <path className="signal-trace" d="M0 2 H100" pathLength={1} />
          {STAGES.map((stage, index) => (
            <SignalBeam
              key={stage.title}
              d={`M${index === 0 ? 0 : nodeX(index - 1)} 2 H${nodeX(index)}`}
              active={index <= step}
              showTrack={false}
              durationMs={1600}
              delayMs={index * 220}
            />
          ))}
        </svg>
        <span className="signal-origin" />
        {STAGES.map((stage, index) => (
          <span
            key={stage.title}
            className="signal-node"
            data-state={index === step ? "active" : index < step ? "done" : "idle"}
            style={{ left: `${nodeX(index)}%` }}
          >
            {String(index + 1).padStart(2, "0")}
          </span>
        ))}
      </div>
      <ol className="signal-labels" aria-label="Engine path from the raw FHIR R4 bundle">
        {STAGES.map((stage, index) => (
          <li
            key={stage.title}
            data-state={index === step ? "active" : index < step ? "done" : "idle"}
            style={{ left: `${nodeX(index)}%` }}
          >
            <span className="signal-label-long">{stage.rail}</span>
            <span className="signal-label-short">{stage.short}</span>
          </li>
        ))}
      </ol>

      <div className="specimen-panels">
        {STAGES.map((stage, index) => {
          const Panel = PANELS[index];
          const active = index === step;
          const Icon = stage.icon;
          return (
            <section
              key={stage.title}
              className="stage-panel"
              data-active={active}
              aria-hidden={!active}
              inert={!active}
              aria-label={`Stage ${index + 1}: ${stage.title}`}
            >
              <p className="flex items-center gap-2 text-[13px] font-bold">
                <Icon className="h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <span className="font-mono-code tabular-nums" style={{ color: "var(--accent-primary)" }}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>{stage.title}</span>
              </p>
              <div className="mt-4">{Panel ? <Panel /> : null}</div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function ChapterBody({ index }: { index: number }) {
  const stage = STAGES[index];
  if (!stage) return null;
  return (
    <>
      <p className="mt-3 text-[15px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
        {stage.body}
        {"cite" in stage ? <Cite n={stage.cite} /> : null}
      </p>
      <ul className="chapter-facts mt-4">
        {stage.facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
    </>
  );
}

export function AuditWalkthrough() {
  const { ref, activeStep, scrollToStep } = useScrollScene<HTMLDivElement>(STAGES.length);
  const [mobileStep, setMobileStep] = useState(0);

  return (
    <>
      {/* Desktop: sticky specimen on the left, scroll-driven chapters on the right */}
      <div ref={ref} className="walkthrough-scene mt-14 hidden lg:grid lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-7">
          <div className="walkthrough-sticky">
            <SpecimenStage step={activeStep} scrollLinked />
          </div>
        </div>
        <ol className="chapters lg:col-span-5" aria-label="Audit stages">
          <li className="chapters-rail" aria-hidden="true">
            <span className="chapters-rail-fill" />
          </li>
          {STAGES.map((stage, index) => {
            const active = index === activeStep;
            return (
              <li key={stage.title} className="chapter" data-active={active} style={{ "--i": index }}>
                <button
                  type="button"
                  className="chapter-button"
                  aria-current={active ? "step" : undefined}
                  onClick={() => scrollToStep(index)}
                >
                  <span className="font-mono-code tabular-nums text-[12px] font-semibold">
                    {String(index + 1).padStart(2, "0")} / {String(STAGES.length).padStart(2, "0")}
                  </span>
                  <span className="display-editorial chapter-title">{stage.title}</span>
                </button>
                <ChapterBody index={index} />
              </li>
            );
          })}
        </ol>
      </div>

      {/* Below lg: step selector drives the same specimen */}
      <div className="mt-10 lg:hidden">
        <SlidingTabs
          ariaLabel="Audit stages"
          className="walkthrough-tabs"
          value={String(mobileStep)}
          onChange={(id) => setMobileStep(Number(id))}
          options={STAGES.map((stage, index) => ({
            id: String(index),
            label: (
              <>
                <span className="font-mono-code tabular-nums text-[11px] font-semibold">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-[12px] font-semibold leading-tight">{stage.short}</span>
              </>
            ),
          }))}
        />
        <div key={mobileStep} className="ledger-rise mt-6">
          <h3 className="display-editorial text-[1.5rem] leading-tight">{STAGES[mobileStep]?.title}</h3>
          <ChapterBody index={mobileStep} />
        </div>
        <div className="mt-6">
          <SpecimenStage step={mobileStep} scrollLinked={false} />
        </div>
      </div>
    </>
  );
}
