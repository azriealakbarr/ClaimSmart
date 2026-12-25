"use client";

import React from "react";
import { useScrollScene, type SceneMode } from "@/components/landing/use-scroll-scene";

interface ScrollSceneProps extends React.HTMLAttributes<HTMLElement> {
  as?: "section" | "div";
  mode?: SceneMode;
}

/**
 * Element that carries a live `--scene-p` (0..1) for CSS-only choreography of its children.
 * Lets server-rendered sections respond to scroll without becoming client components.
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
