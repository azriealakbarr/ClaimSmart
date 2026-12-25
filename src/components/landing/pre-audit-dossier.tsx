"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Stethoscope } from "lucide-react";
import { SimulatedSandboxBadge } from "@/components/shell/sandbox-badge";
import { DossierStamp, RiskTierBadge } from "@/components/ui/risk-badge";
import { clamp01 } from "@/components/landing/use-scroll-scene";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { applySuggestedClinicalFix, auditClaimBundle } from "@/lib/engine/audit-claim";
import { TIER_1_MIN_SCORE, TIER_2_MIN_SCORE } from "@/lib/engine/risk-tiers";
import type { ClaimBundle } from "@/lib/fhir/schemas";

const DOSSIER_CLAIM_ID = "CLM-2026-0104";
const SUBMITTED = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === DOSSIER_CLAIM_ID);

const TONE_FILL = {
  fast: "var(--tier-fast-fg)",
  warn: "var(--tier-warn-fg)",
  crit: "var(--tier-crit-fg)",
} as const;

const usd = (value: number) => `$${value.toLocaleString("en-US")}`;

/** Eases a displayed integer toward `target` (cubic out). Jumps under reduced motion. */
function useTweenedNumber(target: number, durationMs = 560): number {
  const [value, setValue] = useState(target);
  const shown = useRef(target);

  useEffect(() => {
    const from = shown.current;
    if (from === target) return;
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : durationMs;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = duration === 0 ? 1 : clamp01((now - start) / duration);
      const next = from + (target - from) * (1 - (1 - t) ** 3);
      shown.current = next;
      setValue(Math.round(next));
      if (t < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return value;
}

function observationValue(bundle: ClaimBundle, code: string) {
  return bundle.observations.find((o) => o.code === code);
}

export function PreAuditDossier() {
  const [fixed, setFixed] = useState(false);
  const [evalMs, setEvalMs] = useState<number | null>(null);

  const submittedReport = useMemo(
    () => (SUBMITTED ? auditClaimBundle(SUBMITTED, HISTORICAL_CLAIM_LEDGER) : null),
    []
  );

  const bundle = useMemo(() => {
    if (!SUBMITTED || !fixed || !submittedReport?.suggestedFix) return SUBMITTED;
    return applySuggestedClinicalFix(SUBMITTED, submittedReport.suggestedFix);
  }, [fixed, submittedReport]);

  const report = useMemo(
    () => (bundle ? auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER) : null),
    [bundle]
  );

  useEffect(() => {
    if (!bundle) return;
    const started = performance.now();
    auditClaimBundle(bundle, HISTORICAL_CLAIM_LEDGER);
    setEvalMs(performance.now() - started);
  }, [bundle]);

  const score = useTweenedNumber(report?.totalScore ?? 0);
  const tariff = useTweenedNumber(bundle?.claim.claimedTariffUsd ?? 0);

  if (!SUBMITTED || !submittedReport || !bundle || !report) return null;

  const upgradeCodes = submittedReport.suggestedFix?.removeConditionIcd10Codes ?? [];
  const flagged = SUBMITTED.conditions.find((c) => upgradeCodes.includes(c.icd10Code));
  const flaggedFinding = submittedReport.findings.find((f) => flagged && f.id.endsWith(flagged.icd10Code));
  const corrected = SUBMITTED.claim.claimedTariffUsd - bundle.claim.claimedTariffUsd;

  const systolic = observationValue(SUBMITTED, "systolic_bp");
  const diastolic = observationValue(SUBMITTED, "diastolic_bp");
  const heartRate = observationValue(SUBMITTED, "heart_rate");
  const lactate = observationValue(SUBMITTED, "lactate");
  const shockQuote = submittedReport.clinicalSignals.evidenceQuotes.find((q) => /shock/i.test(q));

  const evidence = [
    systolic && diastolic
      ? { label: `BP ${systolic.valueNumber}/${diastolic.valueNumber}`, ref: `Observation/${systolic.id}` }
      : null,
    heartRate ? { label: `HR ${heartRate.valueNumber}`, ref: `Observation/${heartRate.id}` } : null,
    lactate ? { label: `Lactate ${lactate.valueNumber}`, ref: `Observation/${lactate.id}` } : null,
    shockQuote ? { label: `"${shockQuote}"`, ref: `Composition/${SUBMITTED.composition.id}` } : null,
  ].filter((item): item is { label: string; ref: string } => item !== null);

  const satisfied = report.evidenceChecklist.filter((e) => e.satisfied).length;
  const tone = TONE_FILL[report.tier.tone];

  return (
    <article
      aria-labelledby="dossier-title"
      className="ledger-rise relative overflow-hidden"
      data-fixed={fixed}
      style={{
        "--stagger": 4,
        backgroundColor: "var(--bg-surface)",
        borderRadius: "var(--radius-md)",
        boxShadow: "var(--shadow-overlay)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      <div aria-hidden="true" className="dossier-margin absolute inset-y-0 left-0 w-1" style={{ backgroundColor: tone }} />

      <header
        className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5 sm:px-6"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <span className="eyebrow" style={{ color: "var(--text-primary)" }}>
          Pre-Audit Dossier
        </span>
        <SimulatedSandboxBadge />
      </header>

      <div className="space-y-5 px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
        <div className="space-y-1">
          <p className="font-mono-code text-[12px]" style={{ color: "var(--text-muted)" }}>
            {bundle.claim.claimId} · {bundle.encounter.facilityName}
          </p>
          <h2 id="dossier-title" className="display-editorial text-[1.3rem] leading-snug">
            {bundle.claim.drgTitle}
          </h2>
        </div>

        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p className="flex items-baseline gap-1.5" aria-label={`Risk index ${report.totalScore} of 100`}>
              <span aria-hidden="true" className="tabular-nums text-[3.25rem] font-bold leading-none tracking-tight">
                {score}
              </span>
              <span aria-hidden="true" className="tabular-nums text-sm font-semibold" style={{ color: "var(--text-muted)" }}>
                /100
              </span>
            </p>
            <span key={report.tier.code} className="dossier-swap">
              <RiskTierBadge tier={report.tier} />
            </span>
          </div>

          <div className="mt-3" aria-hidden="true">
            <div
              className="relative h-1.5 overflow-hidden"
              style={{ backgroundColor: "var(--bg-subtle)", borderRadius: "var(--radius-pill)" }}
            >
              <div
                className="meter-fill absolute inset-0"
                style={{ transform: `scaleX(${Math.max(report.totalScore, 1) / 100})`, backgroundColor: tone }}
              />
            </div>
            <div className="font-mono-code relative mt-1.5 h-4 text-[11px] tabular-nums" style={{ color: "var(--text-muted)" }}>
              <span className="absolute left-0">0</span>
              <span className="absolute -translate-x-1/2" style={{ left: `${TIER_1_MIN_SCORE}%` }}>
                {TIER_1_MIN_SCORE}
              </span>
              <span className="absolute -translate-x-1/2" style={{ left: `${TIER_2_MIN_SCORE}%` }}>
                {TIER_2_MIN_SCORE}
              </span>
              <span className="absolute right-0">100</span>
            </div>
          </div>
          <p className="mt-1 text-[12px]" style={{ color: "var(--text-muted)" }}>
            Risk index 0 to 100, not fraud probability.
          </p>
        </div>

        <dl className="grid grid-cols-2 border-y" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="py-3 pr-3">
            <dt className="text-[12px]" style={{ color: "var(--text-muted)" }}>
              Billed DRG
            </dt>
            <dd key={bundle.claim.drgCode} className="dossier-swap font-mono-code mt-1 text-[13px] font-semibold">
              {bundle.claim.drgCode}
            </dd>
          </div>
          <div className="border-l py-3 pl-4" style={{ borderColor: "var(--border-subtle)" }}>
            <dt className="text-[12px]" style={{ color: "var(--text-muted)" }}>
              Claimed tariff
            </dt>
            <dd className="tabular-nums mt-0.5 text-xl font-bold" aria-label={usd(bundle.claim.claimedTariffUsd)}>
              <span aria-hidden="true">{usd(tariff)}</span>
            </dd>
          </div>
        </dl>

        {flagged ? (
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-[13px] font-semibold">
                <span className="font-mono-code dossier-code" data-removed={fixed}>
                  {flagged.icd10Code}
                </span>{" "}
                <span className="dossier-code" data-removed={fixed}>
                  {flagged.display}
                </span>
              </p>
              <span key={fixed ? "removed" : "flagged"} className="dossier-swap ws-chip" data-tone={fixed ? "fast" : "crit"}>
                {fixed ? "Removed before submit" : `Unsupported MCC +${flaggedFinding?.scoreContribution ?? 0}`}
              </span>
            </div>
            <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Clinical evidence in the FHIR bundle">
              {evidence.map((item) => (
                <li key={item.ref} title={item.ref} className="evidence-chip font-mono-code">
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <DossierStamp
          satisfiedCount={satisfied}
          totalCriteriaCount={report.evidenceChecklist.length}
          tariffVarianceUsd={report.tariffVarianceUsd}
          rulesEvaluatedCount={report.rulesEvaluatedCount}
        />

        <p aria-live="polite" className="text-[13px] font-semibold" style={{ color: fixed ? "var(--tier-fast-fg)" : "var(--text-muted)" }}>
          {fixed
            ? `${usd(corrected)} corrected before submission. Routed ${report.tier.shortLabel.toLowerCase()}.`
            : `${usd(submittedReport.tariffVarianceUsd)} billed above the substantiated ${SUBMITTED.claim.baseDrgCode}.`}
        </p>

        {submittedReport.suggestedFix ? (
          <button
            type="button"
            onClick={() => setFixed((v) => !v)}
            className="tactile flex min-h-[46px] w-full items-center justify-center gap-2 border px-4 py-2 text-[13px] font-bold"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: fixed ? "var(--border-strong)" : "var(--accent-primary)",
              backgroundColor: fixed ? "var(--bg-surface)" : "var(--accent-primary)",
              color: fixed ? "var(--text-primary)" : "var(--accent-on-primary)",
            }}
          >
            {fixed ? (
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Stethoscope className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{fixed ? "Reset to upcoded claim" : "Simulate pre-audit fix"}</span>
          </button>
        ) : null}

        <p
          className="font-mono-code flex flex-wrap justify-between gap-x-3 gap-y-1 text-[11px] tabular-nums"
          style={{ color: "var(--text-muted)" }}
        >
          <span>{report.engineVersion}</span>
          <span>{evalMs === null ? "Evaluating" : `Evaluated in ${evalMs.toFixed(2)} ms on this device`}</span>
        </p>
      </div>
    </article>
  );
}
