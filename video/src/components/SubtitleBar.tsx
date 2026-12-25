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
        bottom: 54,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          maxWidth: 1240,
          padding: "16px 30px 18px",
          borderRadius: 14,
          backgroundColor: "rgba(15, 20, 24, 0.9)",
          color: "#FFFFFF",
          fontFamily: FONT.sans,
          fontWeight: 500,
          fontSize: 34,
          lineHeight: 1.32,
          letterSpacing: "-0.005em",
          textAlign: "center",
          opacity,
          transform: `translateY(${lift}px)`,
          boxShadow: "0 18px 40px -20px rgba(15, 20, 24, 0.6)",
        }}
      >
        {cue.text}
      </div>
    </div>
  );
};
