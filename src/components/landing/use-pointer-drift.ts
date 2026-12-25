import { useEffect, useRef } from "react";

const DRIFT_QUERY = "(pointer: fine) and (prefers-reduced-motion: no-preference)";

/** Pointer position relative to the viewport centre, each axis clamped to -1..1. */
export function pointerOffset(
  clientX: number,
  clientY: number,
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number } {
  const axis = (value: number, size: number) => {
    if (!Number.isFinite(value) || !Number.isFinite(size) || size <= 0) return 0;
    return Math.min(1, Math.max(-1, (value / size) * 2 - 1));
  };
  return { x: axis(clientX, viewportWidth), y: axis(clientY, viewportHeight) };
}

/**
 * Writes `--mx` and `--my` (-1..1) on the element while a fine pointer moves over the page,
 * one requestAnimationFrame per burst and no React renders. Inactive on touch screens and
 * under reduced motion, where both properties stay unset and CSS falls back to 0.
 */
export function usePointerDrift<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const query = window.matchMedia(DRIFT_QUERY);
    let frame = 0;
    let pointer = { x: 0, y: 0 };

    const write = () => {
      frame = 0;
      element.style.setProperty("--mx", pointer.x.toFixed(3));
      element.style.setProperty("--my", pointer.y.toFixed(3));
    };
    const onMove = (event: PointerEvent) => {
      if (!query.matches || event.pointerType !== "mouse") return;
      pointer = pointerOffset(event.clientX, event.clientY, window.innerWidth, window.innerHeight);
      if (frame === 0) frame = window.requestAnimationFrame(write);
    };
    const onQueryChange = () => {
      if (query.matches) return;
      element.style.removeProperty("--mx");
      element.style.removeProperty("--my");
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    query.addEventListener("change", onQueryChange);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      query.removeEventListener("change", onQueryChange);
    };
  }, []);

  return ref;
}
