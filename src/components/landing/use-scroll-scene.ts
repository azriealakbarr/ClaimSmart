import { useCallback, useEffect, useRef, useState } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * How a scene converts its position into `--scene-p`:
 * - `midline`: share of the scene the viewport midline has passed (chapters, in-flow text).
 * - `pinned`: share of the sticky run, 0 while the top sits at or below the viewport top and 1
 *   once the bottom reaches the viewport bottom (tall stage with a `sticky top-0` frame).
 * - `stage`: 0 when the top reaches the midline, 1 when the bottom reaches the viewport bottom,
 *   so a sticky report finishes exactly as its pin releases and a short stack still completes.
 * - `through`: 0 when the top enters at the viewport bottom, 1 when the bottom leaves at the top.
 */
export type SceneMode = "midline" | "pinned" | "stage" | "through";

/** Clamps any number to 0..1. Non-finite input reads as 0. */
export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Share of a scene that the viewport midline has passed.
 * 0 while the scene top sits below the midline, 1 once its bottom is above it.
 */
export function sceneProgress(top: number, height: number, viewportHeight: number): number {
  if (!Number.isFinite(height) || height <= 0) return 0;
  return clamp01((viewportHeight / 2 - top) / height);
}

/** Progress (0..1) of a scene for any `SceneMode`. Degenerate travel distances read as 0 or 1. */
export function scrollProgress(mode: SceneMode, top: number, height: number, viewportHeight: number): number {
  if (!Number.isFinite(height) || height <= 0) return 0;
  switch (mode) {
    case "pinned": {
      const travel = height - viewportHeight;
      return travel > 0 ? clamp01(-top / travel) : top <= 0 ? 1 : 0;
    }
    case "stage": {
      const travel = height - viewportHeight / 2;
      return travel > 0 ? clamp01((viewportHeight / 2 - top) / travel) : top <= viewportHeight / 2 ? 1 : 0;
    }
    case "through":
      return clamp01((viewportHeight - top) / (viewportHeight + height));
    default:
      return sceneProgress(top, height, viewportHeight);
  }
}

/** Discrete step (0..stepCount-1) for a progress value; equal-height bands. */
export function stepIndex(progress: number, stepCount: number): number {
  const count = Math.floor(stepCount);
  if (!Number.isFinite(count) || count < 1) return 0;
  return Math.min(count - 1, Math.floor(clamp01(progress) * count));
}

/** Scene `top` (viewport px) that puts the midline at the centre of a step band. */
export function stepTargetTop(
  step: number,
  stepCount: number,
  height: number,
  viewportHeight: number
): number {
  const count = Math.max(1, Math.floor(stepCount));
  const clamped = Math.min(count - 1, Math.max(0, Math.floor(step)));
  return viewportHeight / 2 - ((clamped + 0.5) / count) * height;
}

/**
 * Scroll-linked scene. Writes `--scene-p` (0..1) on the element every animation
 * frame without React renders, and re-renders only when the step changes.
 * Under reduced motion `--scene-p` is pinned to 1 and step jumps are instant.
 */
export function useScrollScene<T extends HTMLElement>(stepCount: number, mode: SceneMode = "midline") {
  const ref = useRef<T | null>(null);
  const lastStep = useRef(0);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const motion = window.matchMedia(REDUCED_MOTION_QUERY);
    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const progress = motion.matches ? 1 : scrollProgress(mode, rect.top, rect.height, window.innerHeight);
      element.style.setProperty("--scene-p", progress.toFixed(4));
      const next = stepIndex(progress, stepCount);
      if (next !== lastStep.current) {
        lastStep.current = next;
        setActiveStep(next);
      }
    };

    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    motion.addEventListener("change", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      motion.removeEventListener("change", schedule);
    };
  }, [stepCount, mode]);

  const scrollToStep = useCallback(
    (step: number) => {
      const element = ref.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const target = stepTargetTop(step, stepCount, rect.height, window.innerHeight);
      const instant = window.matchMedia(REDUCED_MOTION_QUERY).matches;
      window.scrollTo({ top: window.scrollY + rect.top - target, behavior: instant ? "auto" : "smooth" });
    },
    [stepCount]
  );

  return { ref, activeStep, scrollToStep };
}
