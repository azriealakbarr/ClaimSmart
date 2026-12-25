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
        left: 40,
        top: 36,
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "11px 20px 11px 16px",
        borderRadius: 999,
        backgroundColor: onTeal ? "rgba(255, 255, 255, 0.08)" : "rgba(15, 20, 24, 0.92)",
        border: `1px solid ${onTeal ? "rgba(255, 255, 255, 0.45)" : "rgba(15, 20, 24, 0.92)"}`,
        color: "#FFFFFF",
        fontFamily: FONT.mono,
        fontWeight: 600,
        fontSize: 19,
        letterSpacing: "0.12em",
        opacity,
        transform: `translateX(${slide}px)`,
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          width: 10,
          height: 10,
          borderRadius: 2,
          backgroundColor: onTeal ? "#FFFFFF" : COLOR.tealOnDark,
        }}
      />
      {label}
    </div>
  );
};
