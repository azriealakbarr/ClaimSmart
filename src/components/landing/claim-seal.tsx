import React from "react";

const MARK_PATH =
  "M82 58A46 46 0 0 1 174 58V82H198A46 46 0 0 1 198 174H174V198A46 46 0 0 1 82 198V174H58A46 46 0 0 1 58 82H82ZM53.19 135.79L101.19 179.79A16 16 0 0 0 121.71 180.72L197.71 122.72A16 16 0 0 0 178.29 97.28L112.94 147.16L74.81 112.21A16 16 0 0 0 53.19 135.79Z";

/**
 * ClaimSmart FHIR Cross-Check Seal: the brand symbol inside a double ring with the seal legend set
 * on a circular path. `pathId` must be unique per page because the legend references it.
 * `mark={false}` draws only the rings and legend, so the splash can fly the symbol on its own.
 */
export function ClaimSeal({ pathId, className, mark = true }: { pathId: string; className?: string; mark?: boolean }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false" className={className}>
      <circle cx="60" cy="60" r="57" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="41" fill="none" stroke="currentColor" strokeWidth="1" />
      <path id={pathId} d="M60 60m-49 0a49 49 0 1 1 98 0a49 49 0 1 1-98 0" fill="none" />
      <text className="seal-legend" fill="currentColor">
        <textPath href={`#${pathId}`} startOffset="0">
          HL7 FHIR R4 · CROSS-CHECK SEAL · CLAIMSMART ·
        </textPath>
      </text>
      {mark ? <path d={MARK_PATH} fill="currentColor" transform="translate(37 37) scale(0.1797)" /> : null}
    </svg>
  );
}
