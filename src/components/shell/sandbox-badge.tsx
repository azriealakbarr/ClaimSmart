import React from "react";
import { AlertTriangle } from "lucide-react";

export function SimulatedSandboxBadge() {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 py-1 text-xs font-semibold"
      style={{
        backgroundColor: "var(--tier-warn-bg)",
        color: "var(--tier-warn-fg)",
        borderRadius: "var(--radius-pill)",
      }}
      title="Every patient, encounter, facility, and DRG tariff shown is synthetic."
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Simulated FHIR Sandbox</span>
    </span>
  );
}
