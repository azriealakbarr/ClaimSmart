import React from "react";

/** Small-cut FHIR cross-check symbol from docs/brand/claimsmart-symbol-small.svg (sizes below 32px). */
export function BrandMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 256 256" aria-hidden="true" className="shrink-0">
      <path
        fill="var(--accent-primary)"
        d="M82 58A46 46 0 0 1 174 58V82H198A46 46 0 0 1 198 174H174V198A46 46 0 0 1 82 198V174H58A46 46 0 0 1 58 82H82ZM53.19 135.79L101.19 179.79A16 16 0 0 0 121.71 180.72L197.71 122.72A16 16 0 0 0 178.29 97.28L112.94 147.16L74.81 112.21A16 16 0 0 0 53.19 135.79Z"
      />
    </svg>
  );
}
