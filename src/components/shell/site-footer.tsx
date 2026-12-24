import Link from "next/link";
import React from "react";
import { WORKSPACE_NAV } from "@/lib/nav";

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
            ClaimSmart · HL7 FHIR R4 pre-payment claim audit and real-time DUR
          </p>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            GenHacks 2026, Healthcare &amp; Environmental track. Every patient, encounter,
            facility, and DRG tariff shown is synthetic. No patient health information is
            stored or processed.
          </p>
          <p className="font-mono-code text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
            References: HL7 FHIR Release 4 (v4.0.1) · HIRA DUR, South Korea (Kim, Je, Park &amp; Lee,
            2021, Int. J. Qual. Health Care 33(3):mzab118) · WHO (2010), World Health Report ·
            OECD (2017), Tackling Wasteful Spending on Health · Stack: Next.js, React,
            TypeScript, Tailwind CSS, Zod, Vitest, Lucide.
          </p>
        </div>

        <nav aria-label="Workspaces" className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
          {WORKSPACE_NAV.map((route) => (
            <Link
              key={route.href}
              href={route.href}
              className="dossier-transition inline-flex min-h-[44px] items-center underline-offset-4 hover:underline lg:min-h-0"
              style={{ color: "var(--accent-primary)" }}
            >
              {route.title}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
