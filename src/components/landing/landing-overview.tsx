"use client";

import Link from "next/link";
import React from "react";
import { ArrowUpRight } from "lucide-react";
import { FolioDock, LivingClaimFolio } from "@/components/landing/living-claim-folio";
import { useScrollScene } from "@/components/landing/use-scroll-scene";
import { CLAIMSMART_ENGINE_VERSION } from "@/lib/engine/audit-claim";

const MANIFESTO_LINES = [
  "Every day, hospitals submit inpatient claims",
  "whose billed DRG severity rests on one secondary diagnosis.",
  "The vitals, labs, procedures and discharge notes",
  "already sit inside the EHR, yet payers audit after payout.",
  "ClaimSmart checks the HL7 FHIR R4 bundle before submission",
  "and hands the coder the exact resource that is missing.",
] as const;

const HERO_FACTS = [
  "Deterministic risk index, 0 to 100",
  "Salted SHA-256 patient pseudonyms",
  `Rule engine ${CLAIMSMART_ENGINE_VERSION}`,
] as const;

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Section 1: editorial hero on the paper canvas with the folio in its opening dock, then the
 * Pre-Payment Gap manifesto. Under the travel layout the manifesto pins while each line lights
 * with `--scene-p` and the folio glides into the dock beside it; elsewhere it reads in flow.
 */
export function LandingOverview() {
  const { ref, activeStep } = useScrollScene<HTMLElement>(MANIFESTO_LINES.length, "pinned", "midline");

  return (
    <>
      <section id="overview" aria-labelledby="hero-heading" className="lo-hero landing-anchor">
        <div className="lo-hero-grid landing-wrap">
          <div className="lo-hero-copy">
            <p className="landing-kicker">Pre-payment claim audit · HL7 FHIR R4 · HIRA-style DUR</p>
            <h1 id="hero-heading" className="landing-display">
              Clinical proof, verified <em>before</em> the claim leaves.
            </h1>
            <p className="landing-lead lo-hero-lead">
              ClaimSmart reads the vitals, labs, procedures and discharge notes already inside the FHIR bundle and
              checks them against every billed code. Each risk score traces back to the resource that set it.
            </p>
            <div className="lo-hero-actions">
              <Link href="/coder?claim=CLM-2026-0104" className="landing-pill" data-variant="primary">
                <span>Open Coder Pre-Audit</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/auditor" className="landing-pill" data-variant="secondary">
                <span>Inspect Payer Queue</span>
              </Link>
            </div>
            <ul className="lo-hero-facts">
              {HERO_FACTS.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </div>
          <FolioDock station="unaudited" tilt={[4, -10, 2]} className="lo-hero-dock" splashTarget>
            <LivingClaimFolio />
          </FolioDock>
        </div>
      </section>

      <section
        ref={ref}
        id="manifesto"
        aria-labelledby="manifesto-heading"
        className="lo-gap landing-anchor"
        style={{ "--n": MANIFESTO_LINES.length }}
      >
        <div className="lo-gap-frame">
          <div className="lo-gap-grid landing-wrap">
            <FolioDock station="gap" tilt={[3, 10, -3]} className="lo-gap-dock" />
            <div className="lo-gap-copy">
              <div className="lo-gap-meta">
                <h2 id="manifesto-heading" className="landing-eyebrow">
                  01 · The pre-payment gap
                </h2>
                <span className="lo-gap-counter" aria-hidden="true">
                  <span className="lo-gap-counter-now">{pad(activeStep + 1)}</span> / {pad(MANIFESTO_LINES.length)}
                </span>
              </div>
              <p className="lo-gap-lines">
                {MANIFESTO_LINES.map((line, index) => (
                  <span key={line} className="lo-gap-line" style={{ "--i": index }}>
                    {line}{" "}
                  </span>
                ))}
              </p>
              <span className="lo-gap-rule" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
