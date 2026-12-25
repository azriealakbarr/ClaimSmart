import React from "react";
import { ClaimSeal } from "@/components/landing/claim-seal";

/**
 * 750ms editorial opening beat: the seal turns in, the brand lockup sets, a paper claim sheet
 * lifts, then the paper canvas lifts away over the hero. Pure CSS on a fixed overlay, so it never
 * moves layout and never blocks input. CSS skips it when the URL targets an anchor (`:target`)
 * and under `prefers-reduced-motion: reduce`.
 */
export function LandingSplash() {
  return (
    <div className="landing-splash" aria-hidden="true">
      <div className="splash-lockup">
        <ClaimSeal pathId="splash-seal-legend" className="splash-seal" />
        <p className="splash-word">
          <span className="font-editorial">Claim</span>
          <span className="splash-word-sans">Smart</span>
        </p>
        <p className="splash-sub">Pre-payment FHIR R4 claim audit</p>
      </div>
      <div className="splash-sheet">
        <span className="splash-sheet-id">CLM-2026-0104</span>
        <span className="splash-rule" />
        <span className="splash-rule" />
        <span className="splash-rule splash-rule-short" />
      </div>
    </div>
  );
}
