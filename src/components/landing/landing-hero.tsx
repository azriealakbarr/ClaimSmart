"use client";

import Link from "next/link";
import React, { useEffect } from "react";
import { ArrowUpRight, ChevronDown, FileCheck2, Stethoscope } from "lucide-react";
import { auditedGolden } from "@/components/landing/golden-audits";
import { PreAuditDossier } from "@/components/landing/pre-audit-dossier";
import { usePointerDrift } from "@/components/landing/use-pointer-drift";
import { useScrollScene } from "@/components/landing/use-scroll-scene";

const DAY_MS = 86_400_000;

interface EvidenceChip {
  resource: string;
  value: string;
  tone?: "crit" | "accent";
  side: "left" | "right";
  /** Vertical slot inside the specimen column, in percent. */
  top: number;
  /** Scattered offset and tilt at the top of the scene; chips settle to 0 as it advances. */
  x: number;
  y: number;
  r: number;
  depth: number;
}

function overlapDays(startA: string, endA: string, startB: string, endB: string): number {
  const start = Math.max(Date.parse(startA), Date.parse(startB));
  const end = Math.min(Date.parse(endA), Date.parse(endB));
  return end < start ? 0 : Math.round((end - start) / DAY_MS) + 1;
}

/** Every chip value is read from the golden fixtures and their engine reports. */
function buildChips(): EvidenceChip[] {
  const upcoded = auditedGolden("CLM-2026-0104");
  const interaction = auditedGolden("CLM-2026-0115");
  if (!upcoded) return [];
  const { bundle, report } = upcoded;
  const obs = (code: string) => bundle.observations.find((o) => o.code === code);
  const systolic = obs("systolic_bp");
  const diastolic = obs("diastolic_bp");
  const lactate = obs("lactate");
  const flagged = report.findings.find((f) => f.module === "CLINICAL_CODE_MATCHER");
  const flaggedCode = bundle.conditions.find((c) => flagged?.id.endsWith(c.icd10Code))?.icd10Code;
  const ketorolac = interaction?.bundle.medicationRequests.find((m) => m.genericIngredient === "ketorolac");
  const current = report.crossClaimTimeline.find((t) => t.isCurrentClaim);
  const overlap = report.crossClaimTimeline
    .filter((t) => !t.isCurrentClaim && current)
    .reduce(
      (days, t) => Math.max(days, current ? overlapDays(current.startDate, current.endDate, t.startDate, t.endDate) : 0),
      0
    );

  const chips: (EvidenceChip | null)[] = [
    systolic && diastolic
      ? { resource: "Observation/bp", value: `${systolic.valueNumber}/${diastolic.valueNumber} ${systolic.unit}`, side: "left", top: 6, x: -72, y: 64, r: -7, depth: 1.4 }
      : null,
    lactate
      ? { resource: "Observation/lactate", value: `${lactate.valueNumber} ${lactate.unit}`, side: "left", top: 38, x: -96, y: 20, r: 5, depth: 0.8 }
      : null,
    flagged && flaggedCode
      ? { resource: `Condition/${flaggedCode}`, value: `+${flagged.scoreContribution} pts`, tone: "crit", side: "left", top: 70, x: -60, y: -36, r: -4, depth: 1.1 }
      : null,
    ketorolac
      ? { resource: "MedicationRequest", value: `${ketorolac.genericIngredient[0]?.toUpperCase()}${ketorolac.genericIngredient.slice(1)} ${ketorolac.daysSupply}d`, side: "right", top: 10, x: 84, y: 56, r: 6, depth: 1.2 }
      : null,
    { resource: "Patient", value: report.patientPseudonymToken.split("...")[0] + "...", tone: "accent", side: "right", top: 42, x: 104, y: 12, r: -5, depth: 0.9 },
    { resource: "Encounter", value: `${overlap}d overlap`, side: "right", top: 74, x: 64, y: -44, r: 4, depth: 1.3 },
  ];
  return chips.filter((chip): chip is EvidenceChip => chip !== null);
}

const CHIPS = buildChips();

/**
 * Pinned obsidian opening stage. The frame sticks under the header, or by its bottom edge when it is
 * taller than the viewport (`--pin-gap`),
 * for an extra 55dvh while `--scene-p` settles the dossier, aligns the evidence chips and raises
 * the canvas curtain. `--mx` / `--my` add pointer drift on desktop. Natural stack below 1024px.
 */
export function LandingHero() {
  const { ref: sceneRef } = useScrollScene<HTMLElement>(1, "pinned");
  const frameRef = usePointerDrift<HTMLDivElement>();

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const measure = () => {
      frame.style.setProperty("--pin-gap", `${window.innerHeight - frame.offsetHeight}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [frameRef]);

  return (
    <section ref={sceneRef} id="overview" aria-labelledby="hero-heading" className="hero-scene landing-anchor-target">
      <div ref={frameRef} className="hero-frame">
        <div className="hero-light" aria-hidden="true" />

        <div className="hero-inner mx-auto max-w-7xl px-4 sm:px-6">
          <div className="cs-chamber-rails">
            <p className="cs-rail-label">Casemix Pre-Audit · HL7 FHIR R4</p>
            <p className="cs-rail-label">HIRA-Inspired Real-Time DUR</p>
          </div>

          <div className="hero-headline">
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

          <div className="hero-specimen ledger-rise" style={{ "--stagger": 3 }}>
            <ul className="hero-chips" aria-label="FHIR evidence read from the golden fixtures, Simulated FHIR Sandbox">
              {CHIPS.map((chip) => (
                <li
                  key={chip.resource}
                  className="hero-chip"
                  data-side={chip.side}
                  data-tone={chip.tone}
                  style={{
                    top: `${chip.top}%`,
                    "--chip-x": `${chip.x}px`,
                    "--chip-y": `${chip.y}px`,
                    "--chip-r": `${chip.r}deg`,
                    "--chip-depth": chip.depth,
                  }}
                >
                  <span className="hero-chip-resource">{chip.resource}</span>
                  <span className="hero-chip-value">{chip.value}</span>
                </li>
              ))}
            </ul>
            <span className="cs-bracket cs-bracket-left" aria-hidden="true">
              [
            </span>
            <div className="hero-dossier">
              <PreAuditDossier />
            </div>
            <span className="cs-bracket cs-bracket-right" aria-hidden="true">
              ]
            </span>
          </div>

          <div className="cs-chamber-cue">
            <a href="#manifesto" className="cs-scroll-cue" aria-label="Continue to the pre-payment gap report">
              <span className="font-mono-code text-[11px] uppercase tracking-[0.14em]">Scroll to trace the audit</span>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="hero-curtain" aria-hidden="true" />
      </div>
      <div className="hero-spacer" aria-hidden="true" />
    </section>
  );
}
