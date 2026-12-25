/**
 * FLIP math for the landing splash hand-off: given where an element sits now and where its
 * landing counterpart sits, return the `translate3d` + `scale` that lands one on the other.
 * Both boxes are viewport rects; the moving element must use `transform-origin: 50% 50%`.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface FlipDelta {
  dx: number;
  dy: number;
  scale: number;
}

/**
 * Moves the center of `from` onto the center of `to`. `scale` defaults to the width ratio; pass
 * another ratio (for text, the font-size ratio) when widths are not comparable. Degenerate or
 * non-finite input yields scale 1 so the element never collapses or blows up.
 */
export function flipDelta(from: Box, to: Box, scale?: number): FlipDelta {
  const ratio = scale ?? (from.width > 0 ? to.width / from.width : 1);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  return {
    dx: Number.isFinite(dx) ? dx : 0,
    dy: Number.isFinite(dy) ? dy : 0,
    scale: Number.isFinite(ratio) && ratio > 0 ? ratio : 1,
  };
}

/** CSS transform for a delta, rounded so the string stays short and stable. */
export function flipTransform({ dx, dy, scale }: FlipDelta): string {
  return `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
}
