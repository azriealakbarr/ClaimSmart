"use client";

/**
 * AnimatedNumber: cubic-eased tabular ticker for scores, tariffs, deltas and queue counters.
 * Pattern source: React Bits `CountUp` and NumberFlow (docs/DESIGN-RESOURCES.md), rewritten
 * without a motion library. One requestAnimationFrame loop writes the eased value straight into
 * the text node, so a tween causes no React renders. Screen readers get the settled value only.
 */
import React, { useLayoutEffect, useRef } from "react";

export type NumberFormat = "integer" | "usd" | "usd-delta" | "percent" | "year";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Cubic ease-out on 0..1; input outside the range (or non-finite) is clamped first. */
export function easeOutCubic(t: number): number {
  const clamped = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0;
  return 1 - (1 - clamped) ** 3;
}

/** Value between `from` and `to` at linear time `t` (0..1), eased with `easeOutCubic`. */
export function tweenValue(from: number, to: number, t: number): number {
  return from + (to - from) * easeOutCubic(t);
}

/** Rounds and formats a ticker value: `84`, `$2,140`, `+$1,460` / `$0`, `20%`, `2021`. */
export function formatAnimatedNumber(value: number, format: NumberFormat): string {
  const rounded = Number.isFinite(value) ? Math.round(value) : 0;
  const magnitude = Math.abs(rounded).toLocaleString("en-US");
  const sign = rounded < 0 ? "-" : "";
  switch (format) {
    case "usd":
      return `${sign}$${magnitude}`;
    case "usd-delta":
      return rounded === 0 ? "$0" : `${rounded > 0 ? "+" : "-"}$${magnitude}`;
    case "percent":
      return `${sign}${magnitude}%`;
    case "year":
      return String(rounded);
    default:
      return `${sign}${magnitude}`;
  }
}

interface AnimatedNumberProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  value: number;
  format?: NumberFormat;
  durationMs?: number;
}

export function AnimatedNumber({
  value,
  format = "integer",
  durationMs = 640,
  className,
  ...rest
}: AnimatedNumberProps) {
  const digitsRef = useRef<HTMLSpanElement | null>(null);
  const shown = useRef(value);
  const settled = formatAnimatedNumber(value, format);

  useLayoutEffect(() => {
    const node = digitsRef.current;
    if (!node) return;
    const write = (next: number) => {
      shown.current = next;
      const text = formatAnimatedNumber(next, format);
      if (node.firstChild) node.firstChild.nodeValue = text;
      else node.textContent = text;
    };
    const from = shown.current;
    const instant = durationMs <= 0 || window.matchMedia(REDUCED_MOTION_QUERY).matches;
    if (from === value || instant) {
      write(value);
      return;
    }

    write(from);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = (now - start) / durationMs;
      write(t >= 1 ? value : tweenValue(from, value, t));
      if (t < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value, format, durationMs]);

  return (
    <span className={className ? `animated-number ${className}` : "animated-number"} {...rest}>
      <span ref={digitsRef} aria-hidden="true">
        {settled}
      </span>
      <span className="sr-only">{settled}</span>
    </span>
  );
}
