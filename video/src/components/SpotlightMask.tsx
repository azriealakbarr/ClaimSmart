import React, { useId } from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { COLOR } from "../theme";

export interface SpotlightTarget {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Corner radius; a value of at least half the shorter side gives a pill or circle. */
  r?: number;
}

interface SpotlightMaskProps {
  target: SpotlightTarget;
  from: number;
  to: number;
  stageWidth: number;
  stageHeight: number;
  /** Peak dimming opacity outside the target. */
  dim?: number;
  pad?: number;
}

const FADE = 10;

/** Dims everything except one rectangle (stage coordinates) between `from` and `to`. */
export const SpotlightMask: React.FC<SpotlightMaskProps> = ({
  target,
  from,
  to,
  stageWidth,
  stageHeight,
  dim = 0.5,
  pad = 14,
}) => {
  const frame = useCurrentFrame();
  const maskId = useId().replace(/:/g, "");
  if (frame < from || frame > to) {
    return null;
  }
  const opacity = interpolate(frame, [from, from + FADE, to - FADE, to], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const x = target.x - pad;
  const y = target.y - pad;
  const w = target.w + pad * 2;
  const h = target.h + pad * 2;
  const r = (target.r ?? 18) + pad / 2;

  return (
    <svg
      width={stageWidth}
      height={stageHeight}
      style={{ position: "absolute", left: 0, top: 0, opacity, pointerEvents: "none" }}
    >
      <defs>
        <mask id={maskId}>
          <rect width={stageWidth} height={stageHeight} fill="white" />
          <rect x={x} y={y} width={w} height={h} rx={r} fill="black" />
        </mask>
      </defs>
      <rect width={stageWidth} height={stageHeight} fill={COLOR.ink} opacity={dim} mask={`url(#${maskId})`} />
      <rect x={x} y={y} width={w} height={h} rx={r} fill="none" stroke={COLOR.teal} strokeWidth={3} />
    </svg>
  );
};
