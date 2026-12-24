"use client";

import Link from "next/link";
import React, { useMemo, useState } from "react";
import { CheckCircle2, FilterX, GitCompareArrows, Pill, Search } from "lucide-react";
import { SimulatedSandboxBadge } from "@/components/shell/site-header";
import { DossierStamp, FhirRefTag, RiskTierBadge } from "@/components/ui/risk-badge";
import { useSandbox, type AuditVerdictStatus } from "@/lib/demo/store";

type QueueFilter = "ALL" | "FLAGGED" | "WARNING" | "FAST_TRACK";

export default function AuditorPage() {
  const { isHydrated, items, decisionLog, recordAuditorVerdict } = useSandbox();
  const [filter, setFilter] = useState<QueueFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedClaimId, setSelectedClaimId] = useState<string>("CLM-2026-0109");
  const [verdictChoice, setVerdictChoice] = useState<AuditVerdictStatus>("ADJUSTED_TO_BASE_DRG");
  const [auditorNote, setAuditorNote] = useState<string>("");
  const [verdictFeedback, setVerdictFeedback] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesTier =
        filter === "ALL" ||
        (filter === "FLAGGED" && item.report.tier.code === "TIER_2_AUDITOR_FLAG") ||
        (filter === "WARNING" && item.report.tier.code === "TIER_1_CODER_WARNING") ||
        (filter === "FAST_TRACK" && item.report.tier.code === "FAST_TRACK");

      if (!matchesTier) return false;

      const q = searchQuery.trim().toLowerCase();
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
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6" aria-busy="true">
        <div
          className="h-80 animate-pulse border p-6"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface)",
          }}
        />
      </div>
    );
  }

  const fastTrackCount = items.filter((i) => i.report.tier.code === "FAST_TRACK").length;
  const flaggedCount = items.filter((i) => i.report.tier.code === "TIER_2_AUDITOR_FLAG").length;
  const totalVarianceAtRisk = items.reduce((sum, i) => sum + i.report.tariffVarianceUsd, 0);

  const handleRecordVerdict = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;
    recordAuditorVerdict(activeItem.bundle.claim.claimId, verdictChoice, auditorNote);
    setVerdictFeedback(
      `Recorded ${verdictChoice} on ${activeItem.bundle.claim.claimId} in the immutable decision ledger.`
    );
    setAuditorNote("");
    setTimeout(() => setVerdictFeedback(null), 3500);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b pb-5 lg:flex-row lg:items-end" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="font-mono-code px-2 py-0.5 text-xs font-bold"
              style={{
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent-on-soft)",
                borderRadius: "var(--radius-xs)",
              }}
            >
              ROLE: PA · TIER 2 PAYER ADJUDICATION COCKPIT
            </span>
            <SimulatedSandboxBadge />
          </div>
          <h1 className="font-serif-editorial text-3xl font-semibold">
            Payer Claim Triage &amp; Cross-Facility Audit Cockpit
          </h1>
          <p className="max-w-3xl text-sm" style={{ color: "var(--text-muted)" }}>
            Low-risk claims (&lt; 20) route directly via straight-through processing. Inspect
            escalated high-risk claims with side-by-side FHIR clinical evidence diffs and
            pseudonymized cross-facility overlap timelines.
          </p>
        </div>

        <Link
          href={activeItem ? `/coder?claim=${activeItem.bundle.claim.claimId}` : "/coder"}
          className="dossier-transition inline-flex min-h-[42px] items-center justify-center border px-4 py-2 text-xs font-bold"
          style={{
            borderRadius: "var(--radius-sm)",
            borderColor: "var(--border-strong)",
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-primary)",
          }}
        >
          Open Selected Claim in Tier 1 Coder
        </Link>
      </div>

      {/* Live Computed Sandbox Queue Metrics */}
      <section aria-label="Sandbox queue metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          className="border p-4"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Sandbox Claims Evaluated
          </span>
          <p className="tabular-nums mt-1 text-2xl font-extrabold">{items.length}</p>
        </div>
        <div
          className="border p-4"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Fast-Track (&lt; 20)
          </span>
          <p className="tabular-nums mt-1 text-2xl font-extrabold" style={{ color: "var(--tier-fast-fg)" }}>
            {fastTrackCount} / {items.length}
          </p>
        </div>
        <div
          className="border p-4"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Flagged High-Risk (&gt;= 60)
          </span>
          <p className="tabular-nums mt-1 text-2xl font-extrabold" style={{ color: "var(--tier-crit-fg)" }}>
            {flaggedCount}
          </p>
        </div>
        <div
          className="border p-4"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Upcoding Variance Identified
          </span>
          <p className="tabular-nums mt-1 text-2xl font-extrabold">
            ${totalVarianceAtRisk.toLocaleString("en-US")}
          </p>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter claims by risk tier">
          {(
            [
              { id: "ALL", label: `All (${items.length})` },
              { id: "FLAGGED", label: `Flagged >= 60 (${flaggedCount})` },
              {
                id: "WARNING",
                label: `Warning 20-59 (${items.filter((i) => i.report.tier.code === "TIER_1_CODER_WARNING").length})`,
              },
              { id: "FAST_TRACK", label: `Fast-Track < 20 (${fastTrackCount})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(tab.id)}
                className="dossier-transition min-h-[40px] border px-3 py-1.5 text-xs font-bold"
                style={{
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface)",
                  borderColor: active ? "var(--accent-primary)" : "var(--border-subtle)",
                  color: active ? "var(--accent-on-soft)" : "var(--text-primary)",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative sm:w-72">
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
            placeholder="Search Claim ID, facility, ICD-10..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-[40px] w-full border pl-9 pr-3 py-1.5 text-xs font-medium"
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

      {/* Empty Filter State */}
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
            <h2 className="text-base font-bold">No claims match the active filter</h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Reset the tier filter or clear your search query to inspect the sandbox queue.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFilter("ALL");
              setSearchQuery("");
            }}
            className="dossier-transition min-h-[40px] border px-4 py-1.5 text-xs font-bold"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: "var(--accent-primary)",
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent-on-soft)",
            }}
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left 4 Cols: Triage Queue List */}
          <div className="space-y-2.5 lg:col-span-4" role="list" aria-label="Payer claim queue">
            {filteredItems.map((item) => {
              const selected = activeItem?.bundle.claim.claimId === item.bundle.claim.claimId;
              return (
                <button
                  key={item.bundle.claim.claimId}
                  type="button"
                  onClick={() => setSelectedClaimId(item.bundle.claim.claimId)}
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
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="tabular-nums font-bold">
                      ${item.bundle.claim.claimedTariffUsd.toLocaleString("en-US")}
                    </span>
                    <span className="font-mono-code text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {item.verdict.replaceAll("_", " ")}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right 8 Cols: Selected Claim Dossier & Timeline */}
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
                  <div>
                    <p className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                      {activeItem.bundle.claim.claimId} · {activeItem.bundle.encounter.facilityName} ·{" "}
                      {activeItem.bundle.encounter.attendingClinician}
                    </p>
                    <h2 id="dossier-detail-heading" className="mt-0.5 text-xl font-bold">
                      {activeItem.bundle.claim.drgTitle}
                    </h2>
                    <p className="font-mono-code mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
                      Pseudonymized Patient Index: {activeItem.report.patientPseudonymToken}
                    </p>
                  </div>
                  <div className="text-right">
                    <RiskTierBadge
                      tier={activeItem.report.tier}
                      score={activeItem.report.totalScore}
                    />
                    <p className="font-mono-code mt-1 text-xs font-semibold">
                      Status: {activeItem.verdict.replaceAll("_", " ")}
                    </p>
                  </div>
                </div>

                <DossierStamp
                  satisfiedCount={
                    activeItem.report.evidenceChecklist.filter((e) => e.satisfied).length
                  }
                  totalCriteriaCount={activeItem.report.evidenceChecklist.length}
                  tariffVarianceUsd={activeItem.report.tariffVarianceUsd}
                  rulesEvaluatedCount={activeItem.report.rulesEvaluatedCount}
                />

                {/* Side-by-Side Claimed Billing vs Clinical Reality */}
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
                      As Billed on Claim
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
                          <strong className="font-mono-code">{c.icd10Code}</strong> ({c.role}):{" "}
                          {c.display}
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
                      FHIR Clinical Narrative &amp; Vitals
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

                {/* Cross-Claim Facility Timeline */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <GitCompareArrows className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                    <h3 className="text-sm font-bold">
                      Cross-Facility Encounter Timeline ({activeItem.report.patientPseudonymToken})
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {activeItem.report.crossClaimTimeline.map((entry) => (
                      <div
                        key={entry.claimId}
                        className="flex flex-wrap items-center justify-between gap-2 border px-3.5 py-2.5 text-xs"
                        style={{
                          borderRadius: "var(--radius-sm)",
                          borderColor:
                            entry.conflictKind !== "NONE"
                              ? "var(--tier-crit-fg)"
                              : "var(--border-subtle)",
                          backgroundColor:
                            entry.conflictKind !== "NONE"
                              ? "var(--tier-crit-bg)"
                              : "var(--bg-canvas)",
                          color:
                            entry.conflictKind !== "NONE"
                              ? "var(--tier-crit-fg)"
                              : "var(--text-primary)",
                        }}
                      >
                        <div>
                          <span className="font-mono-code font-bold">{entry.claimId}</span> ·{" "}
                          <strong>{entry.facilityName}</strong> ({entry.classCode}, {entry.primaryIcd10})
                          {entry.isCurrentClaim ? " [Current Submission]" : " [Historical Ledger]"}
                        </div>
                        <div className="font-mono-code tabular-nums font-bold">
                          {entry.startDate} to {entry.endDate}
                          {entry.conflictKind === "INPATIENT_OVERLAP" ? " · OVERLAP CONFLICT" : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* DUR Alerts + Detailed Findings */}
                {activeItem.report.durAlerts.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Pill className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                      <h3 className="text-sm font-bold">Point-of-Care DUR Alerts</h3>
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
                          [{alert.category}] {alert.medicationDisplay}
                        </p>
                        <p className="mt-1" style={{ color: "var(--text-muted)" }}>
                          {alert.detail}
                        </p>
                        <p className="mt-1 font-semibold">Recommendation: {alert.recommendedAction}</p>
                      </div>
                    ))}
                  </div>
                ) : null}

                {activeItem.report.findings.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold">Complete FHIR Evidence Trail</h3>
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
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">{finding.title}</span>
                          <span className="font-mono-code font-bold">+{finding.scoreContribution} pts</span>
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

                {/* Adjudication Verdict Form */}
                <form
                  onSubmit={handleRecordVerdict}
                  className="space-y-3 border-t pt-4"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <h3 className="text-sm font-bold">Record Tier 2 Adjudication Decision</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="verdict-select" className="mb-1 block text-xs font-semibold">
                        Adjudication Outcome
                      </label>
                      <select
                        id="verdict-select"
                        value={verdictChoice}
                        onChange={(e) => setVerdictChoice(e.target.value as AuditVerdictStatus)}
                        className="min-h-[42px] w-full border px-3 py-2 text-xs font-semibold"
                        style={{
                          borderRadius: "var(--radius-sm)",
                          borderColor: "var(--border-strong)",
                          backgroundColor: "var(--bg-canvas)",
                          color: "var(--text-primary)",
                        }}
                      >
                        <option value="ADJUSTED_TO_BASE_DRG">
                          Adjust Payout to Substantiated Base DRG (${activeItem.bundle.claim.baseTariffUsd})
                        </option>
                        <option value="ADDENDUM_REQUESTED">
                          Return to Hospital for Clinical Addendum (Right of Rebuttal)
                        </option>
                        <option value="APPROVED_BY_AUDITOR">
                          Approve As Billed (Override Anomaly Flag)
                        </option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="auditor-note-input" className="mb-1 block text-xs font-semibold">
                        Auditor Determination Note
                      </label>
                      <input
                        id="auditor-note-input"
                        type="text"
                        placeholder="Cite missing FHIR observation or overlap evidence..."
                        value={auditorNote}
                        onChange={(e) => setAuditorNote(e.target.value)}
                        className="min-h-[42px] w-full border px-3 py-2 text-xs"
                        style={{
                          borderRadius: "var(--radius-sm)",
                          borderColor: "var(--border-strong)",
                          backgroundColor: "var(--bg-canvas)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="dossier-transition inline-flex min-h-[44px] items-center justify-center px-5 py-2 text-xs font-bold"
                    style={{
                      borderRadius: "var(--radius-sm)",
                      backgroundColor: "var(--accent-primary)",
                      color: "var(--accent-on-primary)",
                    }}
                  >
                    Record Audit Verdict
                  </button>
                </form>
              </section>

              {/* Decision Log Table */}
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
                  Audit Decision Trail ({decisionLog.length})
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead>
                      <tr className="border-b" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
                        <th className="py-2 pr-3 font-semibold">Claim</th>
                        <th className="py-2 pr-3 font-semibold">Actor</th>
                        <th className="py-2 pr-3 font-semibold">Outcome</th>
                        <th className="py-2 font-semibold">Rationale</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                      {decisionLog.slice(0, 8).map((entry) => (
                        <tr key={entry.id}>
                          <td className="font-mono-code py-2.5 pr-3 font-bold">{entry.claimId}</td>
                          <td className="py-2.5 pr-3">{entry.actorLabel}</td>
                          <td className="font-mono-code py-2.5 pr-3 font-semibold">
                            {entry.verdict.replaceAll("_", " ")}
                          </td>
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
