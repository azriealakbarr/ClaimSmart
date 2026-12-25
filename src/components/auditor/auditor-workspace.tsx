"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FilterX,
  GitCompareArrows,
  ListChecks,
  Loader2,
  Pill,
  Search,
  Stethoscope,
} from "lucide-react";
import { EvidenceGraph } from "@/components/auditor/evidence-graph";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { GeminiStatus } from "@/components/ui/gemini-status";
import { PermissionNotice } from "@/components/ui/permission-notice";
import { DossierStamp, RiskMeter, RiskTierBadge } from "@/components/ui/risk-badge";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { VERDICT_LABELS } from "@/lib/data/queue-metrics";
import {
  ALL_CLAIMS_VIEW,
  computeTriageCounts,
  deriveClaims,
  filterClaims,
  pickActiveClaimId,
  STATUS_COUNT_KEY,
  TIER_COUNT_KEY,
  type StatusFilter,
  TRIAGE_TIER_BY_CODE,
  type TierFilter,
} from "@/lib/data/triage-selectors";
import { errorMessage, isForbidden, type AdjudicationVerdict } from "@/lib/data/types";
import { OPERATORS } from "@/lib/demo/operators";
import { useSandbox } from "@/lib/demo/store";
import type { ClarificationDraft } from "@/lib/engine/clinical-clarification";
import { DUR_CATEGORY_LABELS } from "@/lib/engine/dur-engine";
import { RISK_TIERS, type RiskTierMeta } from "@/lib/engine/risk-tiers";
import { workspaceTitle } from "@/lib/nav";

/** Highest risk first, labels from `RISK_TIERS` (`Payer review 60-100`, ...). */
const TIER_OPTIONS: readonly { id: TierFilter; label: string; tone?: RiskTierMeta["tone"] }[] = [
  { id: "all", label: "All tiers" },
  ...[...RISK_TIERS].reverse().map((tier) => ({
    id: TRIAGE_TIER_BY_CODE[tier.code],
    label: `${tier.shortLabel} ${tier.rangeLabel}`,
    tone: tier.tone,
  })),
];

/** Workflow status, independent of the risk tier: only `PENDING_REVIEW` still needs a payer decision. */
const STATUS_OPTIONS: readonly { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All statuses" },
  { id: "needs_decision", label: "Needs decision" },
  { id: "resolved", label: "Resolved" },
];

const CONFLICT_LABELS = {
  NONE: "None",
  INPATIENT_OVERLAP: "Inpatient overlap",
  DUPLICATE_EPISODE: "Duplicate episode",
} as const;

const DECISION_OPTIONS: readonly AdjudicationVerdict[] = [
  "ADJUSTED_TO_BASE_DRG",
  "ADDENDUM_REQUESTED",
  "APPROVED_BY_AUDITOR",
];

function isDecisionOption(value: string): value is AdjudicationVerdict {
  return DECISION_OPTIONS.some((option) => option === value);
}

function formatLogTime(iso: string): string {
  return `${iso.slice(5, 10)} ${iso.slice(11, 16)}`;
}

function usd(value: number): string {
  return `$${value.toLocaleString("en-US")}`;
}

const fieldStyle = {
  borderRadius: "var(--radius-sm)",
  borderColor: "var(--border-strong)",
  backgroundColor: "var(--bg-canvas)",
  color: "var(--text-primary)",
} as const;

const softButtonStyle = {
  borderRadius: "var(--radius-sm)",
  borderColor: "var(--accent-primary)",
  backgroundColor: "var(--accent-soft)",
  color: "var(--accent-on-soft)",
} as const;

export function AuditorWorkspace() {
  const searchParams = useSearchParams();
  const {
    items,
    metrics,
    decisionLog,
    recordAuditorVerdict,
    activeRole,
    exportAuditCsv,
    draftClarification,
  } = useSandbox();
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedClaimId, setSelectedClaimId] = useState<string>(
    () => searchParams.get("claim") ?? "CLM-2026-0109"
  );
  const [verdictChoice, setVerdictChoice] = useState<AdjudicationVerdict>("ADJUSTED_TO_BASE_DRG");
  const [auditorNote, setAuditorNote] = useState<string>("");
  const [verdictFeedback, setVerdictFeedback] = useState<string | null>(null);
  const [resolvedFlash, setResolvedFlash] = useState<string | null>(null);
  const [verdictPending, setVerdictPending] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState<{ action: "verdict" | "export"; message: string } | null>(
    null
  );
  const [exportPending, setExportPending] = useState<boolean>(false);
  const [rationaleDraft, setRationaleDraft] = useState<{
    claimId: string;
    generationMode: ClarificationDraft["generationMode"];
  } | null>(null);
  const [rationalePending, setRationalePending] = useState<boolean>(false);

  // One derived array feeds the pills, the rows, the header, the KPI strip, and the selection.
  const view = useMemo(
    () => ({ tier: tierFilter, status: statusFilter, query: searchQuery }),
    [tierFilter, statusFilter, searchQuery]
  );
  const claims = useMemo(() => deriveClaims(items), [items]);
  const rows = useMemo(() => filterClaims(claims, view), [claims, view]);
  const counts = useMemo(() => computeTriageCounts(claims, view), [claims, view]);
  const totals = useMemo(() => computeTriageCounts(claims, ALL_CLAIMS_VIEW), [claims]);
  const activeId = useMemo(
    () =>
      pickActiveClaimId(
        claims.map((c) => c.claimId),
        rows.map((c) => c.claimId),
        selectedClaimId
      ),
    [claims, rows, selectedClaimId]
  );
  const activeClaim = rows.find((c) => c.claimId === activeId) ?? null;
  const activeItem = activeClaim?.item ?? null;

  // When a decision moves the active claim out of the view, the next row becomes the selection.
  useEffect(() => {
    if (activeId !== null && activeId !== selectedClaimId) setSelectedClaimId(activeId);
  }, [activeId, selectedClaimId]);

  useEffect(() => {
    if (!resolvedFlash) return;
    const timer = setTimeout(() => setResolvedFlash(null), 2400);
    return () => clearTimeout(timer);
  }, [resolvedFlash]);

  const highRiskTier = RISK_TIERS.find((tier) => tier.code === "TIER_2_AUDITOR_FLAG");
  const totalVarianceAtRisk = metrics?.totalTariffVarianceUsd ?? 0;
  const isPayer = activeRole === "PA";
  const allResolvedView = rows.length === 0 && statusFilter === "needs_decision" && counts.resolved > 0;

  const clearFilters = () => {
    setTierFilter("all");
    setStatusFilter("all");
    setSearchQuery("");
  };

  const handleSelectClaim = (claimId: string) => {
    setSelectedClaimId(claimId);
    if (window.matchMedia("(max-width: 1023.98px)").matches) {
      requestAnimationFrame(() =>
        document.getElementById("claim-dossier")?.scrollIntoView({ block: "start" })
      );
    }
  };

  const handleRecordVerdict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem || verdictPending) return;
    const claimId = activeItem.bundle.claim.claimId;
    setVerdictPending(true);
    setActionError(null);
    setForbidden(null);
    try {
      await recordAuditorVerdict(claimId, verdictChoice, auditorNote);
      setVerdictFeedback(`${claimId} · ${VERDICT_LABELS[verdictChoice]} · logged. Status: Resolved.`);
      setResolvedFlash(claimId);
      setAuditorNote("");
      setTimeout(() => setVerdictFeedback(null), 3500);
    } catch (error) {
      if (isForbidden(error)) setForbidden({ action: "verdict", message: error.message });
      else setActionError(`Decision not recorded: ${errorMessage(error)}`);
    } finally {
      setVerdictPending(false);
    }
  };

  const handleDraftRationale = async () => {
    if (!activeItem) return;
    const claimId = activeItem.bundle.claim.claimId;
    setRationalePending(true);
    setActionError(null);
    try {
      const { draft } = await draftClarification(activeItem.bundle, "payer_determination", true);
      setAuditorNote(draft.memo);
      setRationaleDraft({ claimId, generationMode: draft.generationMode });
    } catch (error) {
      setActionError(`Rationale draft failed: ${errorMessage(error)}`);
    } finally {
      setRationalePending(false);
    }
  };

  const handleExportCsv = async () => {
    setExportPending(true);
    setActionError(null);
    setForbidden(null);
    try {
      const filename = await exportAuditCsv();
      setVerdictFeedback(`Audit trail exported · ${filename}`);
      setTimeout(() => setVerdictFeedback(null), 3500);
    } catch (error) {
      if (isForbidden(error)) setForbidden({ action: "export", message: error.message });
      else setActionError(`CSV export failed: ${errorMessage(error)}`);
    } finally {
      setExportPending(false);
    }
  };

  const decisionLabel = (status: AdjudicationVerdict) => {
    if (!activeItem) return VERDICT_LABELS[status];
    const claim = activeItem.bundle.claim;
    if (status === "ADJUSTED_TO_BASE_DRG") {
      return `Adjust to ${claim.baseDrgCode} (${usd(claim.baseTariffUsd)})`;
    }
    if (status === "APPROVED_BY_AUDITOR") {
      return `Approve as billed (${usd(claim.claimedTariffUsd)})`;
    }
    return "Request clinical addendum";
  };

  /** What the selected decision does to tariff, workflow status, and risk score. */
  const decisionEffect = (status: AdjudicationVerdict) => {
    if (!activeItem) return "";
    const { claim: billed } = activeItem.bundle;
    const score = activeClaim?.effectiveScore ?? activeItem.report.totalScore;
    if (status === "ADJUSTED_TO_BASE_DRG") {
      return `Lowers the tariff from ${usd(billed.claimedTariffUsd)} to base ${billed.baseDrgCode} (${usd(billed.baseTariffUsd)}), sets status to ${VERDICT_LABELS[status]}, and re-scores the risk on the adjusted claim.`;
    }
    if (status === "APPROVED_BY_AUDITOR") {
      return `Pays ${billed.drgCode} at ${usd(billed.claimedTariffUsd)} and sets status to ${VERDICT_LABELS[status]}. Billed codes and risk score ${score} stay as they are.`;
    }
    return `Sets status to ${VERDICT_LABELS[status]} and returns the query to the hospital. Billed codes, tariff, and risk score ${score} stay as they are.`;
  };

  const report = activeItem?.report;
  const claim = activeItem?.bundle.claim;

  return (
    <div className="space-y-6">
      <dl aria-label="Queue metrics" className="ws-sheet ws-stats" data-count="5">
        <div className="ws-stat">
          <dt>Claims in queue</dt>
          <dd>
            <AnimatedNumber value={totals.allTiers} />
          </dd>
        </div>
        <div className="ws-stat">
          <dt>Fast-track</dt>
          <dd style={{ color: "var(--tier-fast-fg)" }}>
            <AnimatedNumber value={totals.fastTrack} /> / {totals.allTiers}
          </dd>
        </div>
        <div className="ws-stat">
          <dt>Needs decision</dt>
          <dd>
            <AnimatedNumber value={totals.needsDecision} />
          </dd>
          <span className="ws-stat-note">Workflow status Pended</span>
        </div>
        <div className="ws-stat">
          <dt>High-risk tier</dt>
          <dd style={{ color: "var(--tier-crit-fg)" }}>
            <AnimatedNumber value={totals.payerReview} />
          </dd>
          <span className="ws-stat-note">
            Risk score {highRiskTier ? `${highRiskTier.shortLabel} ${highRiskTier.rangeLabel}` : ""}
          </span>
        </div>
        <div className="ws-stat">
          <dt>Tariff variance at risk</dt>
          <dd>
            <AnimatedNumber value={totalVarianceAtRisk} format="usd" durationMs={800} />
          </dd>
        </div>
      </dl>

      <section aria-labelledby="queue-heading" className="ws-sheet">
        <div className="ws-sheet-head">
          <div className="ws-sheet-title">
            <h2 id="queue-heading">Triage queue</h2>
            <span className="ws-resource tabular-nums" aria-live="polite">
              {rows.length} of {claims.length} · Claim
            </span>
          </div>
        </div>

        <div className="triage-toolbar">
          <div className="triage-filters">
            <SlidingTabs
              ariaLabel="Filter by risk tier"
              value={tierFilter}
              onChange={setTierFilter}
              options={TIER_OPTIONS.map((option) => ({
                id: option.id,
                label: (
                  <>
                    {option.tone ? <span className="seg-dot" data-tone={option.tone} aria-hidden="true" /> : null}
                    <span>{option.label}</span>
                    <span className="seg-count tabular-nums">{counts[TIER_COUNT_KEY[option.id]]}</span>
                  </>
                ),
              }))}
            />
            <SlidingTabs
              ariaLabel="Filter by workflow status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_OPTIONS.map((option) => ({
                id: option.id,
                label: (
                  <>
                    <span>{option.label}</span>
                    <span className="seg-count tabular-nums">{counts[STATUS_COUNT_KEY[option.id]]}</span>
                  </>
                ),
              }))}
            />
          </div>

          <div className="triage-search">
            <label htmlFor="auditor-search" className="sr-only">
              Search claims by ID, facility, or ICD-10 code
            </label>
            <Search className="triage-search-icon" aria-hidden="true" />
            <input
              id="auditor-search"
              type="search"
              placeholder="Claim ID, facility, or ICD-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="triage-search-input"
            />
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="ws-empty triage-empty" role="status">
            {allResolvedView ? (
              <>
                <ListChecks className="h-8 w-8" aria-hidden="true" style={{ color: "var(--tier-fast-fg)" }} />
                <div className="space-y-1">
                  <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
                    All claims in this view have been resolved
                  </h3>
                  <p className="text-xs">
                    {counts.resolved} resolved {counts.resolved === 1 ? "claim" : "claims"} match this tier and search.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => setStatusFilter("resolved")} className="soft-button">
                    Show resolved ({counts.resolved})
                  </button>
                  <button type="button" onClick={() => setStatusFilter("all")} className="ghost-button">
                    All statuses ({counts.allStatuses})
                  </button>
                </div>
              </>
            ) : (
              <>
                <FilterX className="h-8 w-8" aria-hidden="true" />
                <div className="space-y-1">
                  <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
                    No claims match
                  </h3>
                  <p className="text-xs">Nothing matches this tier, status, and search.</p>
                </div>
                <button type="button" onClick={clearFilters} className="soft-button">
                  Clear filters
                </button>
              </>
            )}
          </div>
        ) : (
          <table className="data-table triage-table">
            <caption className="sr-only">Claims awaiting adjudication. Select a claim to open its dossier.</caption>
            <thead>
              <tr>
                <th scope="col">Claim</th>
                <th scope="col">Facility</th>
                <th scope="col">ICD-10</th>
                <th scope="col">Admitted</th>
                <th scope="col" className="numeric">
                  Billed
                </th>
                <th scope="col">Risk</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const { item, claimId: id } = row;
                const selected = activeId === id;
                return (
                  <tr
                    key={id}
                    data-clickable="true"
                    data-selected={selected}
                    data-flash={resolvedFlash === id ? "resolved" : undefined}
                    onClick={() => handleSelectClaim(id)}
                  >
                    <th scope="row" className="cell-primary">
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectClaim(id);
                        }}
                        className="row-select font-mono-code"
                      >
                        {id}
                      </button>
                    </th>
                    <td data-label="Facility">{item.bundle.encounter.facilityName}</td>
                    <td data-label="ICD-10" className="font-mono-code text-xs">
                      {item.bundle.conditions.map((c) => c.icd10Code).join(" + ")}
                    </td>
                    <td data-label="Admitted" className="tabular-nums text-xs">
                      {item.bundle.encounter.period.start}
                    </td>
                    <td data-label="Billed" className="numeric font-mono-code font-semibold">
                      {usd(item.bundle.claim.claimedTariffUsd)}
                    </td>
                    <td data-label="Risk">
                      <span className="risk-cell">
                        <RiskTierBadge tier={row.tierMeta} />
                        <RiskMeter score={row.effectiveScore} tone={row.tierMeta.tone} />
                      </span>
                    </td>
                    <td data-label="Status">
                      <span className="status-chip" data-status={row.effectiveStatus}>
                        {row.effectiveStatus === "resolved" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <span className="status-chip-dot" aria-hidden="true" />
                        )}
                        {VERDICT_LABELS[item.verdict]}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {verdictFeedback ? (
        <div
          role="status"
          className="flex items-center gap-2 p-3.5 text-sm font-medium"
          style={{
            borderRadius: "var(--radius-sm)",
            backgroundColor: "var(--tier-fast-bg)",
            color: "var(--tier-fast-fg)",
          }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{verdictFeedback}</span>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-center gap-2 p-3.5 text-sm font-medium"
          style={{
            borderRadius: "var(--radius-sm)",
            backgroundColor: "var(--tier-crit-bg)",
            color: "var(--tier-crit-fg)",
          }}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      ) : null}

      {activeClaim && activeItem && report && claim ? (
        <>
          <div id="claim-dossier" className="grid scroll-mt-24 grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <section aria-labelledby="dossier-detail-heading" className="ws-sheet space-y-6 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                    {claim.claimId} · {activeItem.bundle.encounter.facilityName} ·{" "}
                    {activeItem.bundle.encounter.attendingClinician}
                  </p>
                  <h2 id="dossier-detail-heading" className="font-display mt-0.5 text-xl font-semibold">
                    {claim.drgTitle}
                  </h2>
                  <p className="font-mono-code mt-1 break-all text-xs" style={{ color: "var(--text-muted)" }}>
                    Patient token {report.patientPseudonymToken}
                  </p>
                </div>
                <Link
                  href={`/coder?claim=${claim.claimId}`}
                  className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold underline underline-offset-4 lg:min-h-0"
                  style={{ color: "var(--accent-primary)" }}
                >
                  <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                  Open in {workspaceTitle("/coder")}
                </Link>
              </div>

              <div>
                <div className="ws-sheet-title mb-2">
                  <h3>Claimed codes vs FHIR evidence</h3>
                  <span className="ws-resource">Condition · Observation · Procedure</span>
                </div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">ICD-10</th>
                      <th scope="col">Role</th>
                      <th scope="col">Description</th>
                      <th scope="col">Evidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeItem.bundle.conditions.map((c) => {
                      const checks = report.evidenceChecklist.filter((e) => e.icd10Code === c.icd10Code);
                      const met = checks.filter((e) => e.satisfied).length;
                      const tone = checks.length === 0 ? undefined : met === checks.length ? "fast" : "crit";
                      return (
                        <tr key={c.id}>
                          <th scope="row" className="cell-primary font-mono-code">
                            {c.icd10Code}
                          </th>
                          <td data-label="Role">{c.role === "primary" ? "Principal" : "Secondary"}</td>
                          <td data-label="Description" className="cell-muted">
                            {c.display}
                          </td>
                          <td data-label="Evidence">
                            <span className="ws-chip" data-tone={tone}>
                              {checks.length === 0 ? "No rubric" : `${met}/${checks.length} met`}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {report.evidenceChecklist.length > 0 ? (
                  <table className="data-table mt-4">
                    <caption className="sr-only">Substantiation checklist</caption>
                    <thead>
                      <tr>
                        <th scope="col">Requirement</th>
                        <th scope="col">ICD-10</th>
                        <th scope="col">Chart value</th>
                        <th scope="col">FHIR resource</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.evidenceChecklist.map((item) => (
                        <tr key={item.id}>
                          <th scope="row" className="cell-primary">
                            {item.requirementLabel}
                          </th>
                          <td data-label="ICD-10" className="font-mono-code text-xs">
                            {item.icd10Code}
                          </td>
                          <td data-label="Chart value" className="cell-muted text-xs">
                            {item.observedValueSummary}
                          </td>
                          <td data-label="FHIR resource" className="font-mono-code text-[11px]">
                            {item.fhirResourceRef}
                          </td>
                          <td data-label="Status">
                            <span className="ws-chip" data-tone={item.satisfied ? "fast" : "crit"}>
                              {item.satisfied ? "MET" : "MISSING"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}

                <blockquote
                  className="mt-4 border-l-2 pl-3 text-xs leading-relaxed"
                  style={{ borderColor: "var(--border-strong)", color: "var(--text-muted)" }}
                >
                  <span className="ws-resource block">Composition/{activeItem.bundle.composition.id}</span>
                  &ldquo;{activeItem.bundle.composition.clinicalNarrative}&rdquo;
                </blockquote>
              </div>

              <div>
                <div className="ws-sheet-title mb-2">
                  <GitCompareArrows className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                  <h3>Cross-facility encounters</h3>
                  <span className="ws-resource break-all">{report.patientPseudonymToken}</span>
                </div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Claim</th>
                      <th scope="col">Facility</th>
                      <th scope="col">Class</th>
                      <th scope="col">ICD-10</th>
                      <th scope="col">Stay</th>
                      <th scope="col">Conflict</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.crossClaimTimeline.map((entry) => {
                      const conflict = entry.conflictKind !== "NONE";
                      return (
                        <tr key={entry.claimId} data-row-tone={conflict ? "crit" : undefined}>
                          <th scope="row" className="cell-primary font-mono-code text-xs">
                            {entry.claimId}
                            <span className="block font-sans text-[11px] font-medium">
                              {entry.isCurrentClaim ? "This claim" : "Paid history"}
                            </span>
                          </th>
                          <td data-label="Facility">{entry.facilityName}</td>
                          <td data-label="Class" className="font-mono-code text-xs">
                            {entry.classCode}
                          </td>
                          <td data-label="ICD-10" className="font-mono-code text-xs">
                            {entry.primaryIcd10}
                          </td>
                          <td data-label="Stay" className="font-mono-code tabular-nums whitespace-nowrap text-xs">
                            {entry.startDate} to {entry.endDate}
                          </td>
                          <td data-label="Conflict" className="text-xs font-bold">
                            {CONFLICT_LABELS[entry.conflictKind]}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div>
                <div className="ws-sheet-title mb-2">
                  <Pill className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                  <h3>DUR alerts</h3>
                  <span className="ws-resource">MedicationRequest</span>
                </div>
                {report.durAlerts.length === 0 ? (
                  <p className="ws-empty">No DUR alerts on this claim&apos;s prescriptions.</p>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Medication</th>
                        <th scope="col">Category</th>
                        <th scope="col">Detail</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.durAlerts.map((alert) => (
                        <tr key={alert.id}>
                          <th scope="row" className="cell-primary">
                            {alert.medicationDisplay}
                          </th>
                          <td data-label="Category">
                            <span className="ws-chip" data-tone={alert.severity === "CRITICAL" ? "crit" : "warn"}>
                              {DUR_CATEGORY_LABELS[alert.category]}
                            </span>
                          </td>
                          <td data-label="Detail" className="cell-stack cell-muted text-xs">
                            {alert.detail}
                          </td>
                          <td data-label="Action" className="cell-stack text-xs font-semibold">
                            {alert.recommendedAction}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>

            <div className="space-y-6 lg:sticky lg:top-20 lg:col-span-4">
              <section aria-labelledby="focal-verdict-heading" className="focal-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="focal-eyebrow">{claim.claimId} · ACTIVE CLAIM</p>
                    <h2 id="focal-verdict-heading" className="mt-1 text-base font-bold">
                      {VERDICT_LABELS[activeItem.verdict]}
                    </h2>
                    <p className="focal-muted mt-0.5 text-xs">{activeClaim.tierMeta.gatekeeperAction}</p>
                  </div>
                  <div className="text-right">
                    <span className="focal-score block" data-tone={activeClaim.tierMeta.tone}>
                      {activeClaim.effectiveScore}
                    </span>
                    <span className="focal-eyebrow whitespace-nowrap">/ 100 RISK</span>
                  </div>
                </div>
                <div className="mt-3">
                  <RiskTierBadge tier={activeClaim.tierMeta} />
                </div>
                <dl className="focal-grid">
                  <div>
                    <dt>Billed</dt>
                    <dd>{usd(claim.claimedTariffUsd)}</dd>
                  </div>
                  <div>
                    <dt>Base {claim.baseDrgCode}</dt>
                    <dd>{usd(claim.baseTariffUsd)}</dd>
                  </div>
                  <div>
                    <dt>Variance</dt>
                    <dd data-tone={report.tariffVarianceUsd > 0 ? "crit" : "fast"}>
                      {report.tariffVarianceUsd > 0 ? `+${usd(report.tariffVarianceUsd)}` : "$0"}
                    </dd>
                  </div>
                </dl>
                <DossierStamp
                  satisfiedCount={report.evidenceChecklist.filter((e) => e.satisfied).length}
                  totalCriteriaCount={report.evidenceChecklist.length}
                  tariffVarianceUsd={report.tariffVarianceUsd}
                  rulesEvaluatedCount={report.rulesEvaluatedCount}
                />
                <p className="focal-muted mt-3 text-[11px]">Risk index 0-100, not fraud probability</p>
              </section>

              <form onSubmit={(e) => void handleRecordVerdict(e)} aria-labelledby="adjudication-heading" className="ws-sheet space-y-3">
                <h2 id="adjudication-heading" className="text-[15px] font-bold">
                  Adjudication
                </h2>
                <div>
                  <label htmlFor="verdict-select" className="mb-1 block text-xs font-semibold">
                    Decision
                  </label>
                  <select
                    id="verdict-select"
                    aria-describedby="verdict-effect"
                    value={verdictChoice}
                    onChange={(e) => {
                      if (isDecisionOption(e.target.value)) setVerdictChoice(e.target.value);
                    }}
                    className="min-h-[44px] w-full border px-3 py-2 text-xs font-semibold"
                    style={fieldStyle}
                  >
                    {DECISION_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {decisionLabel(option)}
                      </option>
                    ))}
                  </select>
                  <p id="verdict-effect" aria-live="polite" className="mt-1.5 text-[11px] leading-snug" style={{ color: "var(--text-muted)" }}>
                    {decisionEffect(verdictChoice)}
                  </p>
                </div>
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="auditor-note-input" className="block text-xs font-semibold">
                      Rationale
                    </label>
                    <span className="flex items-center gap-1.5">
                      {rationaleDraft && rationaleDraft.claimId === claim.claimId ? (
                        <span
                          className="ws-chip"
                          data-tone={rationaleDraft.generationMode === "deterministic-template" ? undefined : "accent"}
                        >
                          {rationaleDraft.generationMode}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        disabled={rationalePending}
                        onClick={() => void handleDraftRationale()}
                        className="dossier-transition inline-flex min-h-[44px] items-center gap-1 border px-2.5 py-1 text-[11px] font-bold lg:min-h-[32px]"
                        style={softButtonStyle}
                      >
                        {rationalePending ? (
                          <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        ) : null}
                        {rationalePending ? "Drafting..." : "Draft rationale"}
                      </button>
                    </span>
                  </div>
                  <div className="ai-field" data-pending={rationalePending}>
                    <textarea
                      id="auditor-note-input"
                      rows={4}
                      maxLength={500}
                      value={auditorNote}
                      aria-busy={rationalePending}
                      onChange={(e) => setAuditorNote(e.target.value)}
                      className="w-full border px-3 py-2 text-xs leading-relaxed"
                      style={fieldStyle}
                    />
                    {rationalePending ? <span className="ai-shimmer" aria-hidden="true" /> : null}
                  </div>
                  <div className="mt-1.5">
                    <GeminiStatus />
                  </div>
                </div>
                {forbidden?.action === "verdict" ? (
                  <PermissionNotice
                    message={forbidden.message}
                    requiredRole="PA"
                    onSwitched={() => setForbidden(null)}
                  />
                ) : null}
                {!isPayer && forbidden?.action !== "verdict" ? (
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Acting as HC · {OPERATORS.HC.title}. Tier 2 decisions require PA · {OPERATORS.PA.title}.
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={verdictPending}
                  className="dossier-transition inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-5 py-2 text-xs font-bold"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    backgroundColor: "var(--accent-primary)",
                    color: "var(--accent-on-primary)",
                  }}
                >
                  {verdictPending ? (
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : null}
                  {verdictPending ? "Recording..." : "Record decision"}
                </button>
              </form>
            </div>
          </div>

          <EvidenceGraph key={claim.claimId} bundle={activeItem.bundle} report={report} />

        </>
      ) : null}

      <section aria-labelledby="decision-log-heading" className="ws-sheet">
        <div className="ws-sheet-head">
          <div className="ws-sheet-title">
            <h2 id="decision-log-heading">Decision log</h2>
            <span className="ws-resource tabular-nums">
              {Math.min(decisionLog.length, 8)} of {decisionLog.length} · append-only
            </span>
          </div>
          <button
            type="button"
            disabled={exportPending}
            onClick={() => void handleExportCsv()}
            className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 py-1.5 text-xs font-bold lg:min-h-[40px]"
            style={softButtonStyle}
          >
            {exportPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {exportPending ? "Exporting..." : "Export audit CSV"}
          </button>
        </div>
        {forbidden?.action === "export" ? (
          <div className="mb-4">
            <PermissionNotice
              message={forbidden.message}
              requiredRole="PA"
              onSwitched={() => setForbidden(null)}
            />
          </div>
        ) : null}
        {decisionLog.length === 0 ? (
          <p className="ws-empty">No decisions recorded since the last reset.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Time (UTC)</th>
                <th scope="col">Claim</th>
                <th scope="col">Actor</th>
                <th scope="col">Decision</th>
                <th scope="col">Rationale</th>
              </tr>
            </thead>
            <tbody>
              {decisionLog.slice(0, 8).map((entry) => (
                <tr key={`${entry.id}-${entry.claimId}-${entry.timestampIso}`}>
                  <th scope="row" className="cell-primary font-mono-code tabular-nums whitespace-nowrap text-xs">
                    {formatLogTime(entry.timestampIso)}
                  </th>
                  <td data-label="Claim" className="font-mono-code whitespace-nowrap text-xs font-bold">
                    {entry.claimId}
                  </td>
                  <td data-label="Actor" className="whitespace-nowrap text-xs">
                    {entry.actorName}
                  </td>
                  <td data-label="Decision" className="text-xs font-semibold">
                    {VERDICT_LABELS[entry.verdict]}
                  </td>
                  <td data-label="Rationale" className="cell-stack cell-muted text-xs">
                    {entry.note}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
