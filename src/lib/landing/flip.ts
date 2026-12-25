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

export interface Point {
  x: number;
  y: number;
}

/**
 * Offset for a `translate3d(d) scale(k) rotate(r)` prefix written in front of an element's own
 * transform (for the folio, the scroll driver's pose), so that the element's visual center `from`
 * lands on `to`. A prefix acts last, in viewport space, about the element's transform origin.
 */
export function prefixOffset(origin: Point, from: Point, to: Point, scale: number, rotateDeg: number): Point {
  const angle = (rotateDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const vx = from.x - origin.x;
  const vy = from.y - origin.y;
  const x = to.x - origin.x - scale * (vx * cos - vy * sin);
  const y = to.y - origin.y - scale * (vx * sin + vy * cos);
  return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 };
}
