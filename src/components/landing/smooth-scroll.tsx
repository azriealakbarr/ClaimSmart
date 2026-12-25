"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Wheel inertia for `/` only (Lenis). Touch keeps native scrolling, anchor links keep the native
 * jump so focus moves with them, and the instance is destroyed whenever reduced motion is preferred.
 */
export function SmoothScroll() {
  useEffect(() => {
    const motion = window.matchMedia(REDUCED_MOTION_QUERY);
    let lenis: Lenis | null = null;

    const sync = () => {
      if (motion.matches) {
        lenis?.destroy();
        lenis = null;
      } else if (!lenis) {
        lenis = new Lenis({ autoRaf: true, lerp: 0.12 });
      }
    };

    sync();
    motion.addEventListener("change", sync);
    return () => {
      motion.removeEventListener("change", sync);
      lenis?.destroy();
    };
  }, []);

  return null;
}
