import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLOR } from "../theme";

/** One camera move: at frame `at`, glide so stage point (x, y) sits at the frame center, zoomed by `scale`. */
export interface CameraKey {
  at: number;
  x: number;
  y: number;
  scale: number;
  /** Spring settle time in frames. Default 42. */
  duration?: number;
}

interface CameraPose {
  x: number;
  y: number;
  scale: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Resolves the camera pose at `frame` by chaining critically damped springs between keys. */
export function cameraPoseAt(keys: readonly CameraKey[], frame: number, fps: number): CameraPose {
  const first = keys[0];
  if (!first) {
    return { x: 0, y: 0, scale: 1 };
  }
  let pose: CameraPose = { x: first.x, y: first.y, scale: first.scale };
  for (const key of keys.slice(1)) {
    if (frame < key.at) {
      break;
    }
    const t = spring({
      frame: frame - key.at,
      fps,
      config: { damping: 200, stiffness: 90, mass: 1 },
      durationInFrames: key.duration ?? 42,
    });
    pose = {
      x: lerp(pose.x, key.x, t),
      y: lerp(pose.y, key.y, t),
      scale: lerp(pose.scale, key.scale, t),
    };
  }
  return pose;
}

function clampAxis(center: number, half: number, size: number): number {
  if (size <= half * 2) {
    return size / 2;
  }
  return Math.min(Math.max(center, half), size - half);
}

/** Keeps the view inside the stage so a zoom never reveals empty canvas past its edges. */
function clampToStage(pose: CameraPose, stageWidth: number, stageHeight: number, width: number, height: number): CameraPose {
  return {
    scale: pose.scale,
    x: clampAxis(pose.x, width / (2 * pose.scale), stageWidth),
    y: clampAxis(pose.y, height / (2 * pose.scale), stageHeight),
  };
}

interface CameraStageProps {
  keys: readonly CameraKey[];
  /** Stage size in px. The stage may be taller than the frame and is "scrolled" by the camera. */
  stageWidth: number;
  stageHeight: number;
  background?: string;
  children: React.ReactNode;
}

/** Spring-driven pan and zoom rig. Children are laid out in stage coordinates. */
export const CameraStage: React.FC<CameraStageProps> = ({
  keys,
  stageWidth,
  stageHeight,
  background = COLOR.alabaster,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const pose = clampToStage(cameraPoseAt(keys, frame, fps), stageWidth, stageHeight, width, height);
  const tx = width / 2 - pose.x * pose.scale;
  const ty = height / 2 - pose.y * pose.scale;

  return (
    <AbsoluteFill style={{ backgroundColor: background, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: stageWidth,
          height: stageHeight,
          transformOrigin: "0 0",
          transform: `translate(${tx}px, ${ty}px) scale(${pose.scale})`,
          willChange: "transform",
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};
