import Link from "next/link";
import React from "react";

export function SiteFooter() {
  return (
    <footer
      className="border-t"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-sm font-semibold">
            ClaimSmart · HL7 FHIR R4 Pre-Payment Healthcare Audit &amp; Real-Time DUR Gatekeeper
          </p>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Built for GenHacks 2026 (Healthcare &amp; Environmental Track). All clinical encounters,
            patient initials, facility names, and DRG dollar tariffs are synthetic sandbox fixtures
            for demonstrating interoperability and deterministic clinical rule verification. No real
            patient health information (PHI/PII) is processed or stored.
          </p>
          <p className="font-mono-code text-[11px]" style={{ color: "var(--text-muted)" }}>
            References: HL7 FHIR Release 4 (v4.0.1) · Kim, Je, Park &amp; Lee (2021) Int. J. Qual.
            Health Care 33(3):mzab118 (South Korea HIRA DUR) · WHO World Health Report 2010 · OECD
            Tackling Wasteful Spending on Health (2017) ·
            Open-Source Stack: Next.js, React, TypeScript, Tailwind CSS, Zod, Vitest, Lucide.
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap gap-3 text-xs font-semibold">
          <Link
            href="/"
            className="dossier-transition underline-offset-4 hover:underline"
            style={{ color: "var(--accent-primary)" }}
          >
            Overview
          </Link>
          <Link
            href="/coder"
            className="dossier-transition underline-offset-4 hover:underline"
            style={{ color: "var(--accent-primary)" }}
          >
            Tier 1 Coder &amp; DUR
          </Link>
          <Link
            href="/auditor"
            className="dossier-transition underline-offset-4 hover:underline"
            style={{ color: "var(--accent-primary)" }}
          >
            Tier 2 Payer Cockpit
          </Link>
          <Link
            href="/fhir-inspector"
            className="dossier-transition underline-offset-4 hover:underline"
            style={{ color: "var(--accent-primary)" }}
          >
            FHIR &amp; Privacy Inspector
          </Link>
        </nav>
      </div>
    </footer>
  );
}
