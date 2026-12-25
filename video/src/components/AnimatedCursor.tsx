import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { COLOR } from "../theme";

/** The pointer reaches (x, y) at frame `at`; `click` plays a press and ripple there. */
export interface CursorWaypoint {
  at: number;
  x: number;
  y: number;
  click?: boolean;
}

interface AnimatedCursorProps {
  waypoints: readonly CursorWaypoint[];
  /** Frames spent gliding into each waypoint. */
  travel?: number;
  appearAt?: number;
  hideAt?: number;
}

const GLIDE = Easing.bezier(0.45, 0, 0.2, 1);
const RIPPLE_FRAMES = 18;

function positionAt(waypoints: readonly CursorWaypoint[], frame: number, travel: number): { x: number; y: number } {
  const first = waypoints[0];
  if (!first) {
    return { x: 0, y: 0 };
  }
  let x = first.x;
  let y = first.y;
  for (const wp of waypoints.slice(1)) {
    const start = wp.at - travel;
    if (frame <= start) {
      break;
    }
    const t = interpolate(frame, [start, wp.at], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: GLIDE,
    });
    x += (wp.x - x) * t;
    y += (wp.y - y) * t;
  }
  return { x, y };
}

/** Pointer that glides on a cubic-bezier path between waypoints, in stage coordinates. */
export const AnimatedCursor: React.FC<AnimatedCursorProps> = ({
  waypoints,
  travel = 22,
  appearAt = 0,
  hideAt = Number.POSITIVE_INFINITY,
}) => {
  const frame = useCurrentFrame();
  if (frame < appearAt || frame > hideAt) {
    return null;
  }
  const { x, y } = positionAt(waypoints, frame, travel);
  const opacity = interpolate(frame, [appearAt, appearAt + 8, hideAt - 8, hideAt], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const activeClick = waypoints.find((wp) => wp.click && frame >= wp.at && frame < wp.at + RIPPLE_FRAMES);
  const clickT = activeClick ? (frame - activeClick.at) / RIPPLE_FRAMES : 1;
  const press = activeClick ? interpolate(clickT, [0, 0.2, 0.6], [1, 0.82, 1], { extrapolateRight: "clamp" }) : 1;

  return (
    <div style={{ position: "absolute", left: 0, top: 0, opacity, pointerEvents: "none" }}>
      {activeClick ? (
        <div
          style={{
            position: "absolute",
            left: activeClick.x - 40,
            top: activeClick.y - 40,
            width: 80,
            height: 80,
            borderRadius: 40,
            border: `3px solid ${COLOR.teal}`,
            backgroundColor: "rgba(11, 93, 91, 0.12)",
            transform: `scale(${interpolate(clickT, [0, 1], [0.3, 1.4])})`,
            opacity: interpolate(clickT, [0, 1], [0.9, 0]),
          }}
        />
      ) : null}
      <svg
        width={44}
        height={52}
        viewBox="0 0 22 26"
        style={{
          position: "absolute",
          left: x - 4,
          top: y - 2,
          transform: `scale(${press})`,
          transformOrigin: "4px 2px",
          filter: "drop-shadow(0 6px 10px rgba(15, 20, 24, 0.28))",
        }}
      >
        <path
          d="M2 1.5 L2 20.5 L7 15.8 L10.4 23.6 L13.8 22.1 L10.5 14.5 L17.4 14.5 Z"
          fill={COLOR.ink}
          stroke="#FFFFFF"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
