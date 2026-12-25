import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLOR, FONT } from "../theme";

interface StampSlamProps {
  at: number;
  label: string;
  tone: "crimson" | "emerald";
  /** Center of the stamp, in the parent's coordinates. */
  x: number;
  y: number;
  exitAt?: number;
  fontSize?: number;
}

/** Rubber-stamp slam: drops from 2.4x with spring overshoot and settles at a -4deg tilt. */
export const StampSlam: React.FC<StampSlamProps> = ({ at, label, tone, x, y, exitAt, fontSize = 54 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < at || (exitAt !== undefined && frame > exitAt)) {
    return null;
  }
  const local = frame - at;
  const slam = spring({ frame: local, fps, config: { damping: 11, stiffness: 190, mass: 0.7 } });
  const scale = interpolate(slam, [0, 1], [2.4, 1]);
  const rotate = interpolate(slam, [0, 1], [-11, -4]);
  const fadeIn = interpolate(local, [0, 4], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut =
    exitAt === undefined ? 1 : interpolate(frame, [exitAt - 10, exitAt], [1, 0], { extrapolateLeft: "clamp" });
  const ink = tone === "crimson" ? COLOR.crimson : COLOR.emerald;
  const impact = interpolate(local, [3, 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(-50%, -50%) rotate(${rotate}deg) scale(${scale})`,
        opacity: fadeIn * fadeOut,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: -18,
          borderRadius: 18,
          border: `2px solid ${ink}`,
          opacity: (1 - impact) * 0.5,
          transform: `scale(${1 + impact * 0.18})`,
        }}
      />
      <div
        style={{
          padding: `${fontSize * 0.28}px ${fontSize * 0.55}px`,
          border: `${Math.round(fontSize * 0.1)}px solid ${ink}`,
          borderRadius: 14,
          outline: `2px solid ${ink}`,
          outlineOffset: -Math.round(fontSize * 0.24),
          backgroundColor: "rgba(246, 244, 239, 0.88)",
          color: ink,
          fontFamily: FONT.mono,
          fontWeight: 600,
          fontSize,
          letterSpacing: "0.08em",
          whiteSpace: "nowrap",
          boxShadow: "0 18px 40px -18px rgba(15, 20, 24, 0.35)",
        }}
      >
        {label}
      </div>
    </div>
  );
};
