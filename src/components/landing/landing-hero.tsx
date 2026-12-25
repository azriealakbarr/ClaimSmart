"use client";

import Link from "next/link";
import React from "react";
import { ArrowUpRight, ChevronDown, FileCheck2, Stethoscope } from "lucide-react";
import { PreAuditDossier } from "@/components/landing/pre-audit-dossier";
import { useScrollScene } from "@/components/landing/use-scroll-scene";

const MANIFESTO_LINES = [
  "Every day, hospitals submit thousands of inpatient claims",
  "whose billed DRG severity depends on a single secondary diagnosis.",
  "Vitals, laboratory values, procedures, and discharge notes",
  "already live inside the EHR, yet payers only audit after payout.",
  "ClaimSmart verifies the HL7 FHIR R4 bundle before submission,",
  "returning the exact missing resource to the hospital coder.",
] as const;

/**
 * Full-viewport obsidian clinical opening stage with live interactive PreAuditDossier,
 * followed by a scroll-choreographed manifesto band that transitions into the light ledger.
 */
export function LandingHero() {
  const { ref, activeStep } = useScrollScene<HTMLElement>(MANIFESTO_LINES.length);

  return (
    <>
      <section
        id="overview"
        aria-labelledby="hero-heading"
        className="cs-chamber landing-anchor-target"
      >
        <div className="cs-chamber-light" aria-hidden="true" />
        <div className="cs-chamber-grid" aria-hidden="true" />

        <div className="cs-chamber-inner mx-auto max-w-7xl px-4 sm:px-6">
          <div className="cs-chamber-rails">
            <p className="cs-rail-label">Casemix Pre-Audit · HL7 FHIR R4</p>
            <p className="cs-rail-label">HIRA-Inspired Real-Time DUR</p>
          </div>

          <div className="cs-chamber-headline">
            <h1 id="hero-heading" className="cs-chamber-title ledger-rise">
              <span className="block">Clinical evidence, verified</span>
              <span className="block">
                <em>before</em> the claim leaves.
              </span>
            </h1>
            <p className="cs-chamber-lede ledger-rise" style={{ "--stagger": 1 }}>
              Deterministic pre-payment audit across FHIR vitals, labs, procedures, and discharge narratives.
              Every risk score is explainable down to the source resource.
            </p>
            <div className="cs-chamber-actions ledger-rise" style={{ "--stagger": 2 }}>
              <Link href="/coder?claim=CLM-2026-0104" className="cs-btn-light tactile">
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                <span>Open Coder Pre-Audit</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/auditor" className="cs-btn-ghost tactile">
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>Inspect Payer Queue</span>
              </Link>
            </div>
          </div>

          <div className="cs-specimen-stage ledger-rise" style={{ "--stagger": 3 }}>
            <span className="cs-bracket cs-bracket-left" aria-hidden="true">
              [
            </span>
            <div className="cs-specimen-frame">
              <PreAuditDossier />
            </div>
            <span className="cs-bracket cs-bracket-right" aria-hidden="true">
              ]
            </span>
          </div>

          <div className="cs-chamber-cue">
            <a href="#manifesto" className="cs-scroll-cue" aria-label="Continue to clinical manifesto">
              <span className="font-mono-code text-[11px] uppercase tracking-[0.14em]">
                Scroll to trace the audit
              </span>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section
        ref={ref}
        id="manifesto"
        aria-labelledby="manifesto-heading"
        className="cs-manifesto landing-anchor-target"
      >
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="cs-manifesto-meta">
            <span className="eyebrow" style={{ color: "var(--accent-primary)" }}>
              01 · The Pre-Payment Gap
            </span>
            <span className="font-mono-code tabular-nums text-[12px]" style={{ color: "var(--text-muted)" }}>
              {String(activeStep + 1).padStart(2, "0")} / {String(MANIFESTO_LINES.length).padStart(2, "0")}
            </span>
          </div>

          <h2 id="manifesto-heading" className="sr-only">
            Why clinical claims require pre-payment FHIR verification
          </h2>

          <p className="cs-manifesto-lines" aria-live="off">
            {MANIFESTO_LINES.map((line, index) => (
              <span
                key={line}
                className="cs-manifesto-line"
                data-active={index <= activeStep}
                data-current={index === activeStep}
              >
                {line}{" "}
              </span>
            ))}
          </p>

          <dl className="cs-manifesto-facts">
            <div>
              <dt className="font-mono-code text-[11px] uppercase tracking-[0.1em]" style={{ color: "var(--text-muted)" }}>
                Scoring boundary
              </dt>
              <dd className="mt-1.5 text-sm font-semibold">
                100% deterministic TypeScript rule engine (0 to 100 risk index)
              </dd>
            </div>
            <div>
              <dt className="font-mono-code text-[11px] uppercase tracking-[0.1em]" style={{ color: "var(--text-muted)" }}>
                Privacy gate
              </dt>
              <dd className="mt-1.5 text-sm font-semibold">
                Salted SHA-256 patient pseudonyms before cross-facility lookup
              </dd>
            </div>
            <div>
              <dt className="font-mono-code text-[11px] uppercase tracking-[0.1em]" style={{ color: "var(--text-muted)" }}>
                Optional AI assist
              </dt>
              <dd className="mt-1.5 text-sm font-semibold">
                De-identified narrative signal extraction and clinician query drafts
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </>
  );
}
