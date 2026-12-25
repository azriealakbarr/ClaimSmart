"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Pill,
  Plus,
  Send,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { WorkspaceSkeleton } from "@/components/shell/workspace-skeleton";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { GeminiStatus } from "@/components/ui/gemini-status";
import { PermissionNotice } from "@/components/ui/permission-notice";
import { DossierStamp, FhirRefTag, RiskTierBadge } from "@/components/ui/risk-badge";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { errorMessage, isForbidden, type PreviewOutcome } from "@/lib/data/types";
import { FORMULARY_CATALOG, ICD10_CATALOG } from "@/lib/demo/knowledge-base";
import { OPERATORS } from "@/lib/demo/operators";
import { useSandbox } from "@/lib/demo/store";
import { geminiToggleCopy, previewBanner } from "@/lib/demo/gemini-copy";
import { useDraftReport } from "@/lib/demo/use-draft-report";
import {
  applySuggestedClinicalFix,
  fixActionLabel,
  type ExplainableAuditReport,
} from "@/lib/engine/audit-claim";
import type { ClarificationDraft } from "@/lib/engine/clinical-clarification";
import { DUR_CATEGORY_LABELS } from "@/lib/engine/dur-engine";
import { ClaimBundleSchema, type ClaimBundle } from "@/lib/fhir/schemas";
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

const NOTE_MAX_CHARS = 500;

const SIGNAL_LABELS = [
  ["assertsHemodynamicStability", "Stability asserted"],
  ["negatesShockOrHypotension", "Shock negated"],
  ["mentionsMildDehydrationOnly", "Mild dehydration"],
  ["mentionsShockResuscitation", "Resuscitation"],
] as const;

function outcomeNote(fastTrack: boolean, score: number): string {
  return fastTrack
    ? `Submitted at risk ${score}: fast-track.`
    : `Submitted as coded at risk ${score}: pended for payer review.`;
}

/** AI mode pill: a travelling sheen while a request streams, then the mode the response reports. */
function ModePill({
  label,
  live,
  pending,
  pendingLabel,
}: {
  label: string;
  live: boolean;
  pending: boolean;
  pendingLabel: string;
}) {
  return (
    <span className="mode-pill" data-state={pending ? "pending" : live ? "live" : "idle"} aria-live="polite">
      <span className="mode-pill-dot" aria-hidden="true" />
      <span key={pending ? "pending" : label} className="mode-pill-label">
        {pending ? pendingLabel : label}
      </span>
    </span>
  );
}

/** Checklist header: satisfied criteria over total, with a bar that eases to the new share. */
function SubstantiationProgress({ satisfied, total }: { satisfied: number; total: number }) {
  const share = total > 0 ? satisfied / total : 0;
  const tone = total > 0 && satisfied === total ? "fast" : satisfied === 0 ? "crit" : "warn";
  return (
    <div className="substantiation-head">
      <div className="flex items-baseline justify-between gap-2">
        <h3 id="substantiation-heading" className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>
          Substantiation checklist
        </h3>
        <span className="font-mono-code tabular-nums text-[11px] font-semibold">
          <AnimatedNumber value={satisfied} /> / {total} criteria met
        </span>
      </div>
      <div
        className="substantiation-bar"
        data-tone={tone}
        role="progressbar"
        aria-labelledby="substantiation-heading"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={satisfied}
        aria-valuetext={`${satisfied} of ${total} criteria met`}
      >
        <span className="substantiation-fill" style={{ transform: `scaleX(${share})` }} />
      </div>
    </div>
  );
}

export function CoderWorkspace() {
  const searchParams = useSearchParams();
  const {
    items,
    submitClaim,
    activeRole,
    previewClaim,
    mode,
    gemini,
    draftClarification,
  } = useSandbox();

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
  const [statusBanner, setStatusBanner] = useState<{
    text: string;
    queueLink: boolean;
    tone?: "fast" | "warn";
  } | null>(null);
  const [apiLoading, setApiLoading] = useState<boolean>(false);
  const [useGeminiToggle, setUseGeminiToggle] = useState<boolean>(false);
  // Keyed by the exact draft it scored: background queue refreshes leave it alone, while an edit
  // or a different claim changes the key and drops it.
  const [serverPreview, setServerPreview] = useState<{ draftKey: string; outcome: PreviewOutcome } | null>(
    null
  );
  const [submitPending, setSubmitPending] = useState<boolean>(false);
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [queryDraft, setQueryDraft] = useState<ClarificationDraft | null>(null);
  const [queryNote, setQueryNote] = useState<string>("");
  const [queryPending, setQueryPending] = useState<boolean>(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const geminiConfigured = gemini.setup?.configured ?? null;
  useEffect(() => {
    if (geminiConfigured) setUseGeminiToggle(true);
  }, [geminiConfigured]);

  const storedItem = useMemo(
    () => items.find((i) => i.bundle.claim.claimId === selectedClaimId) ?? items[0] ?? null,
    [items, selectedClaimId]
  );
  // Re-seed the draft only when the stored bundle itself changes (a submit, verdict, or reset in
  // any tab), so live refreshes for other claims never discard unsaved edits.
  const storedBundleKey = storedItem ? JSON.stringify(storedItem.bundle) : null;

  useEffect(() => {
    if (!storedBundleKey) return;
    setDraft(ClaimBundleSchema.parse(JSON.parse(storedBundleKey)));
    setFormError(null);
    setQueryDraft(null);
    setQueryNote("");
    setQueryError(null);
  }, [storedBundleKey]);

  const draftReport = useDraftReport(draft, storedItem);
  const draftKey = useMemo(() => (draft ? JSON.stringify(draft) : null), [draft]);
  const liveReport =
    serverPreview && serverPreview.draftKey === draftKey ? serverPreview.outcome.report : draftReport.report;

  if (!draft || !liveReport) {
    return <WorkspaceSkeleton label="Loading claim" />;
  }

  const isCoder = activeRole === "HC";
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
    applyConditions(draft.conditions.filter((c) => c.id !== condId));
  };

  const handleVitalChange = (obsId: string, rawVal: string) => {
    setFormError(null);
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
    setDraft({
      ...draft,
      medicationRequests: draft.medicationRequests.filter((rx) => rx.id !== rxId),
    });
  };

  const handleApplyFix = () => {
    if (!fix) return;
    setFormError(null);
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
      const requested = useGeminiToggle && geminiConfigured === true;
      const outcome = await previewClaim(draft, requested);
      setServerPreview({ draftKey: JSON.stringify(draft), outcome });
      setStatusBanner({ ...previewBanner(outcome, requested), queueLink: false });
    } catch (error) {
      setFormError(`Pre-audit failed: ${errorMessage(error)}`);
    } finally {
      setApiLoading(false);
    }
  };

  const handleDraftQuery = async () => {
    setQueryPending(true);
    setQueryError(null);
    setCopied(false);
    try {
      const { draft: next } = await draftClarification(
        draft,
        "physician_query",
        useGeminiToggle && geminiConfigured === true
      );
      setQueryDraft(next);
      setQueryNote(next.memo);
    } catch (error) {
      setQueryError(`Query draft failed: ${errorMessage(error)}`);
    } finally {
      setQueryPending(false);
    }
  };

  const handleCopyQuery = async () => {
    try {
      await navigator.clipboard.writeText(queryNote);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setQueryError("Copy failed: clipboard access was blocked. Select the text and copy it manually.");
    }
  };

  const handleSubmitToPayer = async () => {
    setFormError(null);
    setForbiddenMessage(null);
    setSubmitPending(true);
    try {
      const outcome = await submitClaim(
        draft,
        queryNote.trim() || outcomeNote(liveReport.tier.code === "FAST_TRACK", liveReport.totalScore)
      );
      const fastTrack = outcome.verdict === "APPROVED_FAST_TRACK";
      setStatusBanner({
        text: fastTrack
          ? `${draft.claim.claimId} submitted at risk ${outcome.report.totalScore}: auto-approved on fast-track.`
          : `${draft.claim.claimId} submitted at risk ${outcome.report.totalScore}: pended for payer review with the evidence trail.`,
        queueLink: true,
      });
    } catch (error) {
      if (isForbidden(error)) setForbiddenMessage(error.message);
      else setFormError(`Submission failed: ${errorMessage(error)}`);
    } finally {
      setSubmitPending(false);
    }
  };

  const encounter = draft.encounter;
  const patient = draft.patient;
  const variance = liveReport.tariffVarianceUsd;
  const signals = liveReport.clinicalSignals;
  const geminiToggle = geminiToggleCopy(mode, gemini.setup);
  const checksFor = (predicate: (item: ExplainableAuditReport["evidenceChecklist"][number]) => boolean) =>
    liveReport.evidenceChecklist.filter(predicate);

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
          <h2 className="font-display text-2xl font-semibold leading-tight sm:text-[1.75rem]">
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
          className="flex items-center gap-2.5 p-3.5 text-sm font-medium"
          style={{
            borderRadius: "var(--radius-sm)",
            backgroundColor: "var(--tier-crit-bg)",
            color: "var(--tier-crit-fg)",
          }}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      {draftReport.error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm font-medium"
          style={{
            borderRadius: "var(--radius-sm)",
            backgroundColor: "var(--tier-crit-bg)",
            color: "var(--tier-crit-fg)",
          }}
        >
          <span className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Re-score failed: {draftReport.error} Showing the last server score.
          </span>
          <button
            type="button"
            onClick={draftReport.retry}
            className="inline-flex min-h-[44px] items-center text-xs font-bold underline underline-offset-4 lg:min-h-0"
          >
            Retry re-score
          </button>
        </div>
      ) : null}

      {statusBanner ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm font-medium"
          style={{
            borderRadius: "var(--radius-sm)",
            backgroundColor: statusBanner.tone === "warn" ? "var(--tier-warn-bg)" : "var(--tier-fast-bg)",
            color: statusBanner.tone === "warn" ? "var(--tier-warn-fg)" : "var(--tier-fast-fg)",
          }}
        >
          <div className="flex items-center gap-2">
            {statusBanner.tone === "warn" ? (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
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
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <section aria-labelledby="conditions-heading" className="ws-sheet">
            <div className="ws-sheet-head">
              <div className="ws-sheet-title">
                <Stethoscope className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <h2 id="conditions-heading">Coded diagnoses</h2>
                <span className="ws-resource">Condition</span>
              </div>
              <span className="font-mono-code tabular-nums text-xs" style={{ color: "var(--text-muted)" }}>
                {draft.claim.drgCode} · ${draft.claim.claimedTariffUsd.toLocaleString("en-US")}
              </span>
            </div>

            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">ICD-10</th>
                  <th scope="col">Role</th>
                  <th scope="col">Description</th>
                  <th scope="col">Evidence</th>
                  <th scope="col" className="cell-action">
                    <span className="sr-only">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {draft.conditions.map((cond) => {
                  const principal = cond.role === "primary";
                  const checks = checksFor((item) => item.icd10Code === cond.icd10Code);
                  const met = checks.filter((item) => item.satisfied).length;
                  const tone = checks.length === 0 ? undefined : met === checks.length ? "fast" : "crit";
                  return (
                    <tr key={cond.id}>
                      <th scope="row" className="cell-primary font-mono-code">
                        {cond.icd10Code}
                      </th>
                      <td data-label="Role">{principal ? "Principal" : "Secondary"}</td>
                      <td data-label="Description" className="cell-muted text-xs">
                        {cond.display}
                      </td>
                      <td data-label="Evidence">
                        <span className="ws-chip" data-tone={tone}>
                          {checks.length === 0 ? "No rubric" : `${met}/${checks.length} met`}
                        </span>
                      </td>
                      <td data-label="Remove" className="cell-action">
                        <button
                          type="button"
                          disabled={principal}
                          onClick={() => handleRemoveCondition(cond.id)}
                          aria-label={`Remove ${cond.icd10Code}`}
                          title={principal ? "The principal diagnosis stays on the claim" : `Remove ${cond.icd10Code}`}
                          className="icon-action"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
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
                style={softButtonStyle}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add code</span>
              </button>
            </div>
          </section>

          <section aria-labelledby="vitals-heading" className="ws-sheet">
            <div className="ws-sheet-head">
              <div className="ws-sheet-title">
                <h2 id="vitals-heading">Clinical indicators</h2>
                <span className="ws-resource">Observation · Procedure</span>
              </div>
            </div>

            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Observation</th>
                  <th scope="col">Value</th>
                  <th scope="col">Unit</th>
                  <th scope="col">Rubric check</th>
                </tr>
              </thead>
              <tbody>
                {draft.observations.map((obs) => {
                  const checks = checksFor((item) => item.fhirResourceRef === `Observation/${obs.id}`);
                  return (
                    <tr key={obs.id}>
                      <th scope="row" className="cell-primary">
                        <span className="flex flex-col">
                          <span>{obs.display}</span>
                          <span className="ws-resource font-normal">Observation/{obs.id}</span>
                        </span>
                      </th>
                      <td data-label="Value">
                        <input
                          id={`obs-${obs.id}`}
                          type="number"
                          step="0.1"
                          inputMode="decimal"
                          aria-label={`${obs.display} (${obs.unit})`}
                          value={obs.valueNumber}
                          onChange={(e) => handleVitalChange(obs.id, e.target.value)}
                          className="table-input"
                        />
                      </td>
                      <td data-label="Unit" className="font-mono-code cell-muted text-xs">
                        {obs.unit}
                      </td>
                      <td data-label="Rubric check">
                        {checks.length === 0 ? (
                          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                            Not cited
                          </span>
                        ) : (
                          <span className="flex flex-wrap justify-end gap-1 md:justify-start">
                            {checks.map((item) => (
                              <span key={item.id} className="ws-chip" data-tone={item.satisfied ? "fast" : "crit"}>
                                {item.icd10Code} {item.satisfied ? "met" : "not met"}
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <fieldset className="mt-5">
              <legend className="mb-1 text-xs font-bold" style={{ color: "var(--text-muted)" }}>
                Documented procedures
              </legend>
              <ul className="ws-list">
                {AVAILABLE_PROCEDURES.map((proc) => {
                  const checked = draft.procedures.some((p) => p.code === proc.code);
                  const inputId = `proc-toggle-${proc.code}`;
                  return (
                    <li key={proc.code}>
                      <label
                        htmlFor={inputId}
                        className="flex min-h-[44px] flex-wrap items-center gap-x-2.5 gap-y-1 py-2 text-xs font-medium"
                      >
                        <input
                          id={inputId}
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleProcedure(proc)}
                          className="h-4 w-4 shrink-0"
                        />
                        <span className="font-mono-code font-bold">{proc.code}</span>
                        <span className="min-w-0 flex-1" style={{ color: "var(--text-muted)" }}>
                          {proc.display}
                        </span>
                        {checked ? (
                          <span className="ws-chip" data-tone="fast">
                            Documented
                          </span>
                        ) : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          </section>

          <section aria-labelledby="dur-heading" className="ws-sheet">
            <div className="ws-sheet-head">
              <div className="ws-sheet-title">
                <Pill className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
                <h2 id="dur-heading">Discharge prescriptions</h2>
                <span className="ws-resource">MedicationRequest · DUR</span>
              </div>
            </div>

            {draft.medicationRequests.length === 0 ? (
              <p className="ws-empty">No prescriptions on this encounter.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Medication</th>
                    <th scope="col" className="numeric">
                      Dose
                    </th>
                    <th scope="col" className="numeric">
                      Doses/day
                    </th>
                    <th scope="col" className="numeric">
                      Supply
                    </th>
                    <th scope="col">DUR</th>
                    <th scope="col" className="cell-action">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {draft.medicationRequests.map((rx) => {
                    const ref = `MedicationRequest/${rx.id}`;
                    const alerts = liveReport.durAlerts.filter((alert) => alert.fhirRef.includes(ref));
                    return (
                      <tr key={rx.id}>
                        <th scope="row" className="cell-primary">
                          {rx.display}
                        </th>
                        <td data-label="Dose" className="numeric">
                          {rx.doseMg} mg
                        </td>
                        <td data-label="Doses/day" className="numeric">
                          {rx.dailyFrequency}
                        </td>
                        <td data-label="Supply" className="numeric">
                          {rx.daysSupply} days
                        </td>
                        <td data-label="DUR">
                          {alerts.length === 0 ? (
                            <span className="ws-chip" data-tone="fast">
                              Clear
                            </span>
                          ) : (
                            <span className="flex flex-wrap justify-end gap-1 md:justify-start">
                              {alerts.map((alert) => (
                                <span
                                  key={alert.id}
                                  className="ws-chip"
                                  data-tone={alert.severity === "CRITICAL" ? "crit" : "warn"}
                                  title={alert.detail}
                                >
                                  {DUR_CATEGORY_LABELS[alert.category]}
                                </span>
                              ))}
                            </span>
                          )}
                        </td>
                        <td data-label="Remove" className="cell-action">
                          <button
                            type="button"
                            onClick={() => handleRemoveMedication(rx.id)}
                            aria-label={`Remove ${rx.display}`}
                            className="icon-action"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
                  style={softButtonStyle}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add prescription</span>
                </button>
              </div>
            </form>
          </section>

          <SpotlightCard as="section" aria-labelledby="narrative-heading" className="ws-sheet">
            <div className="ws-sheet-head">
              <div className="ws-sheet-title">
                <h2 id="narrative-heading">Discharge summary</h2>
                <span className="ws-resource">Composition</span>
              </div>
              <GeminiStatus />
            </div>
            <label htmlFor="clinical-narrative-textarea" className="mt-1 block text-xs" style={{ color: "var(--text-muted)" }}>
              Narrative, de-identified
            </label>
            <textarea
              id="clinical-narrative-textarea"
              rows={4}
              value={draft.composition.clinicalNarrative}
              onChange={(e) => {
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
                  checked={useGeminiToggle && !geminiToggle.disabled}
                  disabled={geminiToggle.disabled}
                  onChange={(e) => setUseGeminiToggle(e.target.checked)}
                  className="h-4 w-4"
                />
                <span style={geminiToggle.disabled ? { color: "var(--text-muted)" } : undefined}>
                  {geminiToggle.label}
                </span>
              </label>

              <button
                type="button"
                disabled={apiLoading}
                aria-busy={apiLoading}
                onClick={handleRunServerApi}
                className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 py-1.5 text-xs font-bold lg:min-h-[40px]"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <span>{apiLoading ? "Running pre-audit..." : "Run pre-audit"}</span>
                <span className="font-mono-code text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                  {mode === "api" ? "POST /api/v1/claims/preview" : "Local engine"}
                </span>
              </button>
            </div>

            <div
              aria-live="polite"
              aria-labelledby="signals-heading"
              aria-busy={apiLoading}
              role="region"
              className="ai-region mt-4 space-y-2.5 border-t pt-4"
              data-pending={apiLoading && useGeminiToggle && geminiConfigured === true}
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="signals-heading" className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>
                  Extracted clinical signals
                </h3>
                <ModePill
                  label={signals.extractionMode}
                  live={signals.extractionMode === "gemini-structured"}
                  pending={apiLoading}
                  pendingLabel="Extracting signals"
                />
              </div>
              <ul className="flex flex-wrap gap-1.5" aria-label="Narrative assertions">
                {SIGNAL_LABELS.map(([key, label]) => (
                  <li key={key}>
                    <span className="ws-chip" data-tone={signals[key] ? "accent" : undefined}>
                      {label}: {signals[key] ? "yes" : "no"}
                    </span>
                  </li>
                ))}
              </ul>
              {signals.evidenceQuotes.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  No evidence quotes found in the narrative.
                </p>
              ) : (
                <ul className="flex flex-wrap gap-1.5" aria-label="Evidence quotes">
                  {signals.evidenceQuotes.map((quote) => (
                    <li key={quote} className="text-xs italic" style={{ color: "var(--text-primary)" }}>
                      &ldquo;{quote}&rdquo;
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 space-y-2.5 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>
                  <label htmlFor="physician-query-textarea">Physician query &amp; coder submission note</label>
                </h3>
                {queryDraft || queryPending ? (
                  <ModePill
                    label={queryDraft?.generationMode ?? ""}
                    live={queryDraft !== null && queryDraft.generationMode !== "deterministic-template"}
                    pending={queryPending}
                    pendingLabel="Drafting query"
                  />
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={queryPending}
                  onClick={() => void handleDraftQuery()}
                  className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 py-1.5 text-xs font-bold lg:min-h-[40px]"
                  style={softButtonStyle}
                >
                  {queryPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : null}
                  <span>{queryPending ? "Drafting..." : "Draft physician query"}</span>
                </button>
                <button
                  type="button"
                  disabled={queryNote.trim() === ""}
                  onClick={() => void handleCopyQuery()}
                  className="dossier-transition inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 py-1.5 text-xs font-bold lg:min-h-[40px]"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    borderColor: "var(--border-strong)",
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
              {queryError ? (
                <p role="alert" className="text-xs font-medium" style={{ color: "var(--tier-crit-fg)" }}>
                  {queryError}
                </p>
              ) : null}
              <textarea
                id="physician-query-textarea"
                rows={5}
                maxLength={NOTE_MAX_CHARS}
                value={queryNote}
                placeholder="Optional. Sent with the submission as the coder note."
                onChange={(e) => setQueryNote(e.target.value)}
                className="w-full border p-3 text-sm leading-relaxed"
                style={fieldStyle}
              />
              <p className="flex flex-wrap justify-between gap-2 text-[11px]" style={{ color: "var(--text-muted)" }}>
                <span>
                  {queryNote.trim() ? "Sent as the coder note on submit." : "Empty: submit uses the default routing note."}
                </span>
                <span className="font-mono-code tabular-nums">
                  {queryNote.length}/{NOTE_MAX_CHARS}
                </span>
              </p>
              {queryDraft && queryDraft.citedFhirRefs.length > 0 ? (
                <div className="flex flex-wrap gap-1" aria-label="Cited FHIR resources">
                  {queryDraft.citedFhirRefs.map((ref) => (
                    <FhirRefTag key={ref} reference={ref} />
                  ))}
                </div>
              ) : null}
            </div>
          </SpotlightCard>
        </div>

        {/* Right 5 cols: pre-submission result */}
        <aside aria-label="Pre-submission result" className="min-w-0 space-y-6 lg:sticky lg:top-20 lg:col-span-5">
          <section className="focal-card" aria-labelledby="verdict-heading">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="focal-eyebrow">PRE-SUBMISSION RESULT · {draft.claim.claimId}</p>
                <h2 id="verdict-heading" className="mt-1 text-base font-bold">
                  {liveReport.tier.gatekeeperAction}
                </h2>
                <p className="focal-muted mt-0.5 text-xs">Risk index 0-100, not fraud probability</p>
                <p className="focal-muted mt-1 flex min-h-4 items-center gap-1.5 text-[11px]" aria-live="polite">
                  {draftReport.pending ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                      Re-scoring on server
                    </>
                  ) : mode === "api" ? (
                    "Scored by /api/v1"
                  ) : (
                    "Scored by the local engine"
                  )}
                </p>
              </div>
              <div className="text-right">
                <AnimatedNumber
                  value={liveReport.totalScore}
                  className="focal-score block"
                  data-tone={liveReport.tier.tone}
                  style={{ opacity: draftReport.pending ? 0.6 : 1 }}
                />
                <span className="focal-eyebrow">/ 100</span>
              </div>
            </div>
            <div className="mt-3">
              <RiskTierBadge tier={liveReport.tier} />
            </div>
            <dl className="focal-grid">
              <div>
                <dt>Billed {draft.claim.drgCode}</dt>
                <dd>
                  <AnimatedNumber value={draft.claim.claimedTariffUsd} format="usd" />
                </dd>
              </div>
              <div>
                <dt>Base {draft.claim.baseDrgCode}</dt>
                <dd>${draft.claim.baseTariffUsd.toLocaleString("en-US")}</dd>
              </div>
              <div>
                <dt>Variance</dt>
                <dd data-tone={variance > 0 ? "crit" : "fast"}>
                  <AnimatedNumber value={Math.max(0, variance)} format="usd-delta" />
                </dd>
              </div>
            </dl>
            <dl className="focal-grid">
              <div>
                <dt>Clinical code</dt>
                <dd>
                  <AnimatedNumber value={liveReport.subScores.clinicalCode} />
                </dd>
              </div>
              <div>
                <dt>Cross-claim</dt>
                <dd>
                  <AnimatedNumber value={liveReport.subScores.crossClaim} />
                </dd>
              </div>
              <div>
                <dt>DUR</dt>
                <dd>
                  <AnimatedNumber value={liveReport.subScores.dur} />
                </dd>
              </div>
            </dl>
            <DossierStamp
              satisfiedCount={liveReport.evidenceChecklist.filter((e) => e.satisfied).length}
              totalCriteriaCount={liveReport.evidenceChecklist.length}
              tariffVarianceUsd={variance}
              rulesEvaluatedCount={liveReport.rulesEvaluatedCount}
            />
            <p className="font-mono-code focal-muted mt-3 break-all text-[11px]">
              Patient token {liveReport.patientPseudonymToken}
            </p>
          </section>

          <SpotlightCard className="ws-sheet space-y-5">
            {fix ? (
              <div
                className="space-y-2.5 p-3.5"
                style={{
                  borderRadius: "var(--radius-sm)",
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

            <div>
              <h3 className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>
                Findings ({liveReport.findings.length})
              </h3>
              {liveReport.findings.length === 0 ? (
                <p
                  className="mt-2 flex items-center gap-2 p-3 text-xs font-semibold"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    backgroundColor: "var(--tier-fast-bg)",
                    color: "var(--tier-fast-fg)",
                  }}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>No findings. Clinical code, cross-claim, and DUR rules passed.</span>
                </p>
              ) : (
                <ul className="ws-list">
                  {liveReport.findings.map((f) => (
                    <li key={f.id} className="py-3 text-xs">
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
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {liveReport.evidenceChecklist.length > 0 ? (
              <div>
                <SubstantiationProgress
                  satisfied={liveReport.evidenceChecklist.filter((item) => item.satisfied).length}
                  total={liveReport.evidenceChecklist.length}
                />
                <ul className="ws-list text-xs">
                  {liveReport.evidenceChecklist.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          <span className="font-mono-code">{item.icd10Code}</span> · {item.requirementLabel}
                        </p>
                        <p style={{ color: "var(--text-muted)" }}>{item.observedValueSummary}</p>
                      </div>
                      <span className="ws-chip shrink-0" data-tone={item.satisfied ? "fast" : "crit"}>
                        {item.satisfied ? "MET" : "MISSING"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {forbiddenMessage ? (
              <PermissionNotice
                message={forbiddenMessage}
                requiredRole="HC"
                onSwitched={() => setForbiddenMessage(null)}
              />
            ) : null}
            {!isCoder && !forbiddenMessage ? (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Acting as PA · {OPERATORS.PA.title}. Submission requires HC · {OPERATORS.HC.title}.
              </p>
            ) : null}
            <button
              type="button"
              disabled={submitPending || draftReport.pending}
              onClick={() => void handleSubmitToPayer()}
              className="dossier-transition inline-flex min-h-[46px] w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold hover:-translate-y-0.5 active:translate-y-0"
              style={{
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-on-primary)",
              }}
            >
              {submitPending ? (
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {submitPending
                  ? "Submitting..."
                  : liveReport.tier.code === "FAST_TRACK"
                    ? "Submit to payer"
                    : "Submit as coded (pends for payer review)"}
              </span>
            </button>
          </SpotlightCard>
        </aside>
      </div>
    </div>
  );
}
