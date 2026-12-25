import React from "react";
import { Cite } from "@/components/landing/citations";
import { FolioDock } from "@/components/landing/living-claim-folio";
import { ScrollScene } from "@/components/landing/scroll-scene";
import { ScrollTicker } from "@/components/landing/scroll-ticker";

interface Spread {
  figure: string;
  source: string;
  claim: string;
  ref: number;
  /** Share of the 0..1 scale the cited figure covers, drawn on the hairline meter. */
  meter: { start: number; end: number; scale: readonly [string, string] };
  ticker: { parts: readonly { from: number; to: number }[]; prefix?: string; suffix?: string };
}

/** Figures, sources and citations are quoted from the publications in `REFERENCES`; tickers restate them. */
const SPREADS: readonly Spread[] = [
  {
    figure: "20 to 40%",
    source: "WHO, 2010",
    claim: "of health-sector resources are estimated to be lost to inefficiency worldwide.",
    ref: 1,
    meter: { start: 0.2, end: 0.4, scale: ["0%", "100% of resources"] },
    ticker: { parts: [{ from: 0, to: 20 }, { from: 0, to: 40 }], suffix: "%" },
  },
  {
    figure: "Up to 1/5",
    source: "OECD, 2017",
    claim: "of health spending in OECD countries could be channelled to better use.",
    ref: 2,
    meter: { start: 0, end: 0.2, scale: ["0%", "100% of spending"] },
    ticker: { parts: [{ from: 0, to: 20 }], suffix: "% of spending" },
  },
  {
    figure: "Since 2010",
    source: "HIRA DUR, 2021",
    claim: "Korea has screened prescriptions nationwide for interactions and duplication at the point of care.",
    ref: 3,
    meter: { start: 0, end: 1, scale: ["2010 rollout", "2021 study"] },
    ticker: { parts: [{ from: 2010, to: 2021 }], prefix: "2010 to " },
  },
];

/**
 * Section 3: Published Context on the open paper canvas. Three typographic spreads separated only
 * by 1px hairlines whose fills, meters and tickers scrub with `--scene-p`. The folio shrinks into
 * the narrow margin dock as a provenance stamp.
 */
export function LandingContext() {
  return (
    <section id="context" aria-labelledby="context-heading" className="lc landing-anchor">
      <div className="lc-grid landing-wrap">
        <div className="lc-rail">
          <FolioDock station="context" tilt={[0, 4, -4]} className="lc-dock" />
        </div>
        <div className="lc-body">
          <ScrollScene className="lc-head" mode="enter">
            <p className="landing-eyebrow">03 · Published context</p>
            <h2 id="context-heading" className="landing-title">
              The waste is documented. The missing piece is timing.
            </h2>
          </ScrollScene>

          <dl className="lc-spreads">
            {SPREADS.map((spread) => (
              <ScrollScene key={spread.source} className="lc-spread" mode="enter">
                <dt className="lc-figure font-editorial">{spread.figure}</dt>
                <dd className="lc-detail">
                  <span className="lc-source">
                    {spread.source}
                    <Cite n={spread.ref} />
                  </span>
                  <span className="lc-claim">{spread.claim}</span>
                  <span className="lc-meter" aria-hidden="true">
                    <span className="lc-meter-track">
                      <span
                        className="lc-meter-fill"
                        style={{
                          left: `${spread.meter.start * 100}%`,
                          width: `${(spread.meter.end - spread.meter.start) * 100}%`,
                        }}
                      />
                    </span>
                    <span className="lc-meter-scale">
                      <span>{spread.meter.scale[0]}</span>
                      <ScrollTicker className="lc-ticker" {...spread.ticker} />
                      <span>{spread.meter.scale[1]}</span>
                    </span>
                  </span>
                </dd>
              </ScrollScene>
            ))}
          </dl>

          <p className="lc-note">
            Quoted from public WHO, OECD and HIRA publications. These are global baselines, not ClaimSmart pilot
            outcomes.
          </p>
        </div>
      </div>
    </section>
  );
}
