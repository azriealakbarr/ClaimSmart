import Link from "next/link";
import React from "react";
import { ArrowUpRight } from "lucide-react";
import { ScrollScene } from "@/components/landing/scroll-scene";

const WORKSPACE_LINKS = [
  { href: "/coder", label: "Hospital Coder Pre-Audit" },
  { href: "/auditor", label: "Payer Auditor Queue" },
  { href: "/fhir-inspector", label: "FHIR R4 & Privacy Inspector" },
] as const;

const SECTION_LINKS = [
  { href: "/#overview", label: "Overview" },
  { href: "/#manifesto", label: "Pre-Payment Gap" },
  { href: "/#walkthrough", label: "4-Stage Walkthrough" },
  { href: "/#comparison", label: "Audit Comparison" },
  { href: "/#references", label: "References" },
] as const;

/**
 * Full-bleed Deep Clinical Teal architectural closing band for the landing route. The CLAIMSMART
 * wordmark slides and the symbol turns with `--scene-p` as the band scrolls into view.
 */
export function SiteFooter() {
  return (
    <footer className="cs-closing" aria-labelledby="closing-heading">
      <ScrollScene className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="cs-closing-top">
          <div className="cs-closing-cta">
            <p className="font-mono-code text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
              Simulated FHIR R4 Sandbox
            </p>
            <h2 id="closing-heading" className="cs-closing-title mt-3">
              Verify clinical evidence before adjudication, not after denial.
            </h2>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-white/80">
              Inspect a live upcoding flag on CLM-2026-0104, test real-time HIRA-style DUR alerts,
              or trace cross-facility overlaps in the shared sandbox.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link href="/coder?claim=CLM-2026-0104" className="cs-closing-btn tactile">
                <span>Launch Coder Pre-Audit</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/auditor" className="cs-closing-link">
                Open Payer Auditor Queue
              </Link>
            </div>
          </div>

          <nav className="cs-closing-nav" aria-label="Workspaces">
            <p className="cs-closing-nav-title">Workspaces</p>
            {WORKSPACE_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className="cs-closing-nav-link">
                {item.label}
              </Link>
            ))}
          </nav>

          <nav className="cs-closing-nav" aria-label="Page sections">
            <p className="cs-closing-nav-title">Sections</p>
            {SECTION_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className="cs-closing-nav-link">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="cs-giant-mark" aria-hidden="true">
          <svg className="cs-giant-symbol" viewBox="0 0 256 256">
            <path
              fill="currentColor"
              d="M82 58A46 46 0 0 1 174 58V82H198A46 46 0 0 1 198 174H174V198A46 46 0 0 1 82 198V174H58A46 46 0 0 1 58 82H82ZM53.19 135.79L101.19 179.79A16 16 0 0 0 121.71 180.72L197.71 122.72A16 16 0 0 0 178.29 97.28L112.94 147.16L74.81 112.21A16 16 0 0 0 53.19 135.79Z"
            />
          </svg>
          <span className="cs-giant-word">CLAIMSMART</span>
        </div>

        <div className="cs-closing-bottom">
          <span>ClaimSmart · Deterministic HL7 FHIR R4 Pre-Payment Audit &amp; Real-Time DUR</span>
          <span>Simulated FHIR Sandbox · Zero Real PHI · GenHacks 2026</span>
        </div>
      </ScrollScene>
    </footer>
  );
}
