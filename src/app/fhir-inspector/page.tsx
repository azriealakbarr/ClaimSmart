"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileCode2, ShieldCheck } from "lucide-react";
import { SimulatedSandboxBadge } from "@/components/shell/site-header";
import { RiskTierBadge } from "@/components/ui/risk-badge";
import { GOLDEN_CLAIM_BUNDLES, HISTORICAL_CLAIM_LEDGER } from "@/lib/demo/scenarios";
import { auditClaimBundle, type ExplainableAuditReport } from "@/lib/engine/audit-claim";
import { ClaimBundleSchema } from "@/lib/fhir/schemas";
import { DEFAULT_SANDBOX_SALT, pseudonymizePatientId } from "@/lib/privacy/pseudonymize";

export default function FhirInspectorPage() {
  const [rawJson, setRawJson] = useState<string>(() =>
    JSON.stringify(GOLDEN_CLAIM_BUNDLES[0], null, 2)
  );
  const [validationState, setValidationState] = useState<
    | { kind: "VALID"; report: ExplainableAuditReport; resourceSummary: string }
    | { kind: "ERROR"; issues: string[] }
    | { kind: "EMPTY" }
  >(() => {
    const first = GOLDEN_CLAIM_BUNDLES[0];
    if (!first) return { kind: "EMPTY" };
    const report = auditClaimBundle(first, HISTORICAL_CLAIM_LEDGER);
    return {
      kind: "VALID",
      report,
      resourceSummary: `${first.conditions.length} Condition, ${first.observations.length} Observation, ${first.procedures.length} Procedure, ${first.medicationRequests.length} MedicationRequest, 1 Composition`,
    };
  });

  // SHA-256 Privacy Pseudonymizer Playground
  const [sampleNationalId, setSampleNationalId] = useState<string>("SIM-ID-77201944");
  const [customSalt, setCustomSalt] = useState<string>(DEFAULT_SANDBOX_SALT);

  const pseudonymOutput = useMemo(() => {
    if (!sampleNationalId.trim()) return null;
    return pseudonymizePatientId(sampleNationalId, customSalt);
  }, [sampleNationalId, customSalt]);

  const runValidation = (inputText: string) => {
    if (!inputText.trim()) {
      setValidationState({ kind: "EMPTY" });
      return;
    }
    try {
      const parsedJson: unknown = JSON.parse(inputText);
      const checked = ClaimBundleSchema.safeParse(parsedJson);
      if (!checked.success) {
        setValidationState({
          kind: "ERROR",
          issues: checked.error.issues.map(
            (i) => `${i.path.join(".") || "root"}: ${i.message}`
          ),
        });
        return;
      }
      const b = checked.data;
      const report = auditClaimBundle(b, HISTORICAL_CLAIM_LEDGER);
      setValidationState({
        kind: "VALID",
        report,
        resourceSummary: `${b.conditions.length} Condition, ${b.observations.length} Observation, ${b.procedures.length} Procedure, ${b.medicationRequests.length} MedicationRequest, 1 Composition`,
      });
    } catch (err) {
      setValidationState({
        kind: "ERROR",
        issues: [err instanceof Error ? `JSON Syntax Error: ${err.message}` : "Invalid JSON syntax"],
      });
    }
  };

  const handleLoadScenario = (claimId: string) => {
    const found = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === claimId);
    if (!found) return;
    const text = JSON.stringify(found, null, 2);
    setRawJson(text);
    runValidation(text);
  };

  const handleInjectBrokenBundle = () => {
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
    setRawJson(text);
    runValidation(text);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="space-y-2 border-b pb-5" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="font-mono-code px-2 py-0.5 text-xs font-bold"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent-on-soft)",
              borderRadius: "var(--radius-xs)",
            }}
          >
            INTEROPERABILITY &amp; PRIVACY VERIFICATION
          </span>
          <SimulatedSandboxBadge />
        </div>
        <h1 className="font-serif-editorial text-3xl font-semibold">
          HL7 FHIR R4 Schema Validator &amp; SHA-256 Privacy Inspector
        </h1>
        <p className="max-w-3xl text-sm" style={{ color: "var(--text-muted)" }}>
          Inspect raw HL7 FHIR R4 JSON bundles, test strict Zod schema enforcement against
          malformed payloads, and verify irreversible salted SHA-256 patient identifier
          pseudonymization used for cross-facility claim matching.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Raw FHIR JSON Editor & Validator */}
        <section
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
                HL7 FHIR R4 Bundle Payload
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {GOLDEN_CLAIM_BUNDLES.slice(0, 3).map((b) => (
                <button
                  key={b.claim.claimId}
                  type="button"
                  onClick={() => handleLoadScenario(b.claim.claimId)}
                  className="dossier-transition font-mono-code min-h-[36px] border px-2.5 py-1 text-xs font-bold"
                  style={{
                    borderRadius: "var(--radius-xs)",
                    borderColor: "var(--border-strong)",
                    backgroundColor: "var(--bg-subtle)",
                  }}
                >
                  {b.claim.claimId.slice(-4)}
                </button>
              ))}
              <button
                type="button"
                onClick={handleInjectBrokenBundle}
                className="dossier-transition min-h-[36px] border px-2.5 py-1 text-xs font-bold"
                style={{
                  borderRadius: "var(--radius-xs)",
                  borderColor: "var(--tier-crit-fg)",
                  backgroundColor: "var(--tier-crit-bg)",
                  color: "var(--tier-crit-fg)",
                }}
              >
                Test Invalid Schema
              </button>
              <button
                type="button"
                onClick={() => {
                  setRawJson("");
                  runValidation("");
                }}
                className="dossier-transition min-h-[36px] border px-2.5 py-1 text-xs font-semibold"
                style={{
                  borderRadius: "var(--radius-xs)",
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                Clear
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="fhir-json-textarea" className="mb-1 block text-xs font-semibold">
              Editable FHIR R4 Bundle JSON (Patient, Encounter, Condition, Observation, Procedure, MedicationRequest, Composition)
            </label>
            <textarea
              id="fhir-json-textarea"
              rows={18}
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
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
            Validate FHIR R4 Bundle &amp; Execute Audit
          </button>

          {/* Validation Output State (Valid / Error / Empty) */}
          {validationState.kind === "EMPTY" ? (
            <div
              className="border border-dashed p-4 text-xs"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--border-strong)",
                color: "var(--text-muted)",
              }}
            >
              Payload editor is empty. Load one of the Golden FHIR presets above or paste a custom
              HL7 FHIR R4 JSON bundle to validate.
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
                <span>FHIR R4 Schema Validation Failed ({validationState.issues.length} issue(s))</span>
              </div>
              <ul className="font-mono-code list-inside list-disc space-y-1">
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
                  <span>Valid HL7 FHIR R4 Bundle ({validationState.report.rulesEvaluatedCount} checks evaluated)</span>
                </div>
                <RiskTierBadge
                  tier={validationState.report.tier}
                  score={validationState.report.totalScore}
                />
              </div>
              <p style={{ color: "var(--text-muted)" }}>
                Parsed Resources: <strong style={{ color: "var(--text-primary)" }}>{validationState.resourceSummary}</strong>
              </p>
              <p className="font-mono-code text-[11px]" style={{ color: "var(--text-muted)" }}>
                Engine: {validationState.report.engineVersion} · Findings:{" "}
                {validationState.report.findings.length} · Pseudonym:{" "}
                {validationState.report.patientPseudonymToken}
              </p>
            </div>
          )}
        </section>

        {/* Right 5 Cols: Salted SHA-256 Privacy Pseudonymizer */}
        <section
          aria-labelledby="privacy-inspector-heading"
          className="space-y-4 border p-5 lg:col-span-5"
          style={{
            borderRadius: "var(--radius-md)",
            borderColor: "var(--border-strong)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
            <ShieldCheck className="h-4 w-4" style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
            <h2 id="privacy-inspector-heading" className="text-base font-bold">
              Salted SHA-256 PII Pseudonymizer
            </h2>
          </div>

          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            To detect cross-hospital inpatient overlaps and duplicate 30-day chronic refills without
            sharing raw national identifiers across clinics, ClaimSmart hashes patient IDs using a
            network-wide cryptographic salt (FIPS 180-4 SHA-256) prior to indexing.
          </p>

          <div className="space-y-3">
            <div>
              <label htmlFor="raw-id-input" className="mb-1 block text-xs font-semibold">
                Simulated Raw Patient National Identifier
              </label>
              <input
                id="raw-id-input"
                type="text"
                value={sampleNationalId}
                onChange={(e) => setSampleNationalId(e.target.value)}
                placeholder="Enter synthetic ID (e.g. SIM-ID-77201944)"
                className="font-mono-code min-h-[42px] w-full border px-3 py-2 text-xs"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
            </div>

            <div>
              <label htmlFor="salt-input" className="mb-1 block text-xs font-semibold">
                Network Pseudonymization Salt
              </label>
              <input
                id="salt-input"
                type="text"
                value={customSalt}
                onChange={(e) => setCustomSalt(e.target.value)}
                className="font-mono-code min-h-[42px] w-full border px-3 py-2 text-xs"
                style={{
                  borderRadius: "var(--radius-sm)",
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              />
            </div>
          </div>

          {pseudonymOutput ? (
            <div
              className="space-y-2.5 border p-4 text-xs"
              style={{
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div>
                <span className="font-semibold" style={{ color: "var(--text-muted)" }}>
                  Display Audit Token:
                </span>
                <p className="font-mono-code mt-0.5 text-sm font-bold" style={{ color: "var(--accent-primary)" }}>
                  {pseudonymOutput.token}
                </p>
              </div>
              <div>
                <span className="font-semibold" style={{ color: "var(--text-muted)" }}>
                  Full 256-Bit SHA-256 Digest (Cross-Claim Key):
                </span>
                <p className="font-mono-code mt-0.5 break-all text-[11px]">
                  {pseudonymOutput.fullHashHex}
                </p>
              </div>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Historical Ledger Matches for this Digest:{" "}
                <strong style={{ color: "var(--text-primary)" }}>
                  {
                    HISTORICAL_CLAIM_LEDGER.filter(
                      (h) =>
                        pseudonymizePatientId(h.patientNationalIdRaw, customSalt).fullHashHex ===
                        pseudonymOutput.fullHashHex
                    ).length
                  }{" "}
                  prior claim record(s)
                </strong>
              </p>
            </div>
          ) : (
            <div
              className="border border-dashed p-4 text-xs"
              style={{
                borderRadius: "var(--radius-sm)",
                borderColor: "var(--border-strong)",
                color: "var(--text-muted)",
              }}
            >
              Enter a synthetic identifier above to compute its salted SHA-256 digest.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
