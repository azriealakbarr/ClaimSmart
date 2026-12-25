import React from "react";
import { FolioStateProvider } from "@/components/landing/folio-state";
import { LandingComparison } from "@/components/landing/landing-comparison";
import { LandingContext } from "@/components/landing/landing-context";
import { LandingOverview } from "@/components/landing/landing-overview";
import { LandingReferences } from "@/components/landing/landing-references";
import { LandingSpecimen } from "@/components/landing/landing-specimen";
import { FolioDock } from "@/components/landing/living-claim-folio";

/**
 * `/`: Overview (hero + pre-payment gap), Audit Specimen, Published Context, Comparison with live
 * workspaces, and References. The Living Claim Folio travels between the docks of every section
 * and settles in the closing band rendered by the marketing layout.
 */
export default function HomePage() {
  return (
    <FolioStateProvider>
      <LandingOverview />
      <LandingSpecimen />
      <LandingContext />
      <div className="lx landing-wrap">
        <div className="lx-body">
          <LandingComparison />
          <LandingReferences />
        </div>
        <div className="lx-rail">
          <FolioDock station="workspaces" tilt={[3, -10, 2]} className="lx-dock" />
        </div>
      </div>
    </FolioStateProvider>
  );
}
