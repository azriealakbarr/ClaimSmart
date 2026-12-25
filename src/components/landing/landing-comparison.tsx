"use client";

import Link from "next/link";
import React from "react";
import { ArrowRight } from "lucide-react";
import { useFolioState } from "@/components/landing/folio-state";
import { useScrollScene } from "@/components/landing/use-scroll-scene";
import { WORKSPACE_PREVIEWS } from "@/components/landing/workspace-previews";

const LEDGER_COLUMNS = ["Claim scrubber", "Post-payment sampling", "ClaimSmart pre-audit"] as const;

const LEDGER_ROWS = [
  ["Intervention timing", "Syntax check before submit", "After payout", "Before submission, per claim"],
  ["Upcoding evidence", "ICD-10 format only", "Manual chart review on a sample", "Every claim against FHIR vitals, labs, procedures"],
  ["Cross-hospital stays", "Single-hospital view", "Batch reconciliation", "Salted SHA-256 pseudonym timeline"],
  ["Prescription DUR", "Not evaluated", "Retrospective utilization report", "Duplicate fill, quota and interaction check"],
  ["Dispute evidence", "Generic error codes", "Correspondence after denial", "FHIR resource trail with coder rebuttal"],
] as const;

/**
 * Section 4: open hairline comparison ledger, then the numbered workspace index. Hovering or
 * focusing a workspace row loads that workspace's live engine metrics into the traveling folio.
 */
export function LandingComparison() {
  const { setPreview } = useFolioState();
  const { ref } = useScrollScene<HTMLElement>(1, "enter");
  const highlight = LEDGER_COLUMNS.length - 1;

  return (
    <section ref={ref} id="comparison" aria-labelledby="comparison-heading" className="lx-compare landing-anchor">
      <p className="landing-eyebrow">04 · Architecture comparison</p>
      <h2 id="comparison-heading" className="landing-title">
        From syntax scrubbers to clinical evidence trails.
      </h2>

      <table className="lx-table">
        <caption className="sr-only">Comparison of claim scrubbers, post-payment sampling, and ClaimSmart pre-audit</caption>
        <thead>
          <tr>
            <th scope="col">Audit dimension</th>
            {LEDGER_COLUMNS.map((column, index) => (
              <th key={column} scope="col" data-highlight={index === highlight}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {LEDGER_ROWS.map(([dimension, ...cells], rowIndex) => (
            <tr key={dimension} style={{ "--i": rowIndex }}>
              <th scope="row">{dimension}</th>
              {cells.map((cell, index) => (
                <td key={LEDGER_COLUMNS[index]} data-label={LEDGER_COLUMNS[index]} data-highlight={index === highlight}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="lx-workspaces" aria-labelledby="workspaces-heading">
        <p className="landing-eyebrow">Live interactive workspaces</p>
        <h3 id="workspaces-heading" className="landing-title lx-workspaces-title">
          Three workspaces, one shared FHIR sandbox.
        </h3>
        <ol className="lw" onMouseLeave={() => setPreview(null)}>
          {WORKSPACE_PREVIEWS.map((workspace) => (
            <li key={workspace.href}>
              <Link
                href={workspace.href}
                className="lw-row"
                onMouseEnter={() => setPreview(workspace.href)}
                onFocus={() => setPreview(workspace.href)}
                onBlur={() => setPreview(null)}
              >
                <span className="lw-code">{workspace.code}</span>
                <span className="lw-main">
                  <span className="lw-title font-editorial">{workspace.title}</span>
                  <span className="lw-href">{workspace.href}</span>
                </span>
                <span className="lw-test">{workspace.test}</span>
                <span className="lw-metrics">
                  {workspace.metrics.map((metric) => (
                    <span key={metric.label} className="lw-metric" data-tone={metric.tone}>
                      {metric.label}
                    </span>
                  ))}
                </span>
                <span className="lw-go">
                  <span>Open</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
