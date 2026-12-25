import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { COLOR } from "../theme";

/** Total length of the wipe. Mount it at `cut - WIPE_HALF` so the tiles fully cover the cut frame. */
export const WIPE_FRAMES = 14;
export const WIPE_HALF = WIPE_FRAMES / 2;

const TILE = 120;
const GROW = 3;
const MAX_DELAY = WIPE_HALF - GROW;
const EASE = Easing.bezier(0.33, 0, 0.2, 1);

/** 14-frame architectural tile wipe: teal tiles grow in a diagonal sweep, cover the cut, then shrink away. */
export const TealGridWipe: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const cols = Math.ceil(width / TILE);
  const rows = Math.ceil(height / TILE);
  const span = cols + rows - 2;

  const tiles: React.ReactNode[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const delay = ((col + row) / span) * MAX_DELAY;
      const grow = interpolate(frame, [delay, delay + GROW], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: EASE,
      });
      const shrink = interpolate(frame, [WIPE_HALF + delay, WIPE_HALF + delay + GROW], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: EASE,
      });
      const scale = Math.min(grow, shrink);
      if (scale <= 0) {
        continue;
      }
      tiles.push(
        <div
          key={`${row}-${col}`}
          style={{
            position: "absolute",
            left: col * TILE,
            top: row * TILE,
            width: TILE + 1,
            height: TILE + 1,
            backgroundColor: (row + col) % 2 === 0 ? COLOR.teal : COLOR.tealDeep,
            transform: `scale(${scale})`,
          }}
        />
      );
    }
  }

  return <AbsoluteFill style={{ pointerEvents: "none" }}>{tiles}</AbsoluteFill>;
};
