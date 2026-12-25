"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileCode2, ShieldCheck } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { RiskTierBadge } from "@/components/ui/risk-badge";
import { SlidingTabs, type SlidingTabOption } from "@/components/ui/sliding-tabs";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import {
  auditFindingsBreakdown,
  formatValidatedAt,
  validateBundleText,
  type ValidationState,
} from "@/lib/fhir/validate-bundle";
import { DEFAULT_SANDBOX_SALT, pseudonymizePatientId } from "@/lib/privacy/pseudonymize";

/** `runCount` 0 means the preset was audited on load, before any click. */
interface ValidationMeta {
  runCount: number;
  validatedAt: string | null;
  isDirty: boolean;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

const MALFORMED_PRESET = "malformed";

const PRESET_OPTIONS: readonly SlidingTabOption<string>[] = [
  ...GOLDEN_CLAIM_BUNDLES.slice(0, 3).map((b) => ({
    id: b.claim.claimId,
    label: <span className="font-mono-code">{b.claim.claimId.slice(-4)}</span>,
    ariaLabel: `Load ${b.claim.claimId}`,
  })),
  { id: MALFORMED_PRESET, label: "Malformed sample", tone: "crit" },
];

export function FhirInspector() {
  const [rawJson, setRawJson] = useState<string>(() =>
    JSON.stringify(GOLDEN_CLAIM_BUNDLES[0], null, 2)
  );
  const [validationState, setValidationState] = useState<ValidationState>(() => validateBundleText(rawJson));
  const [validationMeta, setValidationMeta] = useState<ValidationMeta>({
    runCount: 0,
    validatedAt: null,
    isDirty: false,
  });

  const [activePreset, setActivePreset] = useState<string | null>(
    () => GOLDEN_CLAIM_BUNDLES[0]?.claim.claimId ?? null
  );
  const [sampleNationalId, setSampleNationalId] = useState<string>("SIM-ID-77201944");
  const [customSalt, setCustomSalt] = useState<string>(DEFAULT_SANDBOX_SALT);

  const pseudonymOutput = useMemo(() => {
    if (!sampleNationalId.trim()) return null;
    return pseudonymizePatientId(sampleNationalId, customSalt);
  }, [sampleNationalId, customSalt]);

  const ledgerMatches = pseudonymOutput
    ? HISTORICAL_CLAIM_LEDGER.filter(
        (h) =>
          pseudonymizePatientId(h.patientNationalIdRaw, customSalt).fullHashHex ===
          pseudonymOutput.fullHashHex
      ).length
    : 0;

  /** Every run, even on unchanged input, bumps the run number and stamps the time. */
  const runValidation = (inputText: string) => {
    setValidationState(validateBundleText(inputText));
    setValidationMeta((meta) => ({
      runCount: meta.runCount + 1,
      validatedAt: formatValidatedAt(new Date()),
      isDirty: false,
    }));
  };

  const runLabel =
    validationMeta.validatedAt === null
      ? null
      : `Run #${validationMeta.runCount} · Validated ${validationMeta.validatedAt}`;
  const breakdown = validationState.kind === "VALID" ? auditFindingsBreakdown(validationState.report) : null;

  const handleLoadScenario = (claimId: string) => {
    const found = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
    if (!found) return;
    const text = JSON.stringify(found, null, 2);
    setActivePreset(claimId);
    setRawJson(text);
    runValidation(text);
  };

  const handleLoadMalformed = () => {
    const broken = {
      resourceType: "Bundle",
      type: "collection",
      claim: {
        claimId: "CLM-BROKEN-99",
        drgCode: "DRG-391",
        drgTitle: "Malformed Test Claim",
        claimedTariffUsd: -100,
        baseDrgCode: "DRG-392",
        baseTariffUsd: 680,
        provenance: "custom_sandbox",
      },
      conditions: [],
    };
    const text = JSON.stringify(broken, null, 2);
    setActivePreset(MALFORMED_PRESET);
    setRawJson(text);
    runValidation(text);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left 7 cols: bundle JSON editor and schema validation */}
        <SpotlightCard
          as="section"
          aria-labelledby="fhir-validator-heading"
          className="space-y-4 border p-5 lg:col-span-7"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
              <h2 id="fhir-validator-heading" className="text-base font-bold">
                Bundle validation
              </h2>
              <span className="font-mono-code text-[11px]" style={{ color: "var(--text-muted)" }}>
                HL7 FHIR R4 · Zod
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <SlidingTabs
                ariaLabel="Load bundle"
                value={activePreset}
                onChange={(id) => (id === MALFORMED_PRESET ? handleLoadMalformed() : handleLoadScenario(id))}
                options={PRESET_OPTIONS}
              />
              <button
                type="button"
                onClick={() => {
                  setActivePreset(null);
                  setRawJson("");
                  runValidation("");
                }}
                className="dossier-transition min-h-[44px] border px-2.5 py-1 text-xs font-semibold lg:min-h-[36px]"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                Clear
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="fhir-json-textarea" className="block text-xs font-semibold">
              Bundle JSON
            </label>
            <p className="font-mono-code mb-1.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
              Patient · Encounter · Condition · Observation · Procedure · MedicationRequest · Composition
            </p>
            <textarea
              id="fhir-json-textarea"
              rows={18}
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setActivePreset(null);
                setValidationMeta((meta) => ({ ...meta, isDirty: true }));
              }}
              spellCheck={false}
              className="font-mono-code w-full border p-3 text-xs leading-relaxed"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--border-strong)",
                backgroundColor: "var(--bg-canvas)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => runValidation(rawJson)}
              className="dossier-transition inline-flex min-h-[44px] items-center justify-center px-5 py-2 text-xs font-bold"
              style={{
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-on-primary)",
              }}
            >
              Validate and audit
            </button>
            {validationMeta.isDirty ? (
              <span className="ws-chip" data-tone="warn">
                Edited · click Validate and audit
              </span>
            ) : null}
            <span aria-live="polite" className="font-mono-code tabular-nums text-[11px]" style={{ color: "var(--text-muted)" }}>
              {runLabel ?? ""}
            </span>
          </div>

          {validationState.kind === "EMPTY" ? (
            <div
              className="border border-dashed p-4 text-xs"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--border-strong)",
                color: "var(--text-muted)",
              }}
            >
              Editor is empty. Paste a FHIR R4 bundle or load a sample claim.
            </div>
          ) : validationState.kind === "ERROR" ? (
            <div
              role="alert"
              className="space-y-2 border p-4 text-xs"
              style={{
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--tier-crit-bg)",
                color: "var(--tier-crit-fg)",
                borderColor: "var(--tier-crit-fg)",
              }}
            >
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Schema rejected · {plural(validationState.issues.length, "issue")}</span>
              </div>
              <ul className="font-mono-code list-inside list-disc space-y-1 break-words">
                {validationState.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div
              role="status"
              className="space-y-2.5 border p-4 text-xs"
              style={{
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-strong)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold" style={{ color: "var(--tier-fast-fg)" }}>
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Schema valid · <AnimatedNumber value={validationState.report.rulesEvaluatedCount} />{" "}
                    {validationState.report.rulesEvaluatedCount === 1 ? "rule" : "rules"} evaluated
                  </span>
                </div>
                <RiskTierBadge
                  tier={validationState.report.tier}
                  score={validationState.report.totalScore}
                />
              </div>
              <p className="font-mono-code text-[11px]" style={{ color: "var(--text-primary)" }}>
                {validationState.resourceSummary}
              </p>
              <p className="font-mono-code break-all text-[11px]" style={{ color: "var(--text-muted)" }}>
                Rules {validationState.report.engineVersion} ·{" "}
                {plural(validationState.report.findings.length, "finding")} ·{" "}
                {validationState.report.patientPseudonymToken}
              </p>
              {breakdown ? (
                <div className="space-y-2 border-t pt-2.5" style={{ borderColor: "var(--border-subtle)" }}>
                  <h3 className="text-xs font-bold">Audit findings</h3>
                  {breakdown.clean ? (
                    <p style={{ color: "var(--tier-fast-fg)" }}>No clinical or DUR violations detected</p>
                  ) : null}
                  {breakdown.findings.length > 0 ? (
                    <ul className="space-y-1.5" aria-label="Rule findings">
                      {breakdown.findings.map((line) => (
                        <li key={line.key} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="ws-chip font-mono-code" data-tone={line.tone}>
                            {line.code}
                          </span>
                          <span className="min-w-0 flex-1" style={{ color: "var(--text-primary)" }}>
                            {line.title}
                          </span>
                          <span className="tabular-nums font-bold" style={{ color: `var(--tier-${line.tone}-fg)` }}>
                            {line.detail}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {breakdown.durAlerts.length > 0 ? (
                    <>
                      <h4 className="text-[11px] font-bold" style={{ color: "var(--text-muted)" }}>
                        DUR alerts
                      </h4>
                      <ul className="space-y-1.5" aria-label="DUR alerts">
                        {breakdown.durAlerts.map((line) => (
                          <li key={line.key} className="space-y-0.5">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="ws-chip font-mono-code" data-tone={line.tone}>
                                {line.code}
                              </span>
                              <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                                {line.title}
                              </span>
                            </div>
                            <p style={{ color: "var(--text-muted)" }}>{line.detail}</p>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </SpotlightCard>

        {/* Right 5 cols: salted SHA-256 pseudonymization */}
        <SpotlightCard
          as="section"
          aria-labelledby="privacy-inspector-heading"
          className="space-y-4 border p-5 lg:col-span-5"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-strong)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
              <h2 id="privacy-inspector-heading" className="text-base font-bold">
                Patient pseudonymization
              </h2>
            </div>
            <p className="font-mono-code mt-1.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
              SHA-256 (FIPS 180-4) · salt:ID to token · raw ID never indexed
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="raw-id-input" className="mb-1 block text-xs font-semibold">
                National ID (synthetic)
              </label>
              <input
                id="raw-id-input"
                type="text"
                value={sampleNationalId}
                onChange={(e) => setSampleNationalId(e.target.value)}
                placeholder="SIM-ID-77201944"
                autoComplete="off"
                className="font-mono-code min-h-[44px] w-full border px-3 py-2 text-xs"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
            </div>

            <div>
              <label htmlFor="salt-input" className="mb-1 block text-xs font-semibold">
                Network salt
              </label>
              <input
                id="salt-input"
                type="text"
                value={customSalt}
                onChange={(e) => setCustomSalt(e.target.value)}
                autoComplete="off"
                className="font-mono-code min-h-[44px] w-full border px-3 py-2 text-xs"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
            </div>
          </div>

          {pseudonymOutput ? (
            <dl
              className="space-y-2.5 border p-4 text-xs"
              style={{
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div>
                <dt className="font-semibold" style={{ color: "var(--text-muted)" }}>
                  Audit token
                </dt>
                <dd
                  key={pseudonymOutput.token}
                  className="hash-reveal font-mono-code mt-0.5 text-sm font-bold"
                  style={{ color: "var(--accent-primary)" }}
                >
                  {pseudonymOutput.token}
                </dd>
              </div>
              <div>
                <dt className="font-semibold" style={{ color: "var(--text-muted)" }}>
                  Cross-claim key (SHA-256)
                </dt>
                <dd key={pseudonymOutput.fullHashHex} className="hash-reveal font-mono-code mt-0.5 break-all text-[11px]">
                  {pseudonymOutput.fullHashHex}
                </dd>
              </div>
              <div className="flex items-baseline gap-2">
                <dt className="font-semibold" style={{ color: "var(--text-muted)" }}>
                  Paid-history matches
                </dt>
                <dd className="tabular-nums font-bold" style={{ color: "var(--text-primary)" }}>
                  <AnimatedNumber value={ledgerMatches} />
                </dd>
              </div>
            </dl>
          ) : (
            <div
              className="border border-dashed p-4 text-xs"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--border-strong)",
                color: "var(--text-muted)",
              }}
            >
              Enter an ID to compute its token.
            </div>
          )}
        </SpotlightCard>
      </div>
    </div>
  );
}
