"use client";

/**
 * SpotlightCard: surface with a soft cursor-tracked clinical-teal highlight on its fill and border.
 * Pattern source: 21st.dev and Aceternity UI spotlight cards (docs/DESIGN-RESOURCES.md), with the
 * neon defaults removed: the tint is `--spotlight-fill` / `--spotlight-ring` (teal at 12-14% in Light,
 * cyan at 14-22% in Dark). Pointer moves only write `--spot-x` / `--spot-y`, never React state.
 * The highlight shows on hover-capable fine pointers only and is static under reduced motion.
 */
import React from "react";

interface SpotlightCardProps extends React.HTMLAttributes<HTMLElement> {
  as?: "div" | "section" | "article" | "li";
}

export function SpotlightCard({ as: Tag = "div", className, onPointerMove, children, ...rest }: SpotlightCardProps) {
  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    onPointerMove?.(event);
    if (event.pointerType !== "mouse") return;
    const element = event.currentTarget;
    const rect = element.getBoundingClientRect();
    element.style.setProperty("--spot-x", `${Math.round(event.clientX - rect.left)}px`);
    element.style.setProperty("--spot-y", `${Math.round(event.clientY - rect.top)}px`);
  };

  return (
    <Tag
      className={className ? `spotlight ${className}` : "spotlight"}
      onPointerMove={handlePointerMove}
      {...rest}
    >
      {children}
    </Tag>
  );
}
