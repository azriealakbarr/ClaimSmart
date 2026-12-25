import Link from "next/link";
import React from "react";
import { ArrowRight } from "lucide-react";
import { AuditWalkthrough } from "@/components/landing/audit-walkthrough";
import { Cite, REFERENCES } from "@/components/landing/citations";
import { LandingHero } from "@/components/landing/landing-hero";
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

const WORKSPACES: readonly { href: WorkspaceHref; code: string; title: string; test: string }[] = [
  {
    href: "/coder",
    code: "01",
    title: "Hospital coder pre-audit",
    test: "Open CLM-2026-0104, inspect the clinical substantiation checklist, align to DRG-392, and submit.",
  },
  {
    href: "/auditor",
    code: "02",
    title: "Payer auditor queue",
    test: "Filter pended claims by workflow status or risk tier, trace findings in the evidence graph, and record a decision.",
  },
  {
    href: "/fhir-inspector",
    code: "03",
    title: "FHIR R4 and privacy inspector",
    test: "Validate a bundle against the R4 Zod schema, review triggered rules, and inspect salted SHA-256 pseudonymization.",
  },
];

export default function HomePage() {
  return (
    <div>
      {/* 1 · Full-viewport obsidian clinical chamber + scroll-driven manifesto */}
      <LandingHero />

      {/* 2 · Sticky 4-stage scroll-choreographed FHIR R4 walkthrough */}
      <AuditWalkthrough />

      {/* 3 · Cited benchmarks, triage pipeline & comparison ledger */}
      <section
        id="comparison"
        aria-labelledby="comparison-heading"
        className="landing-anchor-target mx-auto mt-24 max-w-7xl px-4 sm:mt-32 sm:px-6"
      >
        <Reveal>
          <div className="border-t pt-12" style={{ borderColor: "var(--border-strong)" }}>
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <p className="eyebrow" style={{ color: "var(--accent-primary)" }}>
                  03 · Published Context
                </p>
                <h2
                  id="comparison-heading"
                  className="display-editorial mt-3 text-[1.9rem] leading-[1.12] sm:text-[2.35rem]"
                >
                  Why pre-payment verification matters.
                </h2>
                <p className="mt-4 text-[14px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  Quoted from public WHO, OECD, and HIRA publications. These figures establish the global
                  baseline and are not ClaimSmart pilot outcomes.
                </p>
              </div>
              <div className="lg:col-span-8">
                <dl className="grid grid-cols-1 gap-8 sm:grid-cols-3">
                  {BENCHMARKS.map((item) => (
                    <div
                      key={item.source}
                      className="border-t pt-4"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <dt className="font-mono-code text-[11px] uppercase tracking-[0.08em]" style={{ color: "var(--text-muted)" }}>
                        {item.source}
                        <Cite n={item.ref} />
                      </dt>
                      <dd className="tabular-nums mt-2 text-[2rem] font-bold leading-none tracking-tight">
                        {item.figure}
                      </dd>
                      <dd className="mt-2.5 text-[13px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                        {item.claim}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal className="mt-16">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-4" style={{ borderColor: "var(--border-subtle)" }}>
            <p className="eyebrow" style={{ color: "var(--text-muted)" }}>
              Deterministic Routing Flow · {CLAIMSMART_ENGINE_VERSION}
            </p>
            <p className="font-mono-code text-[12px]" style={{ color: "var(--text-muted)" }}>
              {GOLDEN_CLAIM_BUNDLES.length} synthetic FHIR R4 scenarios loaded
            </p>
          </div>
          <div className="mt-6">
            <TriagePipeline />
          </div>
        </Reveal>

        <Reveal className="mt-20">
          <div className="mb-6">
            <p className="eyebrow" style={{ color: "var(--accent-primary)" }}>
              Architecture Comparison
            </p>
            <h3 className="display-editorial mt-2 text-[1.6rem] leading-[1.15] sm:text-[2rem]">
              From syntax scrubbers to clinical evidence trails.
            </h3>
          </div>
          <div className="compare-wrap">
            <table className="compare-table">
              <caption className="sr-only">
                Comparison of claim scrubbers, post-payment sampling, and ClaimSmart pre-audit
              </caption>
              <thead>
                <tr>
                  <th scope="col">Audit dimension</th>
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
      </section>

      {/* 4 · Direct architectural workspace index */}
      <section aria-labelledby="workspaces-heading" className="mx-auto mt-24 max-w-7xl px-4 sm:mt-32 sm:px-6">
        <Reveal>
          <p className="eyebrow" style={{ color: "var(--accent-primary)" }}>
            04 · Live Interactive Workspaces
          </p>
          <h2 id="workspaces-heading" className="display-editorial mt-3 text-[1.9rem] leading-[1.12] sm:text-[2.35rem]">
            Three workspaces, one shared FHIR sandbox.
          </h2>
        </Reveal>
        <ul className="cs-workspace-ledger mt-10">
          {WORKSPACES.map((workspace, index) => (
            <li key={workspace.href}>
              <Reveal delay={index}>
                <Link href={workspace.href} className="cs-workspace-row">
                  <span className="font-mono-code tabular-nums text-xs font-semibold" style={{ color: "var(--accent-primary)" }}>
                    {workspace.code}
                  </span>
                  <span className="cs-workspace-row-main">
                    <span className="cs-workspace-row-title">{workspace.title}</span>
                    <span className="font-mono-code text-[12px]" style={{ color: "var(--text-muted)" }}>
                      {workspace.href}
                    </span>
                  </span>
                  <span className="text-[13px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {workspace.test}
                  </span>
                  <span className="cs-workspace-row-cta">
                    <span>Open</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* 5 · References and sandbox scope colophon */}
      <section
        id="references"
        aria-labelledby="colophon-heading"
        className="landing-anchor-target mx-auto mt-24 max-w-7xl border-t px-4 pb-20 pt-12 sm:mt-32 sm:px-6 sm:pb-24"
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
