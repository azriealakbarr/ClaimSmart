"use client";

import React from "react";
import { RotateCcw, Stethoscope } from "lucide-react";
import { Cite } from "@/components/landing/citations";
import { useFolioState } from "@/components/landing/folio-state";
import { FOLIO_CLAIM, auditedGolden, usd } from "@/components/landing/golden-audits";
import { FolioDock } from "@/components/landing/living-claim-folio";
import { useMediaQuery, useScrollScene } from "@/components/landing/use-scroll-scene";
import { SimulatedSandboxBadge } from "@/components/shell/sandbox-badge";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { RiskTierBadge } from "@/components/ui/risk-badge";
import type { ExplainableAuditReport } from "@/lib/engine/audit-claim";
import { RISK_TIERS } from "@/lib/engine/risk-tiers";
import { TRAVEL_QUERY } from "@/lib/landing/scroll";

const OVERLAP = auditedGolden("CLM-2026-0109");
const INTERACTION = auditedGolden("CLM-2026-0115");

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const pad = (n: number) => String(n).padStart(2, "0");

function findingScore(report: ExplainableAuditReport | undefined, prefix: string): number {
  return report?.findings.find((f) => f.id.startsWith(prefix))?.scoreContribution ?? 0;
}

interface Row {
  label: string;
  value: string;
  status?: { text: string; tone: "crit" | "fast" | "accent" | "muted" };
}

function Rows({ rows, label }: { rows: Row[]; label: string }) {
  return (
    <ul className="ls-rows" aria-label={label}>
      {rows.map((row, index) => (
        <li key={`${row.label}-${index}`} style={{ "--j": index }}>
          <span className="ls-row-label">{row.label}</span>
          <span className="ls-row-value">{row.value}</span>
          {row.status ? (
            <span className="ls-row-status" data-tone={row.status.tone}>
              {row.status.text}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function PrivacyDetail() {
  if (!FOLIO_CLAIM) return null;
  const { bundle, report } = FOLIO_CLAIM.submitted;
  return (
    <Rows
      label="Privacy gate on CLM-2026-0104"
      rows={[
        { label: "Patient.identifier", value: bundle.patient.nationalIdRaw, status: { text: "Stays in gate", tone: "muted" } },
        { label: "Network salt", value: "SHA-256(salt : ID)", status: { text: "Server side", tone: "muted" } },
        { label: "Pseudonym token", value: report.patientPseudonymToken, status: { text: "Indexed", tone: "accent" } },
      ]}
    />
  );
}

function EvidenceDetail() {
  if (!FOLIO_CLAIM) return null;
  const { bundle, report } = FOLIO_CLAIM.submitted;
  const finding = report.findings.find((f) => f.module === "CLINICAL_CODE_MATCHER");
  const condition = bundle.conditions.find((c) => finding?.id.endsWith(c.icd10Code));
  const quote = report.clinicalSignals.evidenceQuotes.find((q) => /shock/i.test(q));
  const valueFor = (ref: string) => {
    const obs = bundle.observations.find((o) => `Observation/${o.id}` === ref);
    return obs ? `${obs.valueNumber} ${obs.unit}` : "Not in bundle";
  };
  const rows: Row[] = report.evidenceChecklist.map((item) => ({
    label: item.requirementLabel,
    value: valueFor(item.fhirResourceRef),
    status: item.satisfied ? { text: "Met", tone: "fast" } : { text: "Not met", tone: "crit" },
  }));
  if (quote) rows.push({ label: "Composition narrative", value: `"${quote}"`, status: { text: "Conflict", tone: "crit" } });

  return (
    <>
      {condition ? (
        <p className="ls-claimline">
          <span className="ls-mono">Condition/{condition.id}</span>
          <span>
            {condition.icd10Code} {condition.display}
          </span>
          {finding ? <span className="ls-points">+{finding.scoreContribution} pts</span> : null}
        </p>
      ) : null}
      <Rows label={`Evidence rubric for ${condition?.icd10Code ?? "the billed MCC"}`} rows={rows} />
    </>
  );
}

function CrossFacilityDetail() {
  const timeline = OVERLAP?.report.crossClaimTimeline ?? [];
  const first = Math.min(...timeline.map((t) => dayNumber(t.startDate)));
  const last = Math.max(...timeline.map((t) => dayNumber(t.endDate)));
  const span = last - first + 1;
  const duplicate = OVERLAP?.report.durAlerts.find((a) => a.category === "DUPLICATE_THERAPY");
  const interaction = INTERACTION?.report.durAlerts.find((a) => a.category === "DRUG_INTERACTION");
  const quotaAlerts = [OVERLAP, INTERACTION].reduce(
    (sum, claim) => sum + (claim?.report.durAlerts.filter((a) => a.category === "QUOTA_EXCEEDED").length ?? 0),
    0
  );
  const duplicatePoints = findingScore(OVERLAP?.report, "DUR-DUP-");
  const interactionPoints = findingScore(INTERACTION?.report, "DDI-");

  return (
    <>
      <p className="ls-claimline">
        <span className="ls-mono">{OVERLAP?.report.claimId}</span>
        <span>One pseudonym, two inpatient stays</span>
        <span className="ls-points">+{findingScore(OVERLAP?.report, "OVERLAP-")} pts</span>
      </p>
      <ul className="ls-timeline" aria-label="Inpatient encounters on one pseudonym">
        {timeline.map((entry) => {
          const left = ((dayNumber(entry.startDate) - first) / span) * 100;
          const width = ((dayNumber(entry.endDate) - dayNumber(entry.startDate) + 1) / span) * 100;
          return (
            <li key={entry.claimId}>
              <span className="ls-row-label">
                {entry.facilityName}{" "}
                <span className="ls-mono ls-muted">
                  {shortDate(entry.startDate)} to {shortDate(entry.endDate)}
                </span>
              </span>
              <span className="ls-track" aria-hidden="true">
                <span
                  className="ls-bar"
                  data-conflict={entry.conflictKind !== "NONE"}
                  style={{ left: `${left}%`, width: `${width}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
      <Rows
        label="Point-of-care DUR checks"
        rows={[
          {
            label: "Duplicate active ingredient",
            value: duplicate ? `${duplicate.genericIngredient} · ${OVERLAP?.report.claimId}` : "No duplicate",
            status: duplicatePoints > 0 ? { text: `+${duplicatePoints}`, tone: "crit" } : { text: "Clear", tone: "fast" },
          },
          {
            label: "30-day chronic refill quota",
            value: quotaAlerts === 0 ? "Within quota on both claims" : `${quotaAlerts} alert(s)`,
            status: quotaAlerts === 0 ? { text: "Clear", tone: "fast" } : { text: "Alert", tone: "crit" },
          },
          {
            label: "High-risk interaction",
            value: interaction
              ? `${interaction.medicationDisplay.split(" ")[0]?.toLowerCase()} + ${interaction.genericIngredient} · ${INTERACTION?.report.claimId}`
              : "No interaction",
            status: interactionPoints > 0 ? { text: `+${interactionPoints}`, tone: "crit" } : { text: "Clear", tone: "fast" },
          },
        ]}
      />
    </>
  );
}

function RoutingDetail() {
  const { corrected, setCorrected } = useFolioState();
  if (!FOLIO_CLAIM) return null;
  const { submitted, corrected: aligned } = FOLIO_CLAIM;
  const live = corrected ? aligned : submitted;
  const { report, bundle } = live;

  return (
    <>
      <ol className="ls-tiers" aria-label="Deterministic routing tiers">
        {RISK_TIERS.map((tier) => (
          <li key={tier.code} data-tone={tier.tone} data-current={tier.code === report.tier.code}>
            <span className="ls-mono">{tier.rangeLabel}</span>
            <span className="ls-tier-name">{tier.shortLabel}</span>
            <span className="ls-muted">{tier.gatekeeperAction}</span>
          </li>
        ))}
      </ol>
      <div className="ls-readout" aria-live="polite">
        <p className="ls-readout-score">
          <span className="sr-only">Risk index for {bundle.claim.claimId}:</span>
          <AnimatedNumber value={report.totalScore} className="ls-readout-number" />
          <span className="ls-muted">/100</span>
        </p>
        <RiskTierBadge tier={report.tier} />
        <p className="ls-readout-line">
          <span className="ls-mono" key={bundle.claim.drgCode}>
            {bundle.claim.drgCode}
          </span>
          <AnimatedNumber value={bundle.claim.claimedTariffUsd} format="usd" className="ls-readout-tariff" />
        </p>
      </div>
      <button
        type="button"
        className="landing-pill ls-fix"
        data-variant={corrected ? "secondary" : "primary"}
        aria-pressed={corrected}
        onClick={() => setCorrected(!corrected)}
      >
        {corrected ? <RotateCcw className="h-4 w-4" aria-hidden="true" /> : <Stethoscope className="h-4 w-4" aria-hidden="true" />}
        <span>{corrected ? "Reset to submitted claim" : "Simulate FHIR Fix"}</span>
      </button>
      <p className="ls-fix-note">
        {corrected
          ? `${usd(submitted.bundle.claim.claimedTariffUsd - aligned.bundle.claim.claimedTariffUsd)} corrected before submission. Routed ${report.tier.shortLabel.toLowerCase()}.`
          : `Removes ${submitted.report.suggestedFix?.removeConditionIcd10Codes.join(", ") ?? "the unsupported code"} and re-runs auditClaimBundle() on this device.`}
      </p>
    </>
  );
}

const STEPS = [
  {
    short: "Privacy",
    title: "Privacy Gate SHA-256",
    body: "The national ID is salted and hashed before any other rule runs. Engines that compare claims across facilities only ever see the token.",
    Detail: PrivacyDetail,
  },
  {
    short: "Evidence",
    title: "Clinical-Code Evidence Matcher",
    body: "Each billed ICD-10 code carries a rubric of required vitals, labs and interventions. R57.1 needs hypotension or hypoperfusion; this bundle records neither, and the discharge note negates shock.",
    Detail: EvidenceDetail,
  },
  {
    short: "Overlap + DUR",
    title: "Cross-Facility & HIRA DUR",
    body: "Stays that share a pseudonym sit on one timeline, so two inpatient admissions on the same dates surface together. Prescriptions are screened at the point of care, modelled on the Korean HIRA DUR program.",
    cite: 3,
    Detail: CrossFacilityDetail,
  },
  {
    short: "Routing",
    title: "Deterministic Routing Flow",
    body: "Three sub-scores add up to a 0 to 100 risk index. One tier helper picks the route. A language model may read narrative text, but it never sets the score.",
    Detail: RoutingDetail,
  },
] as const;

/** Minimal routing line-art: bundle, three gates, three tier routes. Dash offsets read `--scene-p`. */
function RoutingArt({ route }: { route: "fast" | "crit" }) {
  const gates = [
    { x: 16, label: "FHIR R4 bundle" },
    { x: 152, label: "Privacy" },
    { x: 288, label: "Evidence" },
    { x: 424, label: "Overlap + DUR" },
  ];
  const routes = [
    { tone: "fast", y: 22, d: "M424 66 C474 66 494 22 584 22", label: "Fast-track" },
    { tone: "warn", y: 66, d: "M424 66 H584", label: "Coder hold" },
    { tone: "crit", y: 110, d: "M424 66 C474 66 494 110 584 110", label: "Payer review" },
  ] as const;
  return (
    <svg className="ls-art" viewBox="0 0 600 132" aria-hidden="true" focusable="false" data-route={route}>
      <path className="ls-art-base" d="M16 66 H424" pathLength={1} />
      <path className="ls-art-trace" d="M16 66 H424" pathLength={1} />
      {routes.map((r) => (
        <g key={r.tone} className="ls-art-route" data-tone={r.tone} data-active={r.tone === route}>
          <path className="ls-art-base" d={r.d} pathLength={1} />
          <path className="ls-art-branch" d={r.d} pathLength={1} />
          <text className="ls-art-label" x={584} y={r.tone === "crit" ? r.y + 18 : r.y - 8} textAnchor="end">
            {r.label}
          </text>
        </g>
      ))}
      {gates.map((gate, index) => (
        <g key={gate.label} className="ls-art-gate" style={{ "--i": index }}>
          <circle cx={gate.x} cy={66} r={7} className="ls-art-ring" />
          <circle cx={gate.x} cy={66} r={3.5} className="ls-art-dot" />
          <text className="ls-art-label" x={gate.x} y={92} textAnchor={index === 0 ? "start" : "middle"}>
            {gate.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/**
 * Section 2: Audit Specimen on the clinical mist band. Under the travel layout the stage pins for
 * four steps while the folio rests in the dock on the left, the routing line-art draws with
 * `--scene-p`, and each step shows live engine output. Elsewhere the four steps stack in flow.
 */
export function LandingSpecimen() {
  const { ref, activeStep, scrollToStep } = useScrollScene<HTMLElement>(STEPS.length, "pinned", "midline");
  const pinned = useMediaQuery(TRAVEL_QUERY);
  const { corrected } = useFolioState();

  return (
    <section ref={ref} id="walkthrough" aria-labelledby="specimen-heading" className="ls landing-anchor">
      <div className="ls-frame">
        <div className="ls-grid landing-wrap">
          <FolioDock station="audit" tilt={[2, 6, -1]} className="ls-dock" />
          <div className="ls-stage">
            <div className="ls-meta">
              <p className="landing-eyebrow">02 · Audit specimen</p>
              <span className="ls-counter" aria-hidden="true">
                Stage {pad(activeStep + 1)} / {pad(STEPS.length)}
              </span>
              <SimulatedSandboxBadge />
            </div>
            <h2 id="specimen-heading" className="landing-title ls-title">
              Four deterministic gates between the EHR and the payer.
            </h2>
            <RoutingArt route={corrected ? "fast" : "crit"} />

            <ol className="ls-rail" aria-label="Audit stages">
              {STEPS.map((step, index) => (
                <li key={step.title} data-state={index === activeStep ? "active" : index < activeStep ? "done" : "idle"}>
                  <button
                    type="button"
                    className="ls-rail-button"
                    aria-current={index === activeStep ? "step" : undefined}
                    onClick={() => scrollToStep(index)}
                  >
                    <span className="ls-mono">{pad(index + 1)}</span>
                    <span>{step.short}</span>
                  </button>
                </li>
              ))}
            </ol>

            <div className="ls-panels">
              {STEPS.map((step, index) => {
                const active = !pinned || index === activeStep;
                const Detail = step.Detail;
                return (
                  <article
                    key={step.title}
                    className="ls-panel"
                    data-active={index === activeStep}
                    aria-hidden={active ? undefined : true}
                    inert={!active}
                    aria-labelledby={`specimen-step-${index}`}
                  >
                    <h3 id={`specimen-step-${index}`} className="ls-panel-title">
                      <span className="ls-mono">{pad(index + 1)}</span>
                      <span>{step.title}</span>
                    </h3>
                    <p className="ls-panel-body">
                      {step.body}
                      {"cite" in step ? <Cite n={step.cite} /> : null}
                    </p>
                    <div className="ls-panel-detail">
                      <Detail />
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
