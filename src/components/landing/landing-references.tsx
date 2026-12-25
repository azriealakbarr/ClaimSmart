import React from "react";
import { REFERENCES } from "@/components/landing/citations";
import { SimulatedSandboxBadge } from "@/components/shell/sandbox-badge";

/** Section 5: numbered academic colophon on the left, Simulated FHIR Sandbox scope on the right. */
export function LandingReferences() {
  return (
    <section id="references" aria-labelledby="references-heading" className="lr landing-anchor">
      <div className="lr-refs">
        <h2 id="references-heading" className="landing-eyebrow">
          05 · References
        </h2>
        <ol className="lr-list">
          {REFERENCES.map((ref, index) => (
            <li key={ref.id} id={ref.id} className="landing-anchor">
              <span className="lr-num">[{index + 1}]</span>
              <span>
                {ref.label}
                <a href={ref.href} target="_blank" rel="noopener noreferrer" className="lr-link">
                  {ref.href.replace("https://", "")}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="lr-scope">
        <h2 className="landing-eyebrow">Sandbox scope</h2>
        <SimulatedSandboxBadge />
        <p>
          Patients, encounters, facilities and DRG tariffs on this site are synthetic fixtures labelled Simulated
          FHIR Sandbox. No real PHI is processed or stored. Figures in Published Context are quoted from the cited
          sources and are not ClaimSmart results.
        </p>
      </div>
    </section>
  );
}
