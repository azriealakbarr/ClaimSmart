import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { COLOR, FONT } from "../theme";

interface ActBadgeProps {
  label: string;
  /** Light pill on paper screens, outlined pill on the teal closing band. */
  variant?: "paper" | "teal";
}

/** Top-left act pill, e.g. `02 · HC · CASEMIX PRE-AUDIT`. Mount inside each act's Sequence. */
export const ActBadge: React.FC<ActBadgeProps> = ({ label, variant = "paper" }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [8, 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const slide = interpolate(frame, [8, 20], [-12, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const onTeal = variant === "teal";

  return (
    <div
      style={{
        position: "absolute",
        left: 26,
        top: 22,
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "7px 14px 7px 11px",
        borderRadius: 999,
        backgroundColor: onTeal ? "rgba(255, 255, 255, 0.1)" : "rgba(15, 20, 24, 0.88)",
        border: `1px solid ${onTeal ? "rgba(255, 255, 255, 0.42)" : "rgba(15, 20, 24, 0.88)"}`,
        color: "#FFFFFF",
        fontFamily: FONT.mono,
        fontWeight: 600,
        fontSize: 14,
        letterSpacing: "0.11em",
        opacity,
        transform: `translateX(${slide}px)`,
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: 2,
          backgroundColor: onTeal ? "#FFFFFF" : COLOR.tealOnDark,
        }}
      />
      {label}
    </div>
  );
};
