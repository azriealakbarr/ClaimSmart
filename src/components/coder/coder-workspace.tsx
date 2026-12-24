"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  LockKeyhole,
  Pill,
  Plus,
  Send,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { WorkspaceSkeleton } from "@/components/shell/workspace-skeleton";
import { DossierStamp, FhirRefTag, RiskTierBadge } from "@/components/ui/risk-badge";
import { FORMULARY_CATALOG, ICD10_CATALOG } from "@/lib/demo/knowledge-base";
import { OPERATORS } from "@/lib/demo/operators";
import { HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { useSandbox } from "@/lib/demo/store";
import {
  applySuggestedClinicalFix,
  auditClaimBundle,
  fixActionLabel,
  type ExplainableAuditReport,
} from "@/lib/engine/audit-claim";
import type { ClaimBundle } from "@/lib/fhir/schemas";
import { workspaceTitle } from "@/lib/nav";

const AVAILABLE_PROCEDURES = [
  {
    code: "PROC-IV-BOLUS",
    display: "Rapid IV crystalloid bolus (2,000 mL)",
    volumeMl: 2000,
  },
  {
    code: "PROC-BLOOD-CULTURE",
    display: "Blood cultures and IV broad-spectrum antimicrobial",
  },
  {
    code: "PROC-O2-HIGHFLOW",
    display: "High-flow nasal cannula oxygen",
  },
  {
    code: "PROC-CHEST-XRAY",
    display: "PA and lateral chest radiograph",
  },
] as const;

const ENCOUNTER_CLASS_LABELS: Record<ClaimBundle["encounter"]["classCode"], string> = {
  IMP: "Inpatient",
  AMB: "Outpatient",
  EMER: "Emergency",
};

const GENDER_LABELS: Record<ClaimBundle["patient"]["gender"], string> = {
  female: "F",
  male: "M",
  other: "X",
};

const panelStyle = {
  borderRadius: "var(--radius-md)",
  borderColor: "var(--border-subtle)",
  backgroundColor: "var(--bg-surface)",
} as const;

const fieldStyle = {
  borderRadius: "var(--radius-sm)",
  borderColor: "var(--border-strong)",
  backgroundColor: "var(--bg-canvas)",
  color: "var(--text-primary)",
} as const;

function ResourceTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono-code text-[11px]" style={{ color: "var(--text-muted)" }}>
      {children}
    </span>
  );
}

export function CoderWorkspace() {
  const searchParams = useSearchParams();
  const { isHydrated, items, updateClaimBundle, activeRole, setActiveRole } = useSandbox();

  const [selectedClaimId, setSelectedClaimId] = useState<string>(
    () => searchParams.get("claim") ?? "CLM-2026-0104"
  );
  const [draft, setDraft] = useState<ClaimBundle | null>(null);

  const [newIcd10, setNewIcd10] = useState<string>("R57.1");
  const [newDrugIngredient, setNewDrugIngredient] = useState<string>("ketorolac");
  const [newDrugDose, setNewDrugDose] = useState<string>("10");
  const [newDrugFreq, setNewDrugFreq] = useState<string>("3");
  const [newDrugDays, setNewDrugDays] = useState<string>("5");

  const [formError, setFormError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ text: string; queueLink: boolean } | null>(null);
  const [apiLoading, setApiLoading] = useState<boolean>(false);
  const [useGeminiToggle, setUseGeminiToggle] = useState<boolean>(false);
  const [serverReport, setServerReport] = useState<ExplainableAuditReport | null>(null);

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
    if (serverReport && serverReport.claimId === draft.claim.claimId) {
      return serverReport;
    }
    return auditClaimBundle(draft, HISTORICAL_CLAIM_LEDGER);
  }, [draft, serverReport]);

  if (!isHydrated || !draft || !liveReport) {
    return <WorkspaceSkeleton label="Loading claim" />;
  }

  const canSubmit = activeRole === "HC";
  const fix = liveReport.suggestedFix;

  const recomputeTariff = (conditions: ClaimBundle["conditions"], baseTariff: number, baseDrg: string) => {
    let highestUpgrade = { drgCode: baseDrg, tariff: baseTariff, title: `${baseDrg} · base tier` };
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

  const applyConditions = (nextConditions: ClaimBundle["conditions"]) => {
    const pricing = recomputeTariff(nextConditions, draft.claim.baseTariffUsd, draft.claim.baseDrgCode);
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

  const handleAddCondition = () => {
    setFormError(null);
    setServerReport(null);
    if (draft.conditions.some((c) => c.icd10Code === newIcd10)) {
      setFormError(`${newIcd10} is already coded on this claim.`);
      return;
    }
    const rubric = ICD10_CATALOG.find((r) => r.icd10Code === newIcd10);
    if (!rubric) return;
    applyConditions([
      ...draft.conditions,
      {
        resourceType: "Condition",
        id: `cond-added-${Date.now()}`,
        role: "secondary",
        icd10Code: rubric.icd10Code,
        display: rubric.display,
      },
    ]);
  };

  const handleRemoveCondition = (condId: string) => {
    setFormError(null);
    setServerReport(null);
    applyConditions(draft.conditions.filter((c) => c.id !== condId));
  };

  const handleVitalChange = (obsId: string, rawVal: string) => {
    setFormError(null);
    setServerReport(null);
    const parsed = Number(rawVal);
    if (rawVal.trim() === "" || Number.isNaN(parsed) || parsed < 0 || parsed > 400) {
      setFormError("Enter an observation value from 0 to 400.");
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
    const validDose = Number.isFinite(dose) && dose > 0;
    const validFreq = Number.isInteger(freq) && freq >= 1 && freq <= 12;
    const validDays = Number.isInteger(days) && days >= 1 && days <= 180;
    if (!validDose || !validFreq || !validDays) {
      setFormError("Dose must be above 0 mg, doses per day 1-12, and days supply 1-180.");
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
    if (!fix) return;
    setFormError(null);
    setServerReport(null);
    const label = fixActionLabel(fix, draft.claim.drgCode);
    const removed = fix.removeConditionIcd10Codes.length
      ? ` ${fix.removeConditionIcd10Codes.join(", ")} removed.`
      : "";
    setDraft(applySuggestedClinicalFix(draft, fix));
    setStatusBanner({ text: `Draft updated: ${label}.${removed} Not submitted yet.`, queueLink: false });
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
        data?: ExplainableAuditReport;
        error?: { message: string };
      };
      if (!res.ok || !data.success || !data.data) {
        setFormError(`Server audit failed: ${data.error?.message ?? "no report returned"}`);
        return;
      }
      setServerReport(data.data);
      setStatusBanner({
        text: `Server audit matches: ${data.data.clinicalSignals.extractionMode} extraction, ${data.data.rulesEvaluatedCount} rules, risk ${data.data.totalScore}.`,
        queueLink: false,
      });
    } catch {
      setFormError("Server audit failed: network error. Showing the local result.");
    } finally {
      setApiLoading(false);
    }
  };

  const handleSubmitToPayer = () => {
    if (!canSubmit) return;
    const fastTrack = liveReport.tier.code === "FAST_TRACK";
    updateClaimBundle(
      draft,
      fastTrack
        ? `Submitted at risk ${liveReport.totalScore}: fast-track.`
        : `Submitted as coded at risk ${liveReport.totalScore}: pended for payer review.`
    );
    setStatusBanner({
      text: fastTrack
        ? `${draft.claim.claimId} submitted: auto-approved on fast-track.`
        : `${draft.claim.claimId} submitted: pended for payer review with the evidence trail.`,
      queueLink: true,
    });
  };

  const encounter = draft.encounter;
  const patient = draft.patient;

  return (
    <div className="space-y-6">
      {/* Claim dossier header */}
      <div
        className="flex flex-col justify-between gap-4 border-b pb-5 lg:flex-row lg:items-end"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="min-w-0 space-y-1">
          <p className="font-mono-code text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
            {draft.claim.claimId} · {encounter.facilityName}
          </p>
          <h2 className="font-serif-editorial text-2xl font-semibold leading-tight sm:text-[1.75rem]">
            {draft.claim.drgTitle}
          </h2>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            {patient.displayInitials} · {GENDER_LABELS[patient.gender]} {patient.ageYears} ·{" "}
            {ENCOUNTER_CLASS_LABELS[encounter.classCode]} {encounter.period.start} to{" "}
            {encounter.period.end} · {encounter.attendingClinician}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 lg:w-72">
          <label htmlFor="coder-claim-picker" className="text-xs font-semibold">
            Claim
          </label>
          <select
            id="coder-claim-picker"
            value={selectedClaimId}
            onChange={(e) => {
              setSelectedClaimId(e.target.value);
              setStatusBanner(null);
            }}
            className="min-h-[44px] border px-3 py-2 text-sm font-semibold"
            style={{ ...fieldStyle, backgroundColor: "var(--bg-surface)" }}
          >
            {items.map((item) => (
              <option key={item.bundle.claim.claimId} value={item.bundle.claim.claimId}>
                {item.bundle.claim.claimId} · {item.bundle.patient.displayInitials} · risk{" "}
                {item.report.totalScore}
              </option>
            ))}
          </select>
        </div>
      </div>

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
            <span>{statusBanner.text}</span>
          </div>
          {statusBanner.queueLink ? (
            <Link
              href={`/auditor?claim=${draft.claim.claimId}`}
              className="font-mono-code inline-flex min-h-[44px] items-center text-xs font-bold underline underline-offset-4 lg:min-h-0"
            >
              Open in {workspaceTitle("/auditor")}
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left 7 cols: editable FHIR resources */}
        <div className="space-y-6 lg:col-span-7">
          <section aria-labelledby="conditions-heading" className="border p-5" style={panelStyle}>
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <h2 id="conditions-heading" className="text-base font-bold">
                  Coded diagnoses
                </h2>
                <ResourceTag>Condition</ResourceTag>
              </div>
              <span className="font-mono-code text-xs" style={{ color: "var(--text-muted)" }}>
                {draft.claim.drgCode} · ${draft.claim.claimedTariffUsd.toLocaleString("en-US")}
              </span>
            </div>

            <ul className="mt-3 space-y-2">
              {draft.conditions.map((cond) => {
                const principal = cond.role === "primary";
                return (
                  <li
                    key={cond.id}
                    className="flex items-center justify-between gap-3 border px-3 py-2.5 text-sm"
                    style={{
                      borderRadius: "var(--radius-sm)",
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <div className="min-w-0">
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
                          {principal ? "Principal" : "Secondary"}
                        </span>
                      </div>
                      <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                        {cond.display}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={principal}
                      onClick={() => handleRemoveCondition(cond.id)}
                      aria-label={`Remove ${cond.icd10Code}`}
                      title={principal ? "The principal diagnosis stays on the claim" : `Remove ${cond.icd10Code}`}
                      className="dossier-transition inline-flex min-h-[44px] min-w-[44px] items-center justify-center border p-2 lg:min-h-[38px] lg:min-w-[38px]"
                      style={{
                        borderRadius: "var(--radius-xs)",
                        borderColor: "var(--border-strong)",
                        backgroundColor: "var(--bg-surface)",
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label htmlFor="add-icd10-select" className="mb-1 block text-xs font-semibold">
                  Add secondary diagnosis
                </label>
                <select
                  id="add-icd10-select"
                  value={newIcd10}
                  onChange={(e) => setNewIcd10(e.target.value)}
                  className="min-h-[44px] w-full border px-3 py-2 text-xs font-medium"
                  style={fieldStyle}
                >
                  {ICD10_CATALOG.map((item) => (
                    <option key={item.icd10Code} value={item.icd10Code}>
                      {item.icd10Code} · {item.display} · {item.typicalDrgCode} $
                      {item.typicalTariffUsd.toLocaleString("en-US")}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleAddCondition}
                className="dossier-transition inline-flex min-h-[44px] items-center justify-center gap-1.5 border px-4 py-2 text-xs font-bold"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--accent-primary)",
                  backgroundColor: "var(--accent-soft)",
                  color: "var(--accent-on-soft)",
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add code</span>
              </button>
            </div>
          </section>

          <section aria-labelledby="vitals-heading" className="border p-5" style={panelStyle}>
            <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
              <h2 id="vitals-heading" className="text-base font-bold">
                Clinical indicators
              </h2>
              <ResourceTag>Observation · Procedure</ResourceTag>
            </div>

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
                    inputMode="decimal"
                    value={obs.valueNumber}
                    onChange={(e) => handleVitalChange(obs.id, e.target.value)}
                    className="tabular-nums min-h-[44px] w-full border px-3 py-1.5 text-sm font-semibold"
                    style={fieldStyle}
                  />
                </div>
              ))}
            </div>

            <fieldset className="mt-5">
              <legend className="mb-2 text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                Documented procedures
              </legend>
              <div className="space-y-2">
                {AVAILABLE_PROCEDURES.map((proc) => {
                  const checked = draft.procedures.some((p) => p.code === proc.code);
                  const inputId = `proc-toggle-${proc.code}`;
                  return (
                    <label
                      key={proc.code}
                      htmlFor={inputId}
                      className="flex min-h-[44px] items-center gap-2.5 border px-3 py-2 text-xs font-medium"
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
                        className="h-4 w-4 shrink-0"
                      />
                      <span className="font-mono-code font-bold">{proc.code}</span>
                      <span>{proc.display}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </section>

          <section aria-labelledby="dur-heading" className="border p-5" style={panelStyle}>
            <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
              <Pill className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
              <h2 id="dur-heading" className="text-base font-bold">
                Discharge prescriptions
              </h2>
              <ResourceTag>MedicationRequest · DUR</ResourceTag>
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
                No prescriptions on this encounter.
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
                    <div className="min-w-0">
                      <p className="font-bold">{rx.display}</p>
                      <p className="tabular-nums" style={{ color: "var(--text-muted)" }}>
                        {rx.doseMg} mg × {rx.dailyFrequency}/day · {rx.daysSupply}-day supply
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMedication(rx.id)}
                      aria-label={`Remove ${rx.display}`}
                      className="dossier-transition inline-flex min-h-[44px] min-w-[44px] items-center justify-center border p-2 lg:min-h-[38px] lg:min-w-[38px]"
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
                  className="min-h-[44px] w-full border px-2.5 py-1.5 text-xs font-medium"
                  style={fieldStyle}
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
                  inputMode="decimal"
                  value={newDrugDose}
                  onChange={(e) => setNewDrugDose(e.target.value)}
                  className="tabular-nums min-h-[44px] w-full border px-2.5 py-1.5 text-xs"
                  style={fieldStyle}
                />
              </div>
              <div>
                <label htmlFor="rx-freq-input" className="mb-1 block text-xs font-semibold">
                  Doses/day
                </label>
                <input
                  id="rx-freq-input"
                  type="number"
                  inputMode="numeric"
                  value={newDrugFreq}
                  onChange={(e) => setNewDrugFreq(e.target.value)}
                  className="tabular-nums min-h-[44px] w-full border px-2.5 py-1.5 text-xs"
                  style={fieldStyle}
                />
              </div>
              <div>
                <label htmlFor="rx-days-input" className="mb-1 block text-xs font-semibold">
                  Days supply
                </label>
                <input
                  id="rx-days-input"
                  type="number"
                  inputMode="numeric"
                  value={newDrugDays}
                  onChange={(e) => setNewDrugDays(e.target.value)}
                  className="tabular-nums min-h-[44px] w-full border px-2.5 py-1.5 text-xs"
                  style={fieldStyle}
                />
              </div>
              <div className="col-span-2 sm:col-span-5">
                <button
                  type="submit"
                  className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 border px-4 py-1.5 text-xs font-bold"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--accent-primary)",
                    backgroundColor: "var(--accent-soft)",
                    color: "var(--accent-on-soft)",
                  }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add prescription</span>
                </button>
              </div>
            </form>
          </section>

          <section aria-labelledby="narrative-heading" className="border p-5" style={panelStyle}>
            <div className="flex items-center gap-2">
              <h2 id="narrative-heading" className="text-base font-bold">
                Discharge summary
              </h2>
              <ResourceTag>Composition</ResourceTag>
            </div>
            <label htmlFor="clinical-narrative-textarea" className="mt-1 block text-xs" style={{ color: "var(--text-muted)" }}>
              Narrative, de-identified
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
              style={fieldStyle}
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="use-gemini-checkbox" className="flex min-h-[44px] items-center gap-2 text-xs font-medium">
                <input
                  id="use-gemini-checkbox"
                  type="checkbox"
                  checked={useGeminiToggle}
                  onChange={(e) => setUseGeminiToggle(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Gemini extraction (falls back to the lexicon without GEMINI_API_KEY)</span>
              </label>

              <button
                type="button"
                disabled={apiLoading}
                onClick={handleRunServerApi}
                className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 py-1.5 text-xs font-bold lg:min-h-[40px]"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <span>{apiLoading ? "Running server audit..." : "Run server audit"}</span>
                <span className="font-mono-code text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                  POST /api/audit
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* Right 5 cols: pre-submission result */}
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
            <div className="min-w-0">
              <h2 id="verdict-heading" className="text-base font-bold">
                Pre-submission result
              </h2>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Risk index 0-100, not fraud probability
              </p>
              <p className="font-mono-code mt-1 break-all text-[11px]" style={{ color: "var(--text-muted)" }}>
                Patient token {liveReport.patientPseudonymToken}
              </p>
            </div>
            <div className="text-right">
              <span className="tabular-nums block text-4xl font-extrabold leading-none">
                {liveReport.totalScore}
              </span>
              <span className="font-mono-code text-[11px]" style={{ color: "var(--text-muted)" }}>
                / 100
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <RiskTierBadge tier={liveReport.tier} />
            <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              Route: <strong style={{ color: "var(--text-primary)" }}>{liveReport.tier.gatekeeperAction}</strong>
            </p>
            <DossierStamp
              satisfiedCount={liveReport.evidenceChecklist.filter((e) => e.satisfied).length}
              totalCriteriaCount={liveReport.evidenceChecklist.length}
              tariffVarianceUsd={liveReport.tariffVarianceUsd}
              rulesEvaluatedCount={liveReport.rulesEvaluatedCount}
            />
          </div>

          <dl
            className="grid grid-cols-3 gap-2 border p-3 text-center text-xs"
            style={{
              borderRadius: "var(--radius-sm)",
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-subtle)",
            }}
          >
            <div>
              <dt className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Clinical code
              </dt>
              <dd className="tabular-nums text-base font-bold">{liveReport.subScores.clinicalCode}</dd>
            </div>
            <div>
              <dt className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Cross-claim
              </dt>
              <dd className="tabular-nums text-base font-bold">{liveReport.subScores.crossClaim}</dd>
            </div>
            <div>
              <dt className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                DUR
              </dt>
              <dd className="tabular-nums text-base font-bold">{liveReport.subScores.dur}</dd>
            </div>
          </dl>

          {fix ? (
            <div
              className="space-y-2.5 border p-3.5"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--accent-primary)",
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent-on-soft)",
              }}
            >
              <p className="text-xs font-bold">Suggested alignment</p>
              <p className="text-xs leading-relaxed">{fix.summary}</p>
              <button
                type="button"
                onClick={handleApplyFix}
                className="dossier-transition inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-2 text-xs font-bold"
                style={{
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-on-primary)",
                }}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{fixActionLabel(fix, draft.claim.drgCode)}</span>
              </button>
            </div>
          ) : null}

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
              Findings ({liveReport.findings.length})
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
                <span>No findings. Clinical code, cross-claim, and DUR rules passed.</span>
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

          {liveReport.evidenceChecklist.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                Substantiation checklist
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
                        <span className="font-mono-code">{item.icd10Code}</span> · {item.requirementLabel}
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

          {canSubmit ? (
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
                  ? "Submit to payer"
                  : "Submit as coded (pends for payer review)"}
              </span>
            </button>
          ) : (
            <div
              className="space-y-2.5 border p-3 text-xs"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--border-strong)",
                backgroundColor: "var(--bg-subtle)",
              }}
            >
              <p className="flex items-center gap-2 font-semibold">
                <LockKeyhole className="h-4 w-4 shrink-0" aria-hidden="true" />
                Submission is limited to HC · {OPERATORS.HC.title}.
              </p>
              <button
                type="button"
                onClick={() => setActiveRole("HC")}
                className="dossier-transition inline-flex min-h-[44px] w-full items-center justify-center border px-3.5 text-xs font-bold"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--accent-primary)",
                  backgroundColor: "var(--accent-soft)",
                  color: "var(--accent-on-soft)",
                }}
              >
                Switch to HC · {OPERATORS.HC.title}
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
