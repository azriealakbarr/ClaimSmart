"use client";

import React, { useCallback } from "react";
import { useScrollFrame } from "@/components/landing/use-scroll-scene";
import { lerp } from "@/lib/landing/scroll";

interface TickerPart {
  from: number;
  to: number;
}

interface ScrollTickerProps {
  parts: readonly TickerPart[];
  prefix?: string;
  joiner?: string;
  suffix?: string;
  className?: string;
}

/**
 * Decorative numeral that counts from `from` to `to` as it scrolls into view and back down as it
 * leaves, written straight into the text node (no React renders). It only restates the cited
 * figure next to it, so it is hidden from assistive tech; reduced motion shows the final value.
 */
export function ScrollTicker({ parts, prefix = "", joiner = " to ", suffix = "", className }: ScrollTickerProps) {
  const format = useCallback(
    (progress: number) =>
      `${prefix}${parts.map((part) => Math.round(lerp(part.from, part.to, progress))).join(joiner)}${suffix}`,
    [parts, prefix, joiner, suffix]
  );
  const onFrame = useCallback(
    (progress: number, element: HTMLSpanElement) => {
      const text = format(progress);
      if (element.textContent !== text) element.textContent = text;
    },
    [format]
  );
  const ref = useScrollFrame<HTMLSpanElement>(onFrame, "enter");

  return (
    <span ref={ref} className={className} aria-hidden="true">
      {format(1)}
    </span>
  );
}
