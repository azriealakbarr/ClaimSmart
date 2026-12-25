import React from "react";
import { COLOR } from "../theme";

/** FHIR cross-check symbol from docs/brand/claimsmart-symbol.svg. */
export const BRAND_SYMBOL_PATH =
  "M88 56A40 40 0 0 1 168 56V88H200A40 40 0 0 1 200 168H168V200A40 40 0 0 1 88 200V168H56A40 40 0 0 1 56 88H88ZM54.05 128.99L106.05 174.99A12 12 0 0 0 121 175.75L199 119.75A12 12 0 0 0 185 100.25L114.78 150.67L69.95 111.01A12 12 0 0 0 54.05 128.99Z";

export const BrandMark: React.FC<{ size: number; color?: string }> = ({ size, color = COLOR.teal }) => (
  <svg width={size} height={size} viewBox="0 0 256 256" aria-hidden="true" style={{ display: "block", flexShrink: 0 }}>
    <path fill={color} d={BRAND_SYMBOL_PATH} />
  </svg>
);
