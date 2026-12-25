"use client";

import React, { useEffect, useRef, useState } from "react";

interface RevealProps {
  children: React.ReactNode;
  /** Stagger slot; each step adds 70ms before the lift starts. */
  delay?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Lifts its content 12px into place with an opacity fade the first time it
 * enters the viewport. Content stays visible without scripting or under
 * reduced motion (see `.reveal` in globals.css).
 */
export function Reveal({ children, delay = 0, className, style }: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={className ? `reveal ${className}` : "reveal"}
      data-revealed={revealed ? "true" : undefined}
      style={{ ...style, "--delay": delay }}
    >
      {children}
    </div>
  );
}
