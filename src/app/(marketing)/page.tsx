import Link from "next/link";
import React from "react";
import { ArrowRight, FileCheck2, Stethoscope } from "lucide-react";
import { AuditWalkthrough } from "@/components/landing/audit-walkthrough";
import { Cite, REFERENCES } from "@/components/landing/citations";
import { PreAuditDossier } from "@/components/landing/pre-audit-dossier";
import { Reveal } from "@/components/landing/reveal";
import { TriagePipeline } from "@/components/landing/triage-pipeline";
import { GOLDEN_CLAIM_BUNDLES } from "@/lib/demo/scenarios";
import { CLAIMSMART_ENGINE_VERSION } from "@/lib/engine/audit-claim";
import type { WorkspaceHref } from "@/lib/nav";

const BENCHMARKS = [
  {
    figure: "20 to 40%",
    source: "WHO, 2010",
    claim: "of health-sector resources estimated lost to inefficiency worldwide.",
    ref: 1,
  },
  {
    figure: "Up to 1/5",
    source: "OECD, 2017",
    claim: "of health spending in OECD countries could be channelled to better use.",
    ref: 2,
  },
  {
    figure: "Since 2010",
    source: "HIRA DUR, 2021",
    claim: "Korea has screened prescriptions nationwide for interactions and duplication at the point of care.",
    ref: 3,
  },
] as const;

const LEDGER_COLUMNS = ["Claim scrubber", "Post-payment sampling", "ClaimSmart pre-audit"] as const;

const LEDGER_ROWS = [
  ["Intervention timing", "Syntax check before submit", "After payout", "Before submission, per claim"],
  ["Upcoding evidence", "ICD-10 format only", "Manual chart review on a sample", "Every claim against FHIR vitals, labs, procedures"],
  ["Cross-hospital stays", "Single-hospital view", "Batch reconciliation", "Salted SHA-256 pseudonym timeline"],
  ["Prescription DUR", "Not evaluated", "Retrospective utilization report", "Duplicate fill, quota and interaction check"],
  ["Dispute evidence", "Generic error codes", "Correspondence after denial", "FHIR resource trail with coder rebuttal"],
] as const;

const WORKSPACES: readonly { href: WorkspaceHref; title: string; test: string }[] = [
  {
    href: "/coder",
    title: "Hospital coder pre-audit",
    test: "Open CLM-2026-0104, read the substantiation checklist, align to DRG-392 and submit.",
  },
  {
    href: "/auditor",
    title: "Payer auditor queue",
    test: "Triage pended claims by tier, trace a finding through the evidence graph, record a decision.",
  },
  {
    href: "/fhir-inspector",
    title: "FHIR R4 and privacy inspector",
    test: "Validate a bundle against the R4 schema and watch a national ID become a salted token.",
  },
];

export default function HomePage() {
  return (
    <div className="pb-24">
      {/* 1 · Editorial hero (7/5) with the live dossier */}
      <section
        id="overview"
        aria-labelledby="hero-heading"
        className="landing-anchor-target hero-ambient mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-20"
      >
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7 lg:pt-6">
            <p className="eyebrow ledger-rise" style={{ color: "var(--accent-primary)" }}>
              Casemix Pre-Audit · HL7 FHIR R4 · Real-Time DUR
            </p>

            <h1
              id="hero-heading"
              className="display-editorial ledger-rise mt-6 text-[2.5rem] leading-[1.05] sm:text-[3.4rem] lg:text-[3.9rem]"
              style={{ "--stagger": 1 }}
            >
              Clinical evidence, checked <em>before</em> the claim leaves the hospital.
            </h1>

            <p
              className="lede ledger-rise mt-7 max-w-[34rem] text-[17px] leading-[1.65]"
              style={{ "--stagger": 2, color: "var(--text-muted)" }}
            >
              ClaimSmart reads the FHIR R4 bundle behind each claim and tests billed ICD-10 and DRG
              severity against recorded vitals, procedures and the discharge narrative. Gaps return to
              the coder with the exact resource that failed.
            </p>

            <div className="ledger-rise mt-9 flex flex-wrap items-center gap-3" style={{ "--stagger": 3 }}>
              <Link
                href="/coder?claim=CLM-2026-0104"
                className="tactile inline-flex min-h-[48px] items-center gap-2 px-5 text-sm font-semibold"
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-on-primary)",
                  borderRadius: "var(--radius-sm)",
                  boxShadow: "var(--shadow-lift)",
                }}
              >
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                <span>Open Coder Pre-Audit</span>
              </Link>
              <Link
                href="/auditor"
                className="tactile inline-flex min-h-[48px] items-center gap-2 border px-5 text-sm font-semibold"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                  borderColor: "var(--border-strong)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>Inspect Payer Queue</span>
              </Link>
            </div>

            <TriagePipeline />

            <dl
              className="hero-facts ledger-rise mt-12 grid grid-cols-1 border-t sm:grid-cols-3"
              style={{ "--stagger": 4, borderColor: "var(--border-strong)" }}
            >
              <div>
                <dt>Sandbox</dt>
                <dd>{GOLDEN_CLAIM_BUNDLES.length} simulated FHIR R4 claim bundles</dd>
              </div>
              <div>
                <dt>Engines</dt>
                <dd>Clinical-code matcher, cross-claim timeline, real-time DUR</dd>
              </div>
              <div>
                <dt>Rules</dt>
                <dd className="font-mono-code text-[12px]">{CLAIMSMART_ENGINE_VERSION}</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-5">
            <PreAuditDossier />
          </div>
        </div>
      </section>

      {/* 2 · Sticky 4-stage FHIR audit walkthrough */}
      <section
        id="walkthrough"
        aria-labelledby="walkthrough-heading"
        className="landing-anchor-target mt-24 border-y py-16 sm:mt-32 sm:py-24"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <p className="eyebrow lg:col-span-3 lg:pt-3" style={{ color: "var(--accent-primary)" }}>
              Audit walkthrough<Cite n={4} />
            </p>
            <div className="lg:col-span-9">
              <h2 id="walkthrough-heading" className="display-editorial text-[2rem] leading-[1.1] sm:text-[2.6rem]">
                Four gates between the chart and the payer.
              </h2>
              <p className="lede mt-4 max-w-[40rem] text-[15px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                Each claim arrives as a canonical R4 bundle. Every finding below is computed live from the
                sandbox fixtures and points back to the resource that produced it.
              </p>
            </div>
          </Reveal>
          <AuditWalkthrough />
        </div>
      </section>

      {/* 3 · Cited benchmarks and comparison ledger */}
      <section
        id="comparison"
        aria-labelledby="ledger-heading"
        className="landing-anchor-target mx-auto mt-24 max-w-7xl px-4 sm:mt-32 sm:px-6"
      >
        <dl className="grid grid-cols-1 border-t sm:grid-cols-3" style={{ borderColor: "var(--border-strong)" }}>
          {BENCHMARKS.map((b, index) => (
            <Reveal
              key={b.source}
              delay={index}
              className={`py-6 sm:pr-6 ${index > 0 ? "border-t sm:border-l sm:border-t-0 sm:pl-6" : ""}`}
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <dt className="tabular-nums text-[2rem] font-bold leading-none tracking-tight">{b.figure}</dt>
              <dd className="mt-3 text-[13px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                {b.claim}
                <span className="font-mono-code mt-2 flex items-center text-[11px] font-semibold uppercase tracking-wide">
                  {b.source}
                  <Cite n={b.ref} />
                </span>
              </dd>
            </Reveal>
          ))}
        </dl>

        <div className="mt-16 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          <Reveal className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">
              <p className="eyebrow" style={{ color: "var(--accent-primary)" }}>
                Comparison
              </p>
              <h2 id="ledger-heading" className="display-editorial mt-4 text-[2rem] leading-[1.1] sm:text-[2.4rem]">
                Checked before payment, with the evidence attached.
              </h2>
              <p className="lede mt-4 text-[15px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                Scrubbers check format. Sampling checks a fraction, after the money has moved. A pre-audit
                checks every claim against its own clinical record while it can still be corrected.
              </p>
            </div>
          </Reveal>

          <Reveal delay={1} className="lg:col-span-8">
            <div
              className="compare-wrap"
              role="region"
              aria-labelledby="ledger-heading"
              tabIndex={0}
            >
              <table className="compare-table">
                <caption className="sr-only">Audit approaches compared by dimension</caption>
                <thead>
                  <tr>
                    <th scope="col">Dimension</th>
                    {LEDGER_COLUMNS.map((column, index) => (
                      <th key={column} scope="col" data-highlight={index === LEDGER_COLUMNS.length - 1}>
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {LEDGER_ROWS.map(([dimension, ...cells], rowIndex) => (
                    <tr key={dimension} style={{ "--stagger": rowIndex }}>
                      <th scope="row">{dimension}</th>
                      {cells.map((cell, index) => (
                        <td
                          key={LEDGER_COLUMNS[index]}
                          data-label={LEDGER_COLUMNS[index]}
                          data-highlight={index === cells.length - 1}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 4 · Direct workspace entry strip */}
      <section aria-labelledby="workspaces-heading" className="mx-auto mt-24 max-w-7xl px-4 sm:mt-32 sm:px-6">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow" style={{ color: "var(--accent-primary)" }}>
              Workspaces
            </p>
            <h2 id="workspaces-heading" className="display-editorial mt-3 text-[1.8rem] leading-[1.15] sm:text-[2.2rem]">
              Three workspaces, one shared sandbox.
            </h2>
          </div>
        </Reveal>
        <ul className="workspace-strip mt-8">
          {WORKSPACES.map((workspace, index) => (
            <li key={workspace.href}>
              <Reveal delay={index} className="h-full">
                <Link href={workspace.href} className="workspace-entry">
                  <span className="font-mono-code text-[12px] font-semibold" style={{ color: "var(--accent-primary)" }}>
                    {workspace.href}
                  </span>
                  <span className="workspace-entry-title">{workspace.title}</span>
                  <span className="text-[13px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {workspace.test}
                  </span>
                  <span className="workspace-entry-cta">
                    Open workspace
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* 5 · Two-zone colophon: references and sandbox scope */}
      <section
        id="references"
        aria-labelledby="colophon-heading"
        className="landing-anchor-target mx-auto mt-24 max-w-7xl border-t px-4 pt-12 sm:mt-32 sm:px-6"
        style={{ borderColor: "var(--border-strong)" }}
      >
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 id="colophon-heading" className="eyebrow" style={{ color: "var(--text-muted)" }}>
              References
            </h2>
            <ol className="mt-5 space-y-4">
              {REFERENCES.map((ref, index) => (
                <li key={ref.id} id={ref.id} className="landing-anchor-target flex gap-4 text-[13px] leading-relaxed">
                  <span className="font-mono-code tabular-nums shrink-0 font-semibold" style={{ color: "var(--accent-primary)" }}>
                    [{index + 1}]
                  </span>
                  <span>
                    {ref.label}
                    <a
                      href={ref.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rule-link font-mono-code flex min-h-[44px] items-center text-[12px] break-all"
                      style={{ color: "var(--accent-primary)" }}
                    >
                      {ref.href.replace("https://", "")}
                    </a>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="lg:col-span-4 lg:col-start-9">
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
      </section>
    </div>
  );
}
