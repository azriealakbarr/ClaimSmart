import Link from "next/link";
import React from "react";
import { ArrowUpRight } from "lucide-react";
import { FolioDock } from "@/components/landing/living-claim-folio";
import { ScrollScene } from "@/components/landing/scroll-scene";

const WORKSPACE_LINKS = [
  { href: "/coder", label: "Hospital Coder Pre-Audit" },
  { href: "/auditor", label: "Payer Auditor Queue" },
  { href: "/fhir-inspector", label: "FHIR R4 & Privacy Inspector" },
] as const;

const SECTION_LINKS = [
  { href: "/#overview", label: "Overview" },
  { href: "/#manifesto", label: "Pre-Payment Gap" },
  { href: "/#walkthrough", label: "Audit Specimen" },
  { href: "/#context", label: "Published Context" },
  { href: "/#comparison", label: "Comparison" },
  { href: "/#references", label: "References" },
] as const;

/**
 * Section 6: full-bleed deep clinical teal closing band for `/`. The Living Claim Folio settles in
 * the dock beside the call to action. The edge-to-edge CLAIMSMART wordmark is centered on the
 * band and slides in with `--scene-p`, landing at exactly 0 once the band is fully revealed.
 * Sections lays its six links out as two columns of three, level with the three Workspaces rows.
 */
export function SiteFooter() {
  return (
    <footer className="lf-footer" aria-labelledby="closing-heading">
      <ScrollScene className="lf-footer-scene" mode="reveal">
        <div className="lf-footer-grid landing-wrap">
          <div className="lf-footer-cta">
            <p className="lf-footer-kicker">Simulated FHIR R4 Sandbox</p>
            <h2 id="closing-heading" className="lf-footer-title font-editorial">
              Verify clinical evidence before adjudication, not after denial.
            </h2>
            <p className="lf-footer-lead">
              Inspect the upcoding flag on CLM-2026-0104, test HIRA-style DUR alerts, or trace cross-facility overlaps
              in the shared sandbox.
            </p>
            <div className="lf-footer-actions">
              <Link href="/coder?claim=CLM-2026-0104" className="lf-footer-primary">
                <span>Launch Coder Pre-Audit</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/auditor" className="lf-footer-secondary">
                Open Payer Auditor Queue
              </Link>
            </div>
            <div className="lf-footer-navs">
              <nav aria-label="Workspaces">
                <p className="lf-footer-nav-title">Workspaces</p>
                <div className="lf-footer-nav-list">
                  {WORKSPACE_LINKS.map((item) => (
                    <Link key={item.href} href={item.href} className="lf-footer-link">
                      {item.label}
                    </Link>
                  ))}
                </div>
              </nav>
              <nav aria-label="Page sections">
                <p className="lf-footer-nav-title">Sections</p>
                <div className="lf-footer-nav-list lf-footer-nav-grid">
                  {SECTION_LINKS.map((item) => (
                    <Link key={item.href} href={item.href} className="lf-footer-link">
                      {item.label}
                    </Link>
                  ))}
                </div>
              </nav>
            </div>
          </div>
          <FolioDock station="verified" tilt={[4, -8, 3]} className="lf-footer-dock" />
        </div>

        <p className="lf-footer-word" aria-hidden="true">
          <span className="lf-footer-word-text">
            C<span className="lf-footer-word-l">L</span>AIMSMART
          </span>
        </p>

        <div className="lf-footer-base landing-wrap">
          <span>ClaimSmart · Deterministic HL7 FHIR R4 Pre-Payment Audit &amp; Real-Time DUR</span>
          <span>Simulated FHIR Sandbox · Zero Real PHI · GenHacks 2026</span>
        </div>
      </ScrollScene>
    </footer>
  );
}
