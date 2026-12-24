import React from "react";

/** Geometric FHIR cross-check mark (24x24 grid scaled to 26px), docs/08-DESIGN.md R-23. */
export function BrandMark() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1.5"
        y="1.5"
        width="23"
        height="23"
        rx="6"
        stroke="var(--accent-primary)"
        strokeWidth="2"
        fill="var(--accent-soft)"
      />
      <path
        d="M13 6.5V19.5M6.5 13H19.5"
        stroke="var(--accent-primary)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.28"
      />
      <path
        d="M8 13.5L11.4 16.8L18.2 9.5"
        stroke="var(--accent-primary)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
