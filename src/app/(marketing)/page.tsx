import React from "react";
import { AuditWalkthrough } from "@/components/landing/audit-walkthrough";
import { REFERENCES } from "@/components/landing/citations";
import { LandingHero } from "@/components/landing/landing-hero";
import { ManifestoReport } from "@/components/landing/manifesto-report";
import { ScrollScene } from "@/components/landing/scroll-scene";
import { TriagePipeline } from "@/components/landing/triage-pipeline";
import { WorkspaceLedger } from "@/components/landing/workspace-ledger";
import { FhirMarquee } from "@/components/ui/fhir-marquee";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { GOLDEN_CLAIM_BUNDLES } from "@/lib/demo/scenarios";
import { CLAIMSMART_ENGINE_VERSION } from "@/lib/engine/audit-claim";

const ENGINE_FACTS = [
  { term: "Scoring boundary", detail: "100% deterministic TypeScript rule engine (0 to 100 risk index)" },
  { term: "Privacy gate", detail: "Salted SHA-256 patient pseudonyms before cross-facility lookup" },
  { term: "Optional AI assist", detail: "De-identified narrative signal extraction and clinician query drafts" },
] as const;

const LEDGER_COLUMNS = ["Claim scrubber", "Post-payment sampling", "ClaimSmart pre-audit"] as const;

const LEDGER_ROWS = [
  ["Intervention timing", "Syntax check before submit", "After payout", "Before submission, per claim"],
  ["Upcoding evidence", "ICD-10 format only", "Manual chart review on a sample", "Every claim against FHIR vitals, labs, procedures"],
  ["Cross-hospital stays", "Single-hospital view", "Batch reconciliation", "Salted SHA-256 pseudonym timeline"],
  ["Prescription DUR", "Not evaluated", "Retrospective utilization report", "Duplicate fill, quota and interaction check"],
  ["Dispute evidence", "Generic error codes", "Correspondence after denial", "FHIR resource trail with coder rebuttal"],
] as const;

export default function HomePage() {
  return (
    <div>
      {/* 1 · Pinned obsidian stage: headline, evidence chips, interactive dossier */}
      <LandingHero />

      {/* 2 · Pinned report: manifesto lines and cited WHO / OECD / HIRA benchmarks */}
      <ManifestoReport />

      {/* 3 · Sticky 4-stage FHIR engine walkthrough */}
      <section
        id="walkthrough"
        aria-labelledby="walkthrough-heading"
        className="landing-anchor-target mx-auto max-w-7xl px-4 pt-20 sm:px-6 sm:pt-28"
      >
        <ScrollScene className="section-intro">
          <div className="scene-rise scene-drift" style={{ "--i": 0 }}>
            <p className="eyebrow" style={{ color: "var(--accent-primary)" }}>
              02 · FHIR Engine Walkthrough
            </p>
            <h2 id="walkthrough-heading" className="display-editorial mt-3 text-[1.9rem] leading-[1.12] sm:text-[2.35rem]">
              Four deterministic gates between the EHR and the payer.
            </h2>
          </div>
          <dl className="section-facts">
            {ENGINE_FACTS.map((fact, index) => (
              <div key={fact.term} className="scene-rise" style={{ "--i": index + 1 }}>
                <dt className="font-mono-code text-[11px] uppercase tracking-[0.1em]" style={{ color: "var(--text-muted)" }}>
                  {fact.term}
                </dt>
                <dd className="mt-1.5 text-sm font-semibold">{fact.detail}</dd>
              </div>
            ))}
          </dl>
        </ScrollScene>
        <AuditWalkthrough />
      </section>

      {/* 4 · Live FHIR resource marquee divider */}
      <ScrollScene className="mt-20 sm:mt-28">
        <FhirMarquee />
      </ScrollScene>

      {/* 5 · Triage routing and comparison ledger */}
      <section
        id="comparison"
        aria-labelledby="comparison-heading"
        className="landing-anchor-target mx-auto mt-20 max-w-7xl px-4 sm:mt-28 sm:px-6"
      >
        <ScrollScene className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <div className="scene-rise scene-drift lg:col-span-7" style={{ "--i": 0 }}>
            <p className="eyebrow" style={{ color: "var(--accent-primary)" }}>
              03 · Routing and Comparison
            </p>
            <h2 id="comparison-heading" className="display-editorial mt-3 text-[1.9rem] leading-[1.12] sm:text-[2.35rem]">
              From syntax scrubbers to clinical evidence trails.
            </h2>
          </div>
          <p className="scene-rise flex flex-col gap-1 lg:col-span-5 lg:items-end" style={{ "--i": 1 }}>
            <span className="eyebrow" style={{ color: "var(--text-muted)" }}>
              Deterministic Routing Flow · {CLAIMSMART_ENGINE_VERSION}
            </span>
            <span className="font-mono-code text-[12px]" style={{ color: "var(--text-muted)" }}>
              {GOLDEN_CLAIM_BUNDLES.length} synthetic FHIR R4 scenarios loaded
            </span>
          </p>
        </ScrollScene>

        <ScrollScene className="mt-8">
          <TriagePipeline />
        </ScrollScene>

        <ScrollScene className="mt-10">
          <SpotlightCard className="compare-wrap">
            <table className="compare-table">
              <caption className="sr-only">
                Comparison of claim scrubbers, post-payment sampling, and ClaimSmart pre-audit
              </caption>
              <thead>
                <tr>
                  <th scope="col">Audit dimension</th>
                  {LEDGER_COLUMNS.map((column, index) => (
                    <th
                      key={column}
                      scope="col"
                      data-col={index + 1}
                      data-highlight={index === LEDGER_COLUMNS.length - 1}
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LEDGER_ROWS.map(([dimension, ...cells], rowIndex) => (
                  <tr key={dimension} className="compare-row" style={{ "--i": rowIndex }}>
                    <th scope="row">{dimension}</th>
                    {cells.map((cell, index) => (
                      <td
                        key={LEDGER_COLUMNS[index]}
                        data-label={LEDGER_COLUMNS[index]}
                        data-col={index + 1}
                        data-highlight={index === cells.length - 1}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </SpotlightCard>
        </ScrollScene>
      </section>

      {/* 6 · Interactive workspace preview ledger */}
      <section aria-labelledby="workspaces-heading" className="mx-auto mt-24 max-w-7xl px-4 sm:mt-32 sm:px-6">
        <ScrollScene className="scene-rise scene-drift" style={{ "--i": 0 }}>
          <p className="eyebrow" style={{ color: "var(--accent-primary)" }}>
            04 · Live Interactive Workspaces
          </p>
          <h2 id="workspaces-heading" className="display-editorial mt-3 text-[1.9rem] leading-[1.12] sm:text-[2.35rem]">
            Three workspaces, one shared FHIR sandbox.
          </h2>
        </ScrollScene>
        <ScrollScene>
          <WorkspaceLedger />
        </ScrollScene>
      </section>

      {/* 7 · References and sandbox scope colophon */}
      <ScrollScene
        as="section"
        id="references"
        aria-labelledby="colophon-heading"
        className="landing-anchor-target mx-auto mt-24 max-w-7xl border-t px-4 pb-20 pt-12 sm:mt-32 sm:px-6 sm:pb-24"
        style={{ borderColor: "var(--border-strong)" }}
      >
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="scene-rise lg:col-span-7" style={{ "--i": 0 }}>
            <h2 id="colophon-heading" className="eyebrow" style={{ color: "var(--text-muted)" }}>
              References
            </h2>
            <ol className="mt-5 space-y-4">
              {REFERENCES.map((ref, index) => (
                <li key={ref.id} id={ref.id} className="landing-anchor-target flex gap-4 text-[13px] leading-relaxed">
                  <span
                    className="font-mono-code tabular-nums shrink-0 font-semibold"
                    style={{ color: "var(--accent-primary)" }}
                  >
                    [{index + 1}]
                  </span>
                  <span>
                    {ref.label}
                    <a
                      href={ref.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rule-link font-mono-code flex min-h-[44px] items-center break-all text-[12px]"
                      style={{ color: "var(--accent-primary)" }}
                    >
                      {ref.href.replace("https://", "")}
                    </a>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="scene-rise lg:col-span-4 lg:col-start-9" style={{ "--i": 1 }}>
            <h2 className="eyebrow" style={{ color: "var(--text-muted)" }}>
              Sandbox scope
            </h2>
            <p className="mt-5 text-[13px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
              Patients, encounters, facilities and DRG tariffs on this site are synthetic fixtures labelled
              Simulated FHIR Sandbox. No real PHI is processed or stored. Figures above are quoted from the
              cited sources and are not ClaimSmart results.
            </p>
          </div>
        </div>
      </ScrollScene>
    </div>
  );
}
