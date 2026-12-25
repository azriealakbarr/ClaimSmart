import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  REDUCED_MOTION_QUERY,
  TRAVEL_QUERY,
  pinnedStepTop,
  scrollProgress,
  stepIndex,
  stepProgress,
  type SceneMode,
} from "@/lib/landing/scroll";

/** Live `matchMedia` result; renders only when the query flips. Server and first paint read `false`. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

/**
 * Calls `onFrame(progress)` at most once per animation frame while the page scrolls or resizes.
 * `mode` applies under the desktop travel layout and `compactMode` everywhere else (mobile or
 * reduced motion). Reduced motion always reports 1 so every scrubbed element shows settled.
 */
export function useScrollFrame<T extends HTMLElement>(
  onFrame: (progress: number, element: T) => void,
  mode: SceneMode,
  compactMode: SceneMode = mode
) {
  const ref = useRef<T | null>(null);
  const callback = useRef(onFrame);

  useEffect(() => {
    callback.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY);
    const travel = window.matchMedia(TRAVEL_QUERY);
    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const active = travel.matches ? mode : compactMode;
      const progress = reduced.matches ? 1 : scrollProgress(active, rect.top, rect.height, window.innerHeight);
      callback.current(progress, element);
    };
    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    reduced.addEventListener("change", schedule);
    travel.addEventListener("change", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reduced.removeEventListener("change", schedule);
      travel.removeEventListener("change", schedule);
    };
  }, [mode, compactMode]);

  return ref;
}

/**
 * Scroll-linked scene. Writes `--scene-p` (0..1) and `--step-p` (0..1 inside the current step) on
 * the element every frame without React renders, and re-renders only when the step changes.
 */
export function useScrollScene<T extends HTMLElement>(
  stepCount: number,
  mode: SceneMode,
  compactMode: SceneMode = mode
) {
  const lastStep = useRef(0);
  const [activeStep, setActiveStep] = useState(0);

  const onFrame = useCallback(
    (progress: number, element: T) => {
      element.style.setProperty("--scene-p", progress.toFixed(4));
      element.style.setProperty("--step-p", stepProgress(progress, stepCount).toFixed(4));
      const next = stepIndex(progress, stepCount);
      if (next !== lastStep.current) {
        lastStep.current = next;
        setActiveStep(next);
      }
    },
    [stepCount]
  );

  const ref = useScrollFrame<T>(onFrame, mode, compactMode);

  /** Scrolls a pinned scene so its progress lands in the middle of `step`. */
  const scrollToStep = useCallback(
    (step: number) => {
      const element = ref.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const target = pinnedStepTop(step, stepCount, rect.height, window.innerHeight);
      const instant = window.matchMedia(REDUCED_MOTION_QUERY).matches;
      window.scrollTo({ top: window.scrollY + rect.top - target, behavior: instant ? "auto" : "smooth" });
    },
    [ref, stepCount]
  );

  return { ref, activeStep, scrollToStep };
}
