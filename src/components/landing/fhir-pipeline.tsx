"use client";

import Link from "next/link";
import React, { useRef, useState } from "react";
import { FhirRefTag } from "@/components/ui/risk-badge";
import { GOLDEN_CLAIM_BUNDLES } from "@/lib/demo/scenarios";
import { workspaceTitle } from "@/lib/nav";
import type { ClaimBundle } from "@/lib/fhir/schemas";

interface PipelineStep {
  resource: string;
  role: string;
  reads: string;
  engine: string;
  references: (bundle: ClaimBundle) => string[];
}

const STEPS: readonly PipelineStep[] = [
  {
    resource: "Composition",
    role: "Discharge summary",
    reads: "Hemodynamic stability statements, negated shock findings, clinical course quotes",
    engine: "Module 1 · Clinical lexicon and evidence matcher",
    references: (b) => [`Composition/${b.composition.id}`],
  },
  {
    resource: "Observation",
    role: "Vitals and labs",
    reads: "Systolic BP, MAP, heart rate, temperature, WBC, serum lactate, SpO2",
    engine: "Module 1 · ICD-10 severity rubric",
    references: (b) => b.observations.map((o) => `Observation/${o.id}`),
  },
  {
    resource: "Procedure",
    role: "Interventions",
    reads: "Crystalloid bolus volume in mL, vasopressors, chest imaging",
    engine: "Module 1 · DRG upgrade substantiation",
    references: (b) => b.procedures.map((p) => `Procedure/${p.id}`),
  },
  {
    resource: "Encounter",
    role: "Episode index",
    reads: "Salted SHA-256 patient pseudonym, facility ID, admission interval",
    engine: "Module 2 · Cross-claim overlap and unbundling",
    references: (b) => [`Encounter/${b.encounter.id}`, `Patient/${b.patient.id}`],
  },
  {
    resource: "MedicationRequest",
    role: "Prescriptions",
    reads: "Active ingredient, daily mg dose, days supply, active fills at other facilities",
    engine: "Module 3 · HIRA-style real-time DUR",
    references: (b) => b.medicationRequests.map((m) => `MedicationRequest/${m.id}`),
  },
];

const REFERENCE_BUNDLE = GOLDEN_CLAIM_BUNDLES.find((b) => b.claim.claimId === "CLM-2026-0104");

export function FhirPipeline() {
  const [selected, setSelected] = useState(1);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const step = STEPS[selected] ?? STEPS[0];
  const references = step && REFERENCE_BUNDLE ? step.references(REFERENCE_BUNDLE) : [];

  const focusTab = (index: number) => {
    const next = (index + STEPS.length) % STEPS.length;
    setSelected(next);
    tabRefs.current[next]?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: STEPS.length - 1,
    };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    focusTab(target);
  };

  if (!step) return null;

  return (
    <div className="mt-12">
      <div
        role="tablist"
        aria-label="HL7 FHIR R4 resources"
        className="relative grid grid-cols-1 sm:grid-cols-5"
      >
        {/* Rail: hairline across the strip with a sliding accent segment on desktop */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 hidden h-px sm:block"
          style={{ backgroundColor: "var(--border-strong)" }}
        />
        <div
          aria-hidden="true"
          className="pipeline-rail absolute left-0 top-0 hidden h-[3px] -translate-y-px sm:block"
          style={{
            width: "20%",
            transform: `translateX(${selected * 100}%)`,
            backgroundColor: "var(--accent-primary)",
          }}
        />
        {STEPS.map((s, index) => {
          const active = index === selected;
          return (
            <button
              key={s.resource}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`fhir-tab-${index}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="fhir-step-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => setSelected(index)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className="dossier-transition group flex min-h-[56px] items-start gap-3 border-l-[3px] py-3 pl-4 pr-3 text-left sm:flex-col sm:gap-1.5 sm:border-l-0 sm:pl-0 sm:pt-5"
              style={{
                borderColor: active ? "var(--accent-primary)" : "var(--border-subtle)",
              }}
            >
              <span
                className="font-mono-code tabular-nums text-[12px] font-semibold"
                style={{ color: active ? "var(--accent-primary)" : "var(--text-muted)" }}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="flex flex-col gap-0.5">
                <span
                  className="font-mono-code text-[13px] font-semibold"
                  style={{ color: active ? "var(--text-primary)" : "var(--text-muted)" }}
                >
                  {s.resource}
                </span>
                <span
                  className="text-[13px] font-medium"
                  style={{ color: active ? "var(--text-primary)" : "var(--text-muted)" }}
                >
                  {s.role}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div
        id="fhir-step-panel"
        role="tabpanel"
        aria-labelledby={`fhir-tab-${selected}`}
        tabIndex={0}
        className="mt-6 grid grid-cols-1 gap-x-10 gap-y-6 border-t pt-6 md:grid-cols-12"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div key={`reads-${selected}`} className="ledger-rise md:col-span-5">
          <p className="eyebrow" style={{ color: "var(--text-muted)" }}>
            Read from {step.resource}
          </p>
          <p className="display-editorial mt-2 text-xl leading-snug sm:text-[1.6rem]">{step.reads}</p>
        </div>
        <div key={`engine-${selected}`} className="ledger-rise md:col-span-4" style={{ "--stagger": 1 }}>
          <p className="eyebrow" style={{ color: "var(--text-muted)" }}>
            Consumed by
          </p>
          <p className="mt-2 text-[15px] font-semibold" style={{ color: "var(--accent-primary)" }}>
            {step.engine}
          </p>
        </div>
        <div key={`refs-${selected}`} className="ledger-rise md:col-span-3" style={{ "--stagger": 2 }}>
          <p className="eyebrow" style={{ color: "var(--text-muted)" }}>
            In CLM-2026-0104
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {references.length === 0 ? (
              <span className="text-[13px]" style={{ color: "var(--text-muted)" }}>
                No {step.resource} resources in this bundle
              </span>
            ) : (
              references.map((ref) => <FhirRefTag key={ref} reference={ref} />)
            )}
          </div>
          <Link
            href="/fhir-inspector"
            className="rule-link mt-4 inline-flex min-h-[44px] items-center text-[13px] font-semibold"
            style={{ color: "var(--accent-primary)" }}
          >
            Open in {workspaceTitle("/fhir-inspector")}
          </Link>
        </div>
      </div>
    </div>
  );
}
