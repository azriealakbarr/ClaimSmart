"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  FilterX,
  GitCompareArrows,
  LockKeyhole,
  Pill,
  Search,
  Stethoscope,
} from "lucide-react";
import { WorkspaceSkeleton } from "@/components/shell/workspace-skeleton";
import { DossierStamp, FhirRefTag, RiskTierBadge } from "@/components/ui/risk-badge";
import { OPERATORS } from "@/lib/demo/operators";
import { useSandbox, VERDICT_LABELS, type AuditVerdictStatus } from "@/lib/demo/store";
import type { DurAlertItem } from "@/lib/engine/dur-engine";
import { RISK_TIERS, type RiskTierCode } from "@/lib/engine/risk-tiers";
import { workspaceTitle } from "@/lib/nav";

type QueueFilter = "ALL" | RiskTierCode;

const DUR_CATEGORY_LABELS: Record<DurAlertItem["category"], string> = {
  DUPLICATE_THERAPY: "Therapeutic duplication",
  DRUG_INTERACTION: "Drug interaction",
  QUOTA_EXCEEDED: "Quantity or dose limit",
  INDICATION_MISMATCH: "Missing indication",
};

const DECISION_OPTIONS: readonly AuditVerdictStatus[] = [
  "ADJUSTED_TO_BASE_DRG",
  "ADDENDUM_REQUESTED",
  "APPROVED_BY_AUDITOR",
];

function isDecisionOption(value: string): value is AuditVerdictStatus {
  return DECISION_OPTIONS.some((option) => option === value);
}

function formatLogTime(iso: string): string {
  return `${iso.slice(5, 10)} ${iso.slice(11, 16)}`;
}

export function AuditorWorkspace() {
  const searchParams = useSearchParams();
  const { isHydrated, items, decisionLog, recordAuditorVerdict, activeRole, setActiveRole } =
    useSandbox();
  const [filter, setFilter] = useState<QueueFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedClaimId, setSelectedClaimId] = useState<string>(
    () => searchParams.get("claim") ?? "CLM-2026-0109"
  );
  const [verdictChoice, setVerdictChoice] = useState<AuditVerdictStatus>("ADJUSTED_TO_BASE_DRG");
  const [auditorNote, setAuditorNote] = useState<string>("");
  const [verdictFeedback, setVerdictFeedback] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "ALL" && item.report.tier.code !== filter) return false;
      if (!q) return true;
      return (
        item.bundle.claim.claimId.toLowerCase().includes(q) ||
        item.bundle.encounter.facilityName.toLowerCase().includes(q) ||
        item.bundle.conditions.some(
          (c) => c.icd10Code.toLowerCase().includes(q) || c.display.toLowerCase().includes(q)
        )
      );
    });
  }, [items, filter, searchQuery]);

  const activeItem = useMemo(() => {
    return (
      filteredItems.find((i) => i.bundle.claim.claimId === selectedClaimId) ??
      filteredItems[0] ??
      null
    );
  }, [filteredItems, selectedClaimId]);

  if (!isHydrated) {
    return <WorkspaceSkeleton label="Loading queue" />;
  }

  const tierCount = (code: RiskTierCode) =>
    items.filter((i) => i.report.tier.code === code).length;
  const fastTrackCount = tierCount("FAST_TRACK");
  const payerReviewCount = tierCount("TIER_2_AUDITOR_FLAG");
  const totalVarianceAtRisk = items.reduce((sum, i) => sum + i.report.tariffVarianceUsd, 0);
  const canDecide = activeRole === "PA";

  const handleRecordVerdict = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem || !canDecide) return;
    recordAuditorVerdict(activeItem.bundle.claim.claimId, verdictChoice, auditorNote);
    setVerdictFeedback(
      `${activeItem.bundle.claim.claimId} · ${VERDICT_LABELS[verdictChoice]} · logged.`
    );
    setAuditorNote("");
    setTimeout(() => setVerdictFeedback(null), 3500);
  };

  const decisionLabel = (status: AuditVerdictStatus) => {
    if (!activeItem) return VERDICT_LABELS[status];
    const claim = activeItem.bundle.claim;
    if (status === "ADJUSTED_TO_BASE_DRG") {
      return `Adjust to ${claim.baseDrgCode} ($${claim.baseTariffUsd.toLocaleString("en-US")})`;
    }
    if (status === "APPROVED_BY_AUDITOR") {
      return `Approve as billed ($${claim.claimedTariffUsd.toLocaleString("en-US")})`;
    }
    return "Request clinical addendum";
  };

  const metricCardStyle = {
    borderRadius: "var(--radius-md)",
    borderColor: "var(--border-subtle)",
    backgroundColor: "var(--bg-surface)",
  } as const;

  return (
    <div className="space-y-6">
      <section aria-label="Queue metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="border p-4" style={metricCardStyle}>
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Claims in queue
          </span>
          <p className="tabular-nums mt-1 text-2xl font-extrabold">{items.length}</p>
        </div>
        <div className="border p-4" style={metricCardStyle}>
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Fast-track
          </span>
          <p className="tabular-nums mt-1 text-2xl font-extrabold" style={{ color: "var(--tier-fast-fg)" }}>
            {fastTrackCount} / {items.length}
          </p>
        </div>
        <div className="border p-4" style={metricCardStyle}>
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Payer review
          </span>
          <p className="tabular-nums mt-1 text-2xl font-extrabold" style={{ color: "var(--tier-crit-fg)" }}>
            {payerReviewCount}
          </p>
        </div>
        <div className="border p-4" style={metricCardStyle}>
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Tariff variance at risk
          </span>
          <p className="tabular-nums mt-1 text-2xl font-extrabold">
            ${totalVarianceAtRisk.toLocaleString("en-US")}
          </p>
        </div>
      </section>

      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by risk tier">
          {(
            [
              { id: "ALL", label: "All", count: items.length },
              ...[...RISK_TIERS].reverse().map((tier) => ({
                id: tier.code,
                label: `${tier.shortLabel} ${tier.rangeLabel}`,
                count: tierCount(tier.code),
              })),
            ] satisfies { id: QueueFilter; label: string; count: number }[]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(tab.id)}
                className="dossier-transition inline-flex min-h-[44px] items-center gap-2 border px-3 py-1.5 text-xs font-bold lg:min-h-[40px]"
                style={{
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface)",
                  borderColor: active ? "var(--accent-primary)" : "var(--border-subtle)",
                  color: active ? "var(--accent-on-soft)" : "var(--text-primary)",
                }}
              >
                <span>{tab.label}</span>
                <span className="tabular-nums font-mono-code" style={{ color: active ? "inherit" : "var(--text-muted)" }}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative md:w-72">
          <label htmlFor="auditor-search" className="sr-only">
            Search claims by ID, facility, or ICD-10 code
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
            aria-hidden="true"
          />
          <input
            id="auditor-search"
            type="search"
            placeholder="Claim ID, facility, or ICD-10"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-[44px] w-full border py-1.5 pl-9 pr-3 text-xs font-medium lg:min-h-[40px]"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: "var(--border-strong)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
            }}
          />
        </div>
      </div>

      {verdictFeedback ? (
        <div
          role="status"
          className="flex items-center gap-2 border p-3.5 text-sm font-medium"
          style={{
            borderRadius: "var(--radius-sm)",
            backgroundColor: "var(--tier-fast-bg)",
            color: "var(--tier-fast-fg)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{verdictFeedback}</span>
        </div>
      ) : null}

      {filteredItems.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center gap-3 border p-10 text-center"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <FilterX className="h-8 w-8" style={{ color: "var(--text-muted)" }} aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-base font-bold">No claims match</h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Nothing in this tier matches the search.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFilter("ALL");
              setSearchQuery("");
            }}
            className="dossier-transition min-h-[44px] border px-4 py-1.5 text-xs font-bold"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: "var(--accent-primary)",
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent-on-soft)",
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left 4 cols: claim queue */}
          <ul className="space-y-2.5 lg:col-span-4" aria-label="Claim queue">
            {filteredItems.map((item) => {
              const selected = activeItem?.bundle.claim.claimId === item.bundle.claim.claimId;
              return (
                <li key={item.bundle.claim.claimId}>
                  <button
                    type="button"
                    onClick={() => setSelectedClaimId(item.bundle.claim.claimId)}
                    aria-pressed={selected}
                    className="dossier-transition flex w-full flex-col gap-2 border p-4 text-left"
                    style={{
                      borderRadius: "var(--radius-md)",
                      borderColor: selected ? "var(--accent-primary)" : "var(--border-subtle)",
                      backgroundColor: selected ? "var(--accent-soft)" : "var(--bg-surface)",
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-code text-xs font-bold">
                        {item.bundle.claim.claimId}
                      </span>
                      <RiskTierBadge tier={item.report.tier} score={item.report.totalScore} />
                    </div>
                    <div>
                      <p className="text-sm font-bold">{item.bundle.encounter.facilityName}</p>
                      <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                        {item.bundle.conditions.map((c) => c.icd10Code).join(" + ")} ·{" "}
                        {item.bundle.encounter.period.start}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="tabular-nums font-bold">
                        ${item.bundle.claim.claimedTariffUsd.toLocaleString("en-US")}
                      </span>
                      <span className="font-mono-code text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {VERDICT_LABELS[item.verdict]}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Right 8 cols: claim dossier, timeline, decision */}
          {activeItem ? (
            <div className="space-y-6 lg:col-span-8">
              <section
                aria-labelledby="dossier-detail-heading"
                className="space-y-5 border p-5 sm:p-6"
                style={{
                  borderRadius: "var(--radius-md)",
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--border-subtle)" }}>
                  <div className="min-w-0">
                    <p className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                      {activeItem.bundle.claim.claimId} · {activeItem.bundle.encounter.facilityName} ·{" "}
                      {activeItem.bundle.encounter.attendingClinician}
                    </p>
                    <h2 id="dossier-detail-heading" className="font-serif-editorial mt-0.5 text-xl font-semibold">
                      {activeItem.bundle.claim.drgTitle}
                    </h2>
                    <p className="font-mono-code mt-1 break-all text-xs" style={{ color: "var(--text-muted)" }}>
                      Patient token {activeItem.report.patientPseudonymToken}
                    </p>
                  </div>
                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <RiskTierBadge tier={activeItem.report.tier} score={activeItem.report.totalScore} />
                    <p className="font-mono-code text-xs font-semibold">
                      Status · {VERDICT_LABELS[activeItem.verdict]}
                    </p>
                    <Link
                      href={`/coder?claim=${activeItem.bundle.claim.claimId}`}
                      className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold underline underline-offset-4 lg:min-h-0"
                      style={{ color: "var(--accent-primary)" }}
                    >
                      <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                      Open in {workspaceTitle("/coder")}
                    </Link>
                  </div>
                </div>

                <DossierStamp
                  satisfiedCount={activeItem.report.evidenceChecklist.filter((e) => e.satisfied).length}
                  totalCriteriaCount={activeItem.report.evidenceChecklist.length}
                  tariffVarianceUsd={activeItem.report.tariffVarianceUsd}
                  rulesEvaluatedCount={activeItem.report.rulesEvaluatedCount}
                />

                {/* Billed vs chart evidence */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div
                    className="border p-4"
                    style={{
                      borderRadius: "var(--radius-sm)",
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <h3 className="font-mono-code text-xs font-bold uppercase" style={{ color: "var(--text-muted)" }}>
                      Billed
                    </h3>
                    <p className="tabular-nums mt-1 text-lg font-extrabold">
                      ${activeItem.bundle.claim.claimedTariffUsd.toLocaleString("en-US")}{" "}
                      <span className="font-mono-code text-xs font-normal">
                        ({activeItem.bundle.claim.drgCode})
                      </span>
                    </p>
                    <ul className="mt-2.5 space-y-1.5 text-xs">
                      {activeItem.bundle.conditions.map((c) => (
                        <li key={c.id}>
                          <strong className="font-mono-code">{c.icd10Code}</strong>{" "}
                          ({c.role === "primary" ? "principal" : "secondary"}): {c.display}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div
                    className="border p-4"
                    style={{
                      borderRadius: "var(--radius-sm)",
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <h3 className="font-mono-code text-xs font-bold uppercase" style={{ color: "var(--text-muted)" }}>
                      Chart evidence
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                      &ldquo;{activeItem.bundle.composition.clinicalNarrative}&rdquo;
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {activeItem.bundle.observations.map((o) => (
                        <span
                          key={o.id}
                          className="font-mono-code tabular-nums border px-2 py-0.5 text-[11px]"
                          style={{
                            borderRadius: "var(--radius-xs)",
                            borderColor: "var(--border-subtle)",
                            backgroundColor: "var(--bg-surface)",
                          }}
                        >
                          {o.code}: {o.valueNumber} {o.unit}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Cross-facility encounters for the same pseudonym token */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <GitCompareArrows className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                    <h3 className="text-sm font-bold">Cross-facility encounters</h3>
                    <span className="font-mono-code break-all text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {activeItem.report.patientPseudonymToken}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {activeItem.report.crossClaimTimeline.map((entry) => {
                      const conflict = entry.conflictKind !== "NONE";
                      return (
                        <li
                          key={entry.claimId}
                          className="flex flex-wrap items-center justify-between gap-2 border px-3.5 py-2.5 text-xs"
                          style={{
                            borderRadius: "var(--radius-sm)",
                            borderColor: conflict ? "var(--tier-crit-fg)" : "var(--border-subtle)",
                            backgroundColor: conflict ? "var(--tier-crit-bg)" : "var(--bg-canvas)",
                            color: conflict ? "var(--tier-crit-fg)" : "var(--text-primary)",
                          }}
                        >
                          <div>
                            <span className="font-mono-code font-bold">{entry.claimId}</span> ·{" "}
                            <strong>{entry.facilityName}</strong> ({entry.classCode}, {entry.primaryIcd10}) ·{" "}
                            {entry.isCurrentClaim ? "This claim" : "Paid history"}
                          </div>
                          <div className="font-mono-code tabular-nums font-bold">
                            {entry.startDate} to {entry.endDate}
                            {entry.conflictKind === "INPATIENT_OVERLAP" ? " · Overlap" : ""}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {activeItem.report.durAlerts.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Pill className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                      <h3 className="text-sm font-bold">DUR alerts</h3>
                    </div>
                    {activeItem.report.durAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="border p-3 text-xs"
                        style={{
                          borderRadius: "var(--radius-sm)",
                          borderColor: "var(--border-subtle)",
                          backgroundColor: "var(--bg-canvas)",
                        }}
                      >
                        <p className="font-bold">
                          {DUR_CATEGORY_LABELS[alert.category]} · {alert.medicationDisplay}
                        </p>
                        <p className="mt-1" style={{ color: "var(--text-muted)" }}>
                          {alert.detail}
                        </p>
                        <p className="mt-1 font-semibold">Action: {alert.recommendedAction}</p>
                      </div>
                    ))}
                  </div>
                ) : null}

                {activeItem.report.findings.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold">Evidence trail</h3>
                    {activeItem.report.findings.map((finding) => (
                      <div
                        key={finding.id}
                        className="border p-3 text-xs"
                        style={{
                          borderRadius: "var(--radius-sm)",
                          borderColor: "var(--border-subtle)",
                          backgroundColor: "var(--bg-canvas)",
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold">{finding.title}</span>
                          <span className="font-mono-code shrink-0 font-bold">+{finding.scoreContribution} pts</span>
                        </div>
                        <p className="mt-1" style={{ color: "var(--text-muted)" }}>
                          {finding.explanation}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {finding.fhirReferences.map((ref) => (
                            <FhirRefTag key={ref} reference={ref} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Adjudication decision (PA only) */}
                <form
                  onSubmit={handleRecordVerdict}
                  aria-labelledby="adjudication-heading"
                  className="space-y-3 border-t pt-4"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <h3 id="adjudication-heading" className="text-sm font-bold">
                    Adjudication
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="verdict-select" className="mb-1 block text-xs font-semibold">
                        Decision
                      </label>
                      <select
                        id="verdict-select"
                        value={verdictChoice}
                        onChange={(e) => {
                          if (isDecisionOption(e.target.value)) setVerdictChoice(e.target.value);
                        }}
                        className="min-h-[44px] w-full border px-3 py-2 text-xs font-semibold"
                        style={{
                          borderRadius: "var(--radius-sm)",
                          borderColor: "var(--border-strong)",
                          backgroundColor: "var(--bg-canvas)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {DECISION_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {decisionLabel(option)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="auditor-note-input" className="mb-1 block text-xs font-semibold">
                        Rationale
                      </label>
                      <input
                        id="auditor-note-input"
                        type="text"
                        value={auditorNote}
                        onChange={(e) => setAuditorNote(e.target.value)}
                        className="min-h-[44px] w-full border px-3 py-2 text-xs"
                        style={{
                          borderRadius: "var(--radius-sm)",
                          borderColor: "var(--border-strong)",
                          backgroundColor: "var(--bg-canvas)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>
                  </div>
                  {canDecide ? (
                    <button
                      type="submit"
                      className="dossier-transition inline-flex min-h-[44px] items-center justify-center px-5 py-2 text-xs font-bold"
                      style={{
                        borderRadius: "var(--radius-sm)",
                        backgroundColor: "var(--accent-primary)",
                        color: "var(--accent-on-primary)",
                      }}
                    >
                      Record decision
                    </button>
                  ) : (
                    <div
                      className="flex flex-wrap items-center justify-between gap-3 border p-3 text-xs"
                      style={{
                        borderRadius: "var(--radius-sm)",
                        borderColor: "var(--border-strong)",
                        backgroundColor: "var(--bg-subtle)",
                      }}
                    >
                      <p className="flex items-center gap-2 font-semibold">
                        <LockKeyhole className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Decisions are limited to PA · {OPERATORS.PA.title}.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveRole("PA")}
                        className="dossier-transition inline-flex min-h-[44px] items-center border px-3.5 text-xs font-bold"
                        style={{
                          borderRadius: "var(--radius-sm)",
                          borderColor: "var(--accent-primary)",
                          backgroundColor: "var(--accent-soft)",
                          color: "var(--accent-on-soft)",
                        }}
                      >
                        Switch to PA · {OPERATORS.PA.title}
                      </button>
                    </div>
                  )}
                </form>
              </section>

              {/* Decision log */}
              <section
                aria-labelledby="decision-log-heading"
                className="border p-5"
                style={{
                  borderRadius: "var(--radius-md)",
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <h2 id="decision-log-heading" className="text-sm font-bold">
                  Decision log <span className="tabular-nums" style={{ color: "var(--text-muted)" }}>({decisionLog.length})</span>
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead>
                      <tr className="border-b" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
                        <th scope="col" className="py-2 pr-3 font-semibold">Time (UTC)</th>
                        <th scope="col" className="py-2 pr-3 font-semibold">Claim</th>
                        <th scope="col" className="py-2 pr-3 font-semibold">Actor</th>
                        <th scope="col" className="py-2 pr-3 font-semibold">Decision</th>
                        <th scope="col" className="py-2 font-semibold">Rationale</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                      {decisionLog.slice(0, 8).map((entry) => (
                        <tr key={entry.id}>
                          <td className="font-mono-code tabular-nums whitespace-nowrap py-2.5 pr-3">
                            {formatLogTime(entry.timestampIso)}
                          </td>
                          <td className="font-mono-code whitespace-nowrap py-2.5 pr-3 font-bold">{entry.claimId}</td>
                          <td className="whitespace-nowrap py-2.5 pr-3">{entry.actorLabel}</td>
                          <td className="py-2.5 pr-3 font-semibold">{VERDICT_LABELS[entry.verdict]}</td>
                          <td className="py-2.5" style={{ color: "var(--text-muted)" }}>
                            {entry.note}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
