import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import type { GlobalCue } from "../script";
import { FONT } from "../theme";

const FADE = 6;

/** Bottom-center high-contrast caption bar. Reads cues on the global timeline, so mount it at the root. */
export const SubtitleBar: React.FC<{ cues: readonly GlobalCue[] }> = ({ cues }) => {
  const frame = useCurrentFrame();
  const cue = cues.find((c) => frame >= c.from && frame <= c.to);
  if (!cue) {
    return null;
  }
  const opacity = interpolate(frame, [cue.from, cue.from + FADE, cue.to - FADE, cue.to], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const lift = interpolate(frame, [cue.from, cue.from + FADE], [10, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 24,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          maxWidth: 1320,
          padding: "11px 24px 13px",
          borderRadius: 12,
          backgroundColor: "rgba(15, 20, 24, 0.88)",
          color: "#FFFFFF",
          fontFamily: FONT.sans,
          fontWeight: 500,
          fontSize: 25,
          lineHeight: 1.3,
          letterSpacing: "-0.005em",
          textAlign: "center",
          opacity,
          transform: `translateY(${lift}px)`,
          boxShadow: "0 14px 32px -16px rgba(15, 20, 24, 0.55)",
        }}
      >
        {cue.text}
      </div>
    </div>
  );
};
