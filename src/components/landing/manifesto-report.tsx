"use client";

import React, { useEffect, useState } from "react";
import { Cite } from "@/components/landing/citations";
import { useScrollScene } from "@/components/landing/use-scroll-scene";
import { AnimatedNumber, type NumberFormat } from "@/components/ui/animated-number";
import { SpotlightCard } from "@/components/ui/spotlight-card";

const MANIFESTO_LINES = [
  "Every day, hospitals submit thousands of inpatient claims",
  "whose billed DRG severity depends on a single secondary diagnosis.",
  "Vitals, laboratory values, procedures, and discharge notes",
  "already live inside the EHR, yet payers only audit after payout.",
  "ClaimSmart verifies the HL7 FHIR R4 bundle before submission,",
  "returning the exact missing resource to the hospital coder.",
] as const;

interface Readout {
  from: number;
  to: number;
  format: NumberFormat;
}

/**
 * Figures, sources and citations are quoted verbatim from the publications in `REFERENCES`.
 * Meters draw the quoted share on a 0..1 rail; readouts restate the same figure, never a new one.
 */
const BENCHMARKS: readonly {
  figure: string;
  source: string;
  claim: string;
  ref: number;
  meter: { start: number; end: number; scale: [string, string] };
  readout: { label: string; prefix?: string; values: readonly Readout[] };
}[] = [
  {
    figure: "20 to 40%",
    source: "WHO, 2010",
    claim: "of health-sector resources estimated lost to inefficiency worldwide.",
    ref: 1,
    meter: { start: 0.2, end: 0.4, scale: ["0%", "100% of resources"] },
    readout: {
      label: "Estimated range",
      values: [
        { from: 0, to: 20, format: "percent" },
        { from: 0, to: 40, format: "percent" },
      ],
    },
  },
  {
    figure: "Up to 1/5",
    source: "OECD, 2017",
    claim: "of health spending in OECD countries could be channelled to better use.",
    ref: 2,
    meter: { start: 0, end: 0.2, scale: ["0%", "100% of spending"] },
    readout: { label: "Share of spending", values: [{ from: 0, to: 20, format: "percent" }] },
  },
  {
    figure: "Since 2010",
    source: "HIRA DUR, 2021",
    claim: "Korea has screened prescriptions nationwide for interactions and duplication at the point of care.",
    ref: 3,
    meter: { start: 0, end: 1, scale: ["2010 rollout", "2021 study"] },
    readout: { label: "Nationwide screening", prefix: "2010 to ", values: [{ from: 2010, to: 2021, format: "year" }] },
  },
];

/** Bands: 0 is the approach, 1..6 light one manifesto line each, two lines per benchmark card. */
const BAND_COUNT = MANIFESTO_LINES.length + 1;
const LINES_PER_CARD = MANIFESTO_LINES.length / BENCHMARKS.length;
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Pinned split report: the manifesto lights line by line on the left while the cited WHO, OECD and
 * HIRA cards fill their meters on the right. Line opacity, the progress rail and every meter read
 * `--scene-p` in CSS, so they track scrolling in both directions; React renders once per band.
 */
export function ManifestoReport() {
  const { ref, activeStep } = useScrollScene<HTMLElement>(BAND_COUNT, "stage");
  // Server HTML and the first client paint show settled readouts; the bands take over after mount.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const started = activeStep > 0;
  const line = Math.max(0, activeStep - 1);
  const focusCard = started ? Math.floor(line / LINES_PER_CARD) : -1;

  return (
    <section ref={ref} id="manifesto" aria-labelledby="manifesto-heading" className="report-scene landing-anchor-target">
      <div className="report-sticky">
        <div className="report-grid mx-auto max-w-7xl px-4 sm:px-6">
          <div className="report-copy">
            <div className="report-meta">
              <span className="eyebrow" style={{ color: "var(--accent-primary)" }}>
                01 · The Pre-Payment Gap
              </span>
              <span className="report-counter font-mono-code tabular-nums" aria-hidden="true">
                <span className="report-counter-current">{pad(line + 1)}</span>
                <span style={{ color: "var(--text-muted)" }}> / {pad(MANIFESTO_LINES.length)}</span>
              </span>
            </div>

            <h2 id="manifesto-heading" className="sr-only">
              Why clinical claims require pre-payment FHIR verification
            </h2>

            <div className="report-body">
              <span className="report-rail" aria-hidden="true">
                <span className="report-rail-fill" />
              </span>
              <p className="report-lines">
                {MANIFESTO_LINES.map((text, index) => (
                  <span
                    key={text}
                    className="report-line"
                    data-current={started && index === line}
                    style={{ "--i": index }}
                  >
                    {text}{" "}
                  </span>
                ))}
              </p>
            </div>

            <p className="report-note">
              Quoted from public WHO, OECD, and HIRA publications. These figures establish the global baseline and
              are not ClaimSmart pilot outcomes.
            </p>
          </div>

          <dl className="report-cards" aria-label="Published benchmarks">
            {BENCHMARKS.map((item, index) => {
              const reached = !mounted || index <= focusCard;
              return (
                <SpotlightCard
                  key={item.source}
                  className="report-card"
                  data-focus={index === focusCard}
                  style={{ "--i": index }}
                >
                  <dt className="report-card-source font-mono-code">
                    {item.source}
                    <Cite n={item.ref} />
                  </dt>
                  <dd className="report-card-figure tabular-nums">{item.figure}</dd>
                  <dd className="report-card-claim">{item.claim}</dd>
                  <dd className="report-meter" aria-hidden="true">
                    <span className="report-meter-track">
                      <span
                        className="report-meter-fill"
                        style={{ left: `${item.meter.start * 100}%`, width: `${(item.meter.end - item.meter.start) * 100}%` }}
                      />
                    </span>
                    <span className="report-meter-scale font-mono-code">
                      <span>{item.meter.scale[0]}</span>
                      <span>{item.meter.scale[1]}</span>
                    </span>
                    <span className="report-meter-readout font-mono-code tabular-nums">
                      <span>{item.readout.label}</span>
                      <span className="report-meter-value">
                        {item.readout.prefix}
                        {item.readout.values.map((readout, slot) => (
                          <React.Fragment key={slot}>
                            {slot > 0 ? " to " : null}
                            <AnimatedNumber
                              value={reached ? readout.to : readout.from}
                              format={readout.format}
                              durationMs={900}
                            />
                          </React.Fragment>
                        ))}
                      </span>
                    </span>
                  </dd>
                </SpotlightCard>
              );
            })}
          </dl>
        </div>
      </div>
    </section>
  );
}
