"use client";

import Link from "next/link";
import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Pill,
  Plus,
  Send,
  Stethoscope,
  Trash2,
  Wand2,
} from "lucide-react";
import { SimulatedSandboxBadge } from "@/components/shell/site-header";
import { DossierStamp, FhirRefTag, RiskTierBadge } from "@/components/ui/risk-badge";
import { FORMULARY_CATALOG, ICD10_CATALOG } from "@/lib/demo/knowledge-base";
import { HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { useSandbox } from "@/lib/demo/store";
import {
  applySuggestedClinicalFix,
  auditClaimBundle,
  type ExplainableAuditReport,
} from "@/lib/engine/audit-claim";
import type { ClaimBundle } from "@/lib/fhir/schemas";

const AVAILABLE_PROCEDURES = [
  {
    code: "PROC-IV-BOLUS",
    display: "Rapid IV Crystalloid Resuscitation Bolus (2,000 mL)",
    volumeMl: 2000,
  },
  {
    code: "PROC-BLOOD-CULTURE",
    display: "Paired Peripheral Blood Culture & IV Broad-Spectrum Antimicrobial",
  },
  {
    code: "PROC-O2-HIGHFLOW",
    display: "High-Flow Nasal Cannula Oxygen Support",
  },
  {
    code: "PROC-CHEST-XRAY",
    display: "PA & Lateral Chest Radiograph",
  },
] as const;

function CoderWorkspaceInner() {
  const searchParams = useSearchParams();
  const { isHydrated, items, updateClaimBundle } = useSandbox();

  const initialClaimId = searchParams.get("claim") ?? "CLM-2026-0104";
  const [selectedClaimId, setSelectedClaimId] = useState<string>(initialClaimId);
  const [draft, setDraft] = useState<ClaimBundle | null>(null);

  // Add secondary diagnosis state
  const [newIcd10, setNewIcd10] = useState<string>("R57.1");
  // Add prescription state
  const [newDrugIngredient, setNewDrugIngredient] = useState<string>("ketorolac");
  const [newDrugDose, setNewDrugDose] = useState<string>("10");
  const [newDrugFreq, setNewDrugFreq] = useState<string>("3");
  const [newDrugDays, setNewDrugDays] = useState<string>("5");

  // Validation / API state
  const [formError, setFormError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [apiLoading, setApiLoading] = useState<boolean>(false);
  const [useGeminiToggle, setUseGeminiToggle] = useState<boolean>(false);
  const [serverReport, setServerReport] = useState<{
    report: ExplainableAuditReport;
    geminiConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    const found = items.find((i) => i.bundle.claim.claimId === selectedClaimId) ?? items[0];
    if (found) {
      setDraft(structuredClone(found.bundle));
      setServerReport(null);
      setFormError(null);
    }
  }, [selectedClaimId, items]);

  const liveReport = useMemo(() => {
    if (!draft) return null;
    if (serverReport && serverReport.report.claimId === draft.claim.claimId) {
      return serverReport.report;
    }
    return auditClaimBundle(draft, HISTORICAL_CLAIM_LEDGER);
  }, [draft, serverReport]);

  if (!isHydrated || !draft || !liveReport) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6" aria-busy="true">
        <div
          className="space-y-4 border p-6"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="h-6 w-64 animate-pulse rounded" style={{ backgroundColor: "var(--bg-subtle)" }} />
          <div className="h-4 w-96 animate-pulse rounded" style={{ backgroundColor: "var(--bg-subtle)" }} />
          <div className="grid grid-cols-1 gap-6 pt-4 lg:grid-cols-12">
            <div className="h-96 animate-pulse rounded lg:col-span-7" style={{ backgroundColor: "var(--bg-subtle)" }} />
            <div className="h-96 animate-pulse rounded lg:col-span-5" style={{ backgroundColor: "var(--bg-subtle)" }} />
          </div>
        </div>
      </div>
    );
  }

  const recomputeTariff = (conditions: ClaimBundle["conditions"], baseTariff: number, baseDrg: string) => {
    let highestUpgrade = { drgCode: baseDrg, tariff: baseTariff, title: `${baseDrg} Base Tier` };
    for (const c of conditions) {
      const rubric = ICD10_CATALOG.find((r) => r.icd10Code === c.icd10Code);
      if (rubric && rubric.typicalTariffUsd > highestUpgrade.tariff) {
        highestUpgrade = {
          drgCode: rubric.typicalDrgCode,
          tariff: rubric.typicalTariffUsd,
          title: `${rubric.typicalDrgCode}: ${rubric.display}`,
        };
      }
    }
    return highestUpgrade;
  };

  const handleAddCondition = () => {
    setFormError(null);
    setServerReport(null);
    if (draft.conditions.some((c) => c.icd10Code === newIcd10)) {
      setFormError(`Diagnosis ${newIcd10} is already attached to this claim bundle.`);
      return;
    }
    const rubric = ICD10_CATALOG.find((r) => r.icd10Code === newIcd10);
    if (!rubric) return;

    const nextConditions: ClaimBundle["conditions"] = [
      ...draft.conditions,
      {
        resourceType: "Condition",
        id: `cond-added-${Date.now()}`,
        role: "secondary",
        icd10Code: rubric.icd10Code,
        display: rubric.display,
      },
    ];
    const pricing = recomputeTariff(
      nextConditions,
      draft.claim.baseTariffUsd,
      draft.claim.baseDrgCode
    );
    setDraft({
      ...draft,
      conditions: nextConditions,
      claim: {
        ...draft.claim,
        drgCode: pricing.drgCode,
        drgTitle: pricing.title,
        claimedTariffUsd: pricing.tariff,
      },
    });
  };

  const handleRemoveCondition = (condId: string, role: "primary" | "secondary") => {
    setFormError(null);
    setServerReport(null);
    if (role === "primary") {
      setFormError("Primary admission diagnosis cannot be removed; edit or remove secondary MCC upgrades instead.");
      return;
    }
    const nextConditions = draft.conditions.filter((c) => c.id !== condId);
    const pricing = recomputeTariff(
      nextConditions,
      draft.claim.baseTariffUsd,
      draft.claim.baseDrgCode
    );
    setDraft({
      ...draft,
      conditions: nextConditions,
      claim: {
        ...draft.claim,
        drgCode: pricing.drgCode,
        drgTitle: pricing.title,
        claimedTariffUsd: pricing.tariff,
      },
    });
  };

  const handleVitalChange = (obsId: string, rawVal: string) => {
    setFormError(null);
    setServerReport(null);
    const parsed = Number(rawVal);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 400) {
      setFormError("Observation value must be a valid clinical number between 0 and 400.");
      return;
    }
    setDraft({
      ...draft,
      observations: draft.observations.map((obs) =>
        obs.id === obsId ? { ...obs, valueNumber: parsed } : obs
      ),
    });
  };

  const handleToggleProcedure = (procTemplate: (typeof AVAILABLE_PROCEDURES)[number]) => {
    setFormError(null);
    setServerReport(null);
    const exists = draft.procedures.some((p) => p.code === procTemplate.code);
    const nextProcedures = exists
      ? draft.procedures.filter((p) => p.code !== procTemplate.code)
      : [
          ...draft.procedures,
          {
            resourceType: "Procedure" as const,
            id: `proc-${procTemplate.code.toLowerCase()}`,
            code: procTemplate.code,
            display: procTemplate.display,
            ...("volumeMl" in procTemplate ? { volumeMl: procTemplate.volumeMl } : {}),
          },
        ];
    setDraft({ ...draft, procedures: nextProcedures });
  };

  const handleAddMedication = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setServerReport(null);
    const dose = Number(newDrugDose);
    const freq = Number(newDrugFreq);
    const days = Number(newDrugDays);
    if (!dose || dose <= 0 || !freq || freq < 1 || !days || days < 1 || days > 180) {
      setFormError("Enter valid positive dosage, daily frequency (1-12), and days supply (1-180).");
      return;
    }
    const spec = FORMULARY_CATALOG.find((d) => d.genericIngredient === newDrugIngredient);
    if (!spec) return;

    setDraft({
      ...draft,
      medicationRequests: [
        ...draft.medicationRequests,
        {
          resourceType: "MedicationRequest",
          id: `rx-${Date.now()}`,
          genericIngredient: spec.genericIngredient,
          display: `${spec.displayLabel} ${dose} mg`,
          doseMg: dose,
          dailyFrequency: freq,
          daysSupply: days,
          authoredOn: draft.encounter.period.start,
        },
      ],
    });
  };

  const handleRemoveMedication = (rxId: string) => {
    setFormError(null);
    setServerReport(null);
    setDraft({
      ...draft,
      medicationRequests: draft.medicationRequests.filter((rx) => rx.id !== rxId),
    });
  };

  const handleApplyFix = () => {
    if (!liveReport.suggestedFix) return;
    setFormError(null);
    setServerReport(null);
    const fixed = applySuggestedClinicalFix(draft, liveReport.suggestedFix);
    setDraft(fixed);
    setStatusBanner("Applied clinical alignment: removed unsubstantiated upgrade/DUR conflict.");
    setTimeout(() => setStatusBanner(null), 3500);
  };

  const handleRunServerApi = async () => {
    setApiLoading(true);
    setFormError(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bundle: draft,
          useGeminiExtractor: useGeminiToggle,
        }),
      });
      const data = (await res.json()) as {
        success: boolean;
        geminiConfigured?: boolean;
        data?: ExplainableAuditReport;
        error?: { message: string };
      };
      if (!res.ok || !data.success || !data.data) {
        setFormError(data.error?.message ?? "Server audit verification failed.");
        return;
      }
      setServerReport({
        report: data.data,
        geminiConfigured: Boolean(data.geminiConfigured),
      });
      setStatusBanner(
        `Verified via POST /api/audit (${data.data.clinicalSignals.extractionMode}, ${data.data.rulesEvaluatedCount} rules checked).`
      );
    } catch {
      setFormError("Network error while calling /api/audit endpoint.");
    } finally {
      setApiLoading(false);
    }
  };

  const handleSubmitToPayer = () => {
    updateClaimBundle(
      draft,
      liveReport.tier.code === "FAST_TRACK"
        ? `Submitted aligned FHIR claim bundle (${liveReport.totalScore}/100 Fast-Track).`
        : `Submitted claim bundle with override (${liveReport.totalScore}/100 -> routed to Tier 2 Auditor).`
    );
    setStatusBanner(
      liveReport.tier.code === "FAST_TRACK"
        ? `Claim ${draft.claim.claimId} approved via Straight-Through Fast-Track in Payer Queue.`
        : `Claim ${draft.claim.claimId} escalated to Tier 2 Payer Audit Cockpit with FHIR Evidence Trail.`
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Page Header */}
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
              ROLE: HC · TIER 1 HOSPITAL CODER &amp; PHARMACY DUR
            </span>
            <SimulatedSandboxBadge />
          </div>
          <h1 className="font-serif-editorial text-3xl font-semibold">
            Pre-Submission Clinical Coding &amp; DUR Workbench
          </h1>
          <p className="max-w-3xl text-sm" style={{ color: "var(--text-muted)" }}>
            Edit ICD-10 diagnoses, FHIR vital observations, supporting procedures, and discharge
            prescriptions below to test real-time clinical substantiation before submitting to the
            payer queue.
          </p>
        </div>

        <div className="flex flex-col gap-1.5 sm:w-72">
          <label htmlFor="coder-claim-picker" className="text-xs font-semibold">
            Active Sandbox Claim Bundle
          </label>
          <select
            id="coder-claim-picker"
            value={selectedClaimId}
            onChange={(e) => setSelectedClaimId(e.target.value)}
            className="min-h-[42px] border px-3 py-2 text-sm font-semibold"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: "var(--border-strong)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
            }}
          >
            {items.map((item) => (
              <option key={item.bundle.claim.claimId} value={item.bundle.claim.claimId}>
                {item.bundle.claim.claimId} · {item.bundle.patient.displayInitials} (Score {item.report.totalScore})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Feedback & Error States */}
      {formError ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 border p-3.5 text-sm font-medium"
          style={{
            borderRadius: "var(--radius-sm)",
            backgroundColor: "var(--tier-crit-bg)",
            color: "var(--tier-crit-fg)",
            borderColor: "var(--tier-crit-fg)",
          }}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      {statusBanner ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border p-3.5 text-sm font-medium"
          style={{
            borderRadius: "var(--radius-sm)",
            backgroundColor: "var(--tier-fast-bg)",
            color: "var(--tier-fast-fg)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusBanner}</span>
          </div>
          <Link href="/auditor" className="font-mono-code text-xs font-bold underline underline-offset-4">
            View in Tier 2 Payer Cockpit
          </Link>
        </div>
      ) : null}

      {/* Main 7 / 5 Workbench Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Editable FHIR Resources */}
        <div className="space-y-6 lg:col-span-7">
          {/* Panel 1: Claimed ICD-10 Diagnoses */}
          <section
            aria-labelledby="conditions-heading"
            className="border p-5"
            style={{
              borderRadius: "var(--radius-md)",
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <h2 id="conditions-heading" className="text-base font-bold">
                  1. Claimed Diagnoses (FHIR Condition &amp; DRG Tier)
                </h2>
              </div>
              <span className="font-mono-code text-xs" style={{ color: "var(--text-muted)" }}>
                {draft.claim.drgCode} · ${draft.claim.claimedTariffUsd.toLocaleString("en-US")}
              </span>
            </div>

            <ul className="mt-3 space-y-2">
              {draft.conditions.map((cond) => (
                <li
                  key={cond.id}
                  className="flex items-center justify-between gap-3 border px-3 py-2.5 text-sm"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code font-bold">{cond.icd10Code}</span>
                      <span
                        className="font-mono-code px-1.5 py-0.5 text-[10px] font-bold uppercase"
                        style={{
                          borderRadius: "var(--radius-xs)",
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--text-muted)",
                        }}
                      >
                        {cond.role}
                      </span>
                    </div>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {cond.display}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={cond.role === "primary"}
                    onClick={() => handleRemoveCondition(cond.id, cond.role)}
                    aria-label={`Remove diagnosis ${cond.icd10Code}`}
                    className="dossier-transition inline-flex min-h-[38px] min-w-[38px] items-center justify-center border p-2"
                    style={{
                      borderRadius: "var(--radius-xs)",
                      borderColor: "var(--border-strong)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label htmlFor="add-icd10-select" className="mb-1 block text-xs font-semibold">
                  Attach Secondary ICD-10 Diagnosis (Test Upcoding Detection)
                </label>
                <select
                  id="add-icd10-select"
                  value={newIcd10}
                  onChange={(e) => setNewIcd10(e.target.value)}
                  className="min-h-[42px] w-full border px-3 py-2 text-xs font-medium"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--border-strong)",
                    backgroundColor: "var(--bg-canvas)",
                    color: "var(--text-primary)",
                  }}
                >
                  {ICD10_CATALOG.map((item) => (
                    <option key={item.icd10Code} value={item.icd10Code}>
                      {item.icd10Code} - {item.display} (${item.typicalTariffUsd})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleAddCondition}
                className="dossier-transition inline-flex min-h-[42px] items-center justify-center gap-1.5 border px-4 py-2 text-xs font-bold"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--accent-primary)",
                  backgroundColor: "var(--accent-soft)",
                  color: "var(--accent-on-soft)",
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Code</span>
              </button>
            </div>
          </section>

          {/* Panel 2: Vitals & Supporting Procedures */}
          <section
            aria-labelledby="vitals-heading"
            className="border p-5"
            style={{
              borderRadius: "var(--radius-md)",
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <h2 id="vitals-heading" className="border-b pb-3 text-base font-bold" style={{ borderColor: "var(--border-subtle)" }}>
              2. Objective Vitals (FHIR Observation) &amp; Procedures
            </h2>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {draft.observations.map((obs) => (
                <div key={obs.id}>
                  <label htmlFor={`obs-${obs.id}`} className="mb-1 block text-xs font-semibold">
                    {obs.display} ({obs.unit})
                  </label>
                  <input
                    id={`obs-${obs.id}`}
                    type="number"
                    step="0.1"
                    value={obs.valueNumber}
                    onChange={(e) => handleVitalChange(obs.id, e.target.value)}
                    className="tabular-nums min-h-[42px] w-full border px-3 py-1.5 text-sm font-semibold"
                    style={{
                      borderRadius: "var(--radius-sm)",
                      borderColor: "var(--border-strong)",
                      backgroundColor: "var(--bg-canvas)",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                Documented FHIR Procedures (toggle to test substantiation):
              </p>
              <div className="space-y-2">
                {AVAILABLE_PROCEDURES.map((proc) => {
                  const checked = draft.procedures.some((p) => p.code === proc.code);
                  const inputId = `proc-toggle-${proc.code}`;
                  return (
                    <label
                      key={proc.code}
                      htmlFor={inputId}
                      className="flex min-h-[42px] items-center gap-2.5 border px-3 py-2 text-xs font-medium"
                      style={{
                        borderRadius: "var(--radius-sm)",
                        borderColor: checked ? "var(--accent-primary)" : "var(--border-subtle)",
                        backgroundColor: checked ? "var(--accent-soft)" : "var(--bg-canvas)",
                        color: checked ? "var(--accent-on-soft)" : "var(--text-primary)",
                      }}
                    >
                      <input
                        id={inputId}
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleProcedure(proc)}
                        className="h-4 w-4"
                      />
                      <span className="font-mono-code font-bold">{proc.code}</span>
                      <span>{proc.display}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Panel 3: Real-Time Drug Utilization Review (MedicationRequest) */}
          <section
            aria-labelledby="dur-heading"
            className="border p-5"
            style={{
              borderRadius: "var(--radius-md)",
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
              <Pill className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
              <h2 id="dur-heading" className="text-base font-bold">
                3. Point-of-Care Prescriptions (HIRA Real-Time DUR)
              </h2>
            </div>

            {draft.medicationRequests.length === 0 ? (
              <div
                className="mt-3 border border-dashed p-4 text-center text-xs"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-muted)",
                }}
              >
                No MedicationRequest items attached to this encounter. Add a medication below to run
                real-time duplicate, quota, and interaction checks.
              </div>
            ) : (
              <ul className="mt-3 space-y-2">
                {draft.medicationRequests.map((rx) => (
                  <li
                    key={rx.id}
                    className="flex items-center justify-between gap-3 border px-3 py-2.5 text-xs"
                    style={{
                      borderRadius: "var(--radius-sm)",
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <div>
                      <p className="font-bold">{rx.display}</p>
                      <p className="tabular-nums" style={{ color: "var(--text-muted)" }}>
                        {rx.doseMg} mg × {rx.dailyFrequency}/day · {rx.daysSupply}-day supply
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMedication(rx.id)}
                      aria-label={`Remove prescription ${rx.display}`}
                      className="dossier-transition inline-flex min-h-[38px] min-w-[38px] items-center justify-center border p-2"
                      style={{
                        borderRadius: "var(--radius-xs)",
                        borderColor: "var(--border-strong)",
                        backgroundColor: "var(--bg-surface)",
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={handleAddMedication} className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div className="col-span-2">
                <label htmlFor="rx-drug-select" className="mb-1 block text-xs font-semibold">
                  Medication
                </label>
                <select
                  id="rx-drug-select"
                  value={newDrugIngredient}
                  onChange={(e) => setNewDrugIngredient(e.target.value)}
                  className="min-h-[40px] w-full border px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--border-strong)",
                    backgroundColor: "var(--bg-canvas)",
                    color: "var(--text-primary)",
                  }}
                >
                  {FORMULARY_CATALOG.map((d) => (
                    <option key={d.genericIngredient} value={d.genericIngredient}>
                      {d.displayLabel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rx-dose-input" className="mb-1 block text-xs font-semibold">
                  Dose (mg)
                </label>
                <input
                  id="rx-dose-input"
                  type="number"
                  value={newDrugDose}
                  onChange={(e) => setNewDrugDose(e.target.value)}
                  className="tabular-nums min-h-[40px] w-full border px-2.5 py-1.5 text-xs"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--border-strong)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                />
              </div>
              <div>
                <label htmlFor="rx-freq-input" className="mb-1 block text-xs font-semibold">
                  Freq/day
                </label>
                <input
                  id="rx-freq-input"
                  type="number"
                  value={newDrugFreq}
                  onChange={(e) => setNewDrugFreq(e.target.value)}
                  className="tabular-nums min-h-[40px] w-full border px-2.5 py-1.5 text-xs"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--border-strong)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                />
              </div>
              <div>
                <label htmlFor="rx-days-input" className="mb-1 block text-xs font-semibold">
                  Days
                </label>
                <input
                  id="rx-days-input"
                  type="number"
                  value={newDrugDays}
                  onChange={(e) => setNewDrugDays(e.target.value)}
                  className="tabular-nums min-h-[40px] w-full border px-2.5 py-1.5 text-xs"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--border-strong)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                />
              </div>
              <div className="col-span-2 sm:col-span-5">
                <button
                  type="submit"
                  className="dossier-transition inline-flex min-h-[40px] items-center gap-1.5 border px-4 py-1.5 text-xs font-bold"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--accent-primary)",
                    backgroundColor: "var(--accent-soft)",
                    color: "var(--accent-on-soft)",
                  }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Prescription &amp; Run DUR Check</span>
                </button>
              </div>
            </form>
          </section>

          {/* Panel 4: Discharge Summary Narrative & Server Audit API */}
          <section
            aria-labelledby="narrative-heading"
            className="border p-5"
            style={{
              borderRadius: "var(--radius-md)",
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <h2 id="narrative-heading" className="text-base font-bold">
              4. Discharge Clinical Narrative (FHIR Composition)
            </h2>
            <label htmlFor="clinical-narrative-textarea" className="mt-1 block text-xs" style={{ color: "var(--text-muted)" }}>
              De-identified clinical summary parsed for stability assertions and shock negations:
            </label>
            <textarea
              id="clinical-narrative-textarea"
              rows={4}
              value={draft.composition.clinicalNarrative}
              onChange={(e) => {
                setServerReport(null);
                setDraft({
                  ...draft,
                  composition: {
                    ...draft.composition,
                    clinicalNarrative: e.target.value,
                  },
                });
              }}
              className="mt-2 w-full border p-3 text-sm leading-relaxed"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--border-strong)",
                backgroundColor: "var(--bg-canvas)",
                color: "var(--text-primary)",
              }}
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="use-gemini-checkbox" className="flex items-center gap-2 text-xs font-medium">
                <input
                  id="use-gemini-checkbox"
                  type="checkbox"
                  checked={useGeminiToggle}
                  onChange={(e) => setUseGeminiToggle(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Use Gemini Structured Extractor if GEMINI_API_KEY is set (auto-fallback enabled)</span>
              </label>

              <button
                type="button"
                disabled={apiLoading}
                onClick={handleRunServerApi}
                className="dossier-transition inline-flex min-h-[40px] items-center gap-1.5 border px-3.5 py-1.5 text-xs font-bold"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <span>{apiLoading ? "Verifying via API..." : "Verify via POST /api/audit"}</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right 5 Cols: Focal Explainable Pre-Audit Verdict Panel */}
        <aside
          aria-labelledby="verdict-heading"
          className="space-y-5 border p-5 lg:sticky lg:top-20 lg:col-span-5"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-strong)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-4" style={{ borderColor: "var(--border-subtle)" }}>
            <div>
              <p className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                LIVE PRE-SUBMISSION VERDICT
              </p>
              <h2 id="verdict-heading" className="text-lg font-bold">
                {draft.claim.claimId} ({draft.patient.displayInitials}, {draft.patient.ageYears}y)
              </h2>
              <p className="font-mono-code text-[11px]" style={{ color: "var(--text-muted)" }}>
                Pseudonym: {liveReport.patientPseudonymToken}
              </p>
            </div>
            <div className="text-right">
              <span className="tabular-nums block text-4xl font-extrabold leading-none">
                {liveReport.totalScore}
              </span>
              <span className="font-mono-code text-[11px]" style={{ color: "var(--text-muted)" }}>
                RISK / 100
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <RiskTierBadge tier={liveReport.tier} />
            <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              Routing action: <strong style={{ color: "var(--text-primary)" }}>{liveReport.tier.gatekeeperAction}</strong>
            </p>
            <DossierStamp
              satisfiedCount={liveReport.evidenceChecklist.filter((e) => e.satisfied).length}
              totalCriteriaCount={liveReport.evidenceChecklist.length}
              tariffVarianceUsd={liveReport.tariffVarianceUsd}
              rulesEvaluatedCount={liveReport.rulesEvaluatedCount}
            />
          </div>

          {/* 3-Module Sub-score Breakdown */}
          <div
            className="grid grid-cols-3 gap-2 border p-3 text-center text-xs"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-subtle)",
            }}
          >
            <div>
              <span className="block text-[11px]" style={{ color: "var(--text-muted)" }}>
                Clinical-Code
              </span>
              <strong className="tabular-nums text-base">{liveReport.subScores.clinicalCode}</strong>
            </div>
            <div>
              <span className="block text-[11px]" style={{ color: "var(--text-muted)" }}>
                Cross-Claim
              </span>
              <strong className="tabular-nums text-base">{liveReport.subScores.crossClaim}</strong>
            </div>
            <div>
              <span className="block text-[11px]" style={{ color: "var(--text-muted)" }}>
                HIRA DUR
              </span>
              <strong className="tabular-nums text-base">{liveReport.subScores.dur}</strong>
            </div>
          </div>

          {/* 1-Click Suggested Alignment CTA */}
          {liveReport.suggestedFix ? (
            <div
              className="space-y-2.5 border p-3.5"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--accent-primary)",
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent-on-soft)",
              }}
            >
              <p className="text-xs font-bold">Suggested Tier 1 Pre-Submission Alignment</p>
              <p className="text-xs leading-relaxed">{liveReport.suggestedFix.summary}</p>
              <button
                type="button"
                onClick={handleApplyFix}
                className="dossier-transition inline-flex min-h-[42px] w-full items-center justify-center gap-2 px-4 py-2 text-xs font-bold"
                style={{
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-on-primary)",
                }}
              >
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                <span>Apply Suggested Clinical Alignment</span>
              </button>
            </div>
          ) : null}

          {/* Findings List */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
              Audit Findings ({liveReport.findings.length})
            </h3>
            {liveReport.findings.length === 0 ? (
              <div
                className="flex items-center gap-2 border p-3 text-xs font-semibold"
                style={{
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--tier-fast-bg)",
                  color: "var(--tier-fast-fg)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Zero clinical mismatches, cross-claim overlaps, or DUR conflicts detected.</span>
              </div>
            ) : (
              liveReport.findings.map((f) => (
                <div
                  key={f.id}
                  className="border p-3 text-xs"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold">{f.title}</span>
                    <span className="font-mono-code tabular-nums shrink-0 font-bold" style={{ color: "var(--tier-crit-fg)" }}>
                      +{f.scoreContribution}
                    </span>
                  </div>
                  <p className="mt-1 leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {f.explanation}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {f.fhirReferences.map((ref) => (
                      <FhirRefTag key={ref} reference={ref} />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Evidence Checklist */}
          {liveReport.evidenceChecklist.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                FHIR Substantiation Checklist
              </h3>
              <ul className="space-y-1.5 text-xs">
                {liveReport.evidenceChecklist.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-2 border px-2.5 py-2"
                    style={{
                      borderRadius: "var(--radius-xs)",
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <div>
                      <p className="font-semibold">
                        [{item.icd10Code}] {item.requirementLabel}
                      </p>
                      <p style={{ color: "var(--text-muted)" }}>{item.observedValueSummary}</p>
                    </div>
                    <span
                      className="font-mono-code shrink-0 px-1.5 py-0.5 text-[10px] font-bold"
                      style={{
                        borderRadius: "var(--radius-xs)",
                        backgroundColor: item.satisfied ? "var(--tier-fast-bg)" : "var(--tier-crit-bg)",
                        color: item.satisfied ? "var(--tier-fast-fg)" : "var(--tier-crit-fg)",
                      }}
                    >
                      {item.satisfied ? "MET" : "MISSING"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleSubmitToPayer}
            className="dossier-transition inline-flex min-h-[46px] w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold hover:-translate-y-0.5 active:translate-y-0"
            style={{
              borderRadius: "var(--radius-sm)",
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-on-primary)",
            }}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>
              {liveReport.tier.code === "FAST_TRACK"
                ? "Submit Clean Claim (Fast-Track)"
                : "Override & Escalate Claim to Tier 2 Payer"}
            </span>
          </button>
        </aside>
      </div>
    </div>
  );
}

export default function CoderPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 text-sm" aria-busy="true">
          Loading Tier 1 Coder Workspace...
        </div>
      }
    >
      <CoderWorkspaceInner />
    </Suspense>
  );
}
