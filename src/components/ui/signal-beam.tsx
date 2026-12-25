/**
 * SignalBeam: directional SVG data path with a travelling pulse stroke.
 * Pattern source: Magic UI `AnimatedBeam` (docs/DESIGN-RESOURCES.md), reduced to plain SVG and CSS:
 * the path is normalised with `pathLength={1}` and a short dash travels along it by animating
 * `stroke-dashoffset`, so any `d` works without measuring. Render inside an `<svg>`.
 * The pulse is decorative (`aria-hidden`) and removed under reduced motion; the track stays.
 */
import React from "react";

interface SignalBeamProps {
  /** SVG path data, drawn from source to target. */
  d: string;
  tone?: "accent" | "crit";
  /** Inactive beams keep their track and drop the pulse. */
  active?: boolean;
  showTrack?: boolean;
  durationMs?: number;
  delayMs?: number;
}

export function SignalBeam({
  d,
  tone = "accent",
  active = true,
  showTrack = true,
  durationMs = 2400,
  delayMs = 0,
}: SignalBeamProps) {
  return (
    <g
      className="signal-beam"
      data-tone={tone}
      data-active={active}
      aria-hidden="true"
      style={{ "--beam-duration": `${durationMs}ms`, "--beam-delay": `${delayMs}ms` }}
    >
      {showTrack ? <path className="signal-beam-track" d={d} pathLength={1} /> : null}
      <path className="signal-beam-pulse" d={d} pathLength={1} />
    </g>
  );
}
