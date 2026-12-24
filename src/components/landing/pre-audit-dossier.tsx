"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, Stethoscope } from "lucide-react";
import { SimulatedSandboxBadge } from "@/components/shell/sandbox-badge";
import { DossierStamp, FhirRefTag, RiskTierBadge } from "@/components/ui/risk-badge";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import {
  applySuggestedClinicalFix,
  auditClaimBundle,
  fixActionLabel,
} from "@/lib/engine/audit-claim";
import { TIER_1_MIN_SCORE, TIER_2_MIN_SCORE } from "@/lib/engine/risk-tiers";

const DOSSIER_CLAIMS = [
  { id: "CLM-2026-0104", tag: "Upcoding", alignable: true },
  { id: "CLM-2026-0109", tag: "Overlap + DUR", alignable: false },
  { id: "CLM-2026-0115", tag: "Drug clash", alignable: true },
] as const;

type DossierClaimId = (typeof DOSSIER_CLAIMS)[number]["id"];

const TONE_FILL = {
  fast: "var(--tier-fast-fg)",
  warn: "var(--tier-warn-fg)",
  crit: "var(--tier-crit-fg)",
} as const;

const usd = (value: number) => `$${value.toLocaleString("en-US")}`;

export function PreAuditDossier() {
  const [claimId, setClaimId] = useState<DossierClaimId>("CLM-2026-0104");
  const [aligned, setAligned] = useState(false);
  const [evalMs, setEvalMs] = useState<number | null>(null);

  const activeIndex = DOSSIER_CLAIMS.findIndex((c) => c.id === claimId);
  const activeMeta = DOSSIER_CLAIMS[activeIndex] ?? DOSSIER_CLAIMS[0];

  const submitted = useMemo(
    () => GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId) ?? null,
    [claimId]
  );

  const submittedReport = useMemo(
    () => (submitted ? auditClaimBundle(submitted, HISTORICAL_CLAIM_LEDGER) : null),
    [submitted]
  );

  const bundle = useMemo(() => {
    if (!submitted || !aligned || !submittedReport?.suggestedFix) return submitted;
    return applySuggestedClinicalFix(submitted, submittedReport.suggestedFix);
  }, [submitted, aligned, submittedReport]);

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

  if (!bundle || !report) return null;

  const satisfied = report.evidenceChecklist.filter((e) => e.satisfied).length;
  const canAlign = activeMeta.alignable && (aligned || submittedReport?.suggestedFix);
  const renderKey = `${claimId}-${aligned ? "aligned" : "submitted"}`;

  return (
    <article
      aria-labelledby="dossier-title"
      className="ledger-rise relative overflow-hidden"
      style={{
        "--stagger": 3,
        backgroundColor: "var(--bg-surface)",
        borderRadius: "var(--radius-md)",
        boxShadow: "var(--shadow-overlay)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      {/* Dossier margin index bar (identity motif) */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: TONE_FILL[report.tier.tone] }}
      />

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
        <div>
          <span className="eyebrow" style={{ color: "var(--text-muted)" }} id="dossier-claim-label">
            Claim
          </span>
          <div
            role="group"
            aria-labelledby="dossier-claim-label"
            className="relative mt-2 grid grid-cols-3 p-1"
            style={{ backgroundColor: "var(--bg-subtle)", borderRadius: "var(--radius-sm)" }}
          >
            <span
              aria-hidden="true"
              className="segment-indicator absolute bottom-1 left-1 top-1"
              style={{
                width: "calc((100% - 0.5rem) / 3)",
                transform: `translateX(${activeIndex * 100}%)`,
                backgroundColor: "var(--bg-surface)",
                borderRadius: "calc(var(--radius-sm) - 3px)",
                boxShadow: "0 1px 2px rgba(15, 20, 24, 0.12), 0 0 0 1px var(--border-subtle)",
              }}
            />
            {DOSSIER_CLAIMS.map((c) => {
              const active = c.id === claimId;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setClaimId(c.id);
                    setAligned(false);
                  }}
                  className="dossier-transition relative z-10 flex min-h-[48px] flex-col items-start justify-center px-2.5 py-1.5 text-left"
                  style={{
                    borderRadius: "calc(var(--radius-sm) - 3px)",
                    color: active ? "var(--text-primary)" : "var(--text-muted)",
                  }}
                >
                  <span className="font-mono-code text-[12px] font-semibold tabular-nums">
                    {c.id.slice(-4)}
                  </span>
                  <span className="text-[12px] font-medium leading-tight">{c.tag}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div key={renderKey} className="space-y-5">
          <div className="ledger-rise space-y-1">
            <p className="font-mono-code text-[12px]" style={{ color: "var(--text-muted)" }}>
              {bundle.claim.claimId} · {bundle.encounter.facilityName}
            </p>
            <h2 id="dossier-title" className="display-editorial text-[1.35rem] leading-snug">
              {bundle.claim.drgTitle}
            </h2>
          </div>

          <div className="ledger-rise" style={{ "--stagger": 1 }}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <p className="flex items-baseline gap-1.5" aria-label={`Risk index ${report.totalScore} of 100`}>
                <span className="tabular-nums text-[3.25rem] font-bold leading-none tracking-tight">
                  {report.totalScore}
                </span>
                <span className="tabular-nums text-sm font-semibold" style={{ color: "var(--text-muted)" }}>
                  /100
                </span>
              </p>
              <RiskTierBadge tier={report.tier} />
            </div>

            <div className="mt-3" aria-hidden="true">
              <div
                className="relative h-1.5 overflow-hidden"
                style={{ backgroundColor: "var(--bg-subtle)", borderRadius: "var(--radius-pill)" }}
              >
                <div
                  className="meter-fill absolute inset-0"
                  style={{
                    transform: `scaleX(${Math.max(report.totalScore, 1) / 100})`,
                    backgroundColor: TONE_FILL[report.tier.tone],
                  }}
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

          <div className="ledger-rise" style={{ "--stagger": 2 }}>
            <DossierStamp
              satisfiedCount={satisfied}
              totalCriteriaCount={report.evidenceChecklist.length}
              tariffVarianceUsd={report.tariffVarianceUsd}
              rulesEvaluatedCount={report.rulesEvaluatedCount}
            />
          </div>

          <dl
            className="ledger-rise grid grid-cols-2 border-y"
            style={{ "--stagger": 3, borderColor: "var(--border-subtle)" }}
          >
            <div className="py-3 pr-3">
              <dt className="text-[12px]" style={{ color: "var(--text-muted)" }}>
                Claimed {bundle.claim.drgCode}
              </dt>
              <dd className="tabular-nums mt-0.5 text-xl font-bold">{usd(bundle.claim.claimedTariffUsd)}</dd>
            </div>
            <div className="border-l py-3 pl-4" style={{ borderColor: "var(--border-subtle)" }}>
              <dt className="text-[12px]" style={{ color: "var(--text-muted)" }}>
                Substantiated {bundle.claim.baseDrgCode}
              </dt>
              <dd className="tabular-nums mt-0.5 text-xl font-bold">{usd(bundle.claim.baseTariffUsd)}</dd>
            </div>
          </dl>

          <ol className="space-y-3" aria-label="Audit findings">
            {report.findings.length === 0 ? (
              <li
                className="ledger-rise flex items-start gap-2.5 p-3 text-[13px]"
                style={{
                  "--stagger": 4,
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--tier-fast-bg)",
                  color: "var(--tier-fast-fg)",
                }}
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-bold">Substantiated for straight-through payment</p>
                  <p className="mt-0.5">Diagnoses and prescriptions match FHIR observations and formulary limits.</p>
                </div>
              </li>
            ) : (
              report.findings.map((finding, index) => (
                <li
                  key={finding.id}
                  className="ledger-rise border-l-2 pl-3"
                  style={{
                    "--stagger": 4 + index,
                    borderColor: "var(--border-strong)",
                  }}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[13px] font-bold leading-snug">{finding.title}</span>
                    <span
                      className="font-mono-code tabular-nums shrink-0 text-[12px] font-semibold"
                      style={{ color: "var(--tier-crit-fg)" }}
                    >
                      +{finding.scoreContribution}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {finding.explanation}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {finding.fhirReferences.slice(0, 3).map((ref) => (
                      <FhirRefTag key={ref} reference={ref} />
                    ))}
                  </div>
                </li>
              ))
            )}
          </ol>
        </div>

        {canAlign ? (
          <button
            type="button"
            aria-pressed={aligned}
            onClick={() => setAligned((v) => !v)}
            className="tactile flex min-h-[46px] w-full items-center justify-center gap-2 border px-4 py-2 text-[13px] font-bold"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: aligned ? "var(--border-strong)" : "var(--accent-primary)",
              backgroundColor: aligned ? "var(--bg-surface)" : "var(--accent-primary)",
              color: aligned ? "var(--text-primary)" : "var(--accent-on-primary)",
            }}
          >
            {aligned ? (
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Stethoscope className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {aligned
                ? "Restore Submitted Claim"
                : submittedReport?.suggestedFix
                  ? fixActionLabel(submittedReport.suggestedFix, bundle.claim.drgCode)
                  : "Apply alignment"}
            </span>
          </button>
        ) : null}

        <p
          className="font-mono-code flex flex-wrap justify-between gap-x-3 gap-y-1 text-[11px] tabular-nums"
          style={{ color: "var(--text-muted)" }}
        >
          <span>{report.engineVersion}</span>
          <span aria-live="polite">
            {evalMs === null ? "Evaluating" : `Evaluated in ${evalMs.toFixed(2)} ms on this device`}
          </span>
        </p>
      </div>
    </article>
  );
}
