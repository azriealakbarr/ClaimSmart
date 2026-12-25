"use client";

import React from "react";
import { useScrollScene } from "@/components/landing/use-scroll-scene";
import type { SceneMode } from "@/lib/landing/scroll";

interface ScrollSceneProps extends React.HTMLAttributes<HTMLElement> {
  as?: "section" | "div";
  mode?: SceneMode;
}

/**
 * Element that carries a live `--scene-p` (0..1) for CSS-only choreography of its children.
 * Lets server-rendered sections respond to scroll in both directions without becoming client components.
 */
export function ScrollScene({ as: Tag = "div", mode = "through", children, ...rest }: ScrollSceneProps) {
  const { ref } = useScrollScene<HTMLElement>(1, mode);
  return (
    <Tag
      ref={(node: HTMLElement | null) => {
        ref.current = node;
      }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
