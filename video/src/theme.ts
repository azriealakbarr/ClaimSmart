/** ClaimSmart visual identity for the pitch video (see docs/08-DESIGN.md). */
export const COLOR = {
  alabaster: "#F6F4EF",
  paper: "#FFFFFF",
  mist: "#E6EFEA",
  muted: "#ECE9E1",
  teal: "#0B5D5B",
  tealDeep: "#084947",
  tealSoft: "#E1F1F0",
  tealOnDark: "#5CD1CD",
  ink: "#0F1418",
  inkMuted: "#4F5A62",
  hairline: "#D9D5CA",
  hairlineStrong: "#7A848D",
  crimson: "#B42318",
  crimsonSoft: "#FFE4E6",
  emerald: "#067647",
  emeraldSoft: "#D1FAE5",
  amber: "#92400E",
  amberSoft: "#FEF3C7",
  inverse: "#111A1D",
  onInverse: "#F5F4F0",
  onInverseMuted: "#A8B7BE",
} as const;

export const FONT = {
  serif: "'Instrument Serif', Georgia, serif",
  sans: "'Plus Jakarta Sans', system-ui, sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, monospace",
} as const;

export const VIDEO = {
  width: 1920,
  height: 1080,
  fps: 30,
} as const;
