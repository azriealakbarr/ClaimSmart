/**
 * Pure scroll math for the landing route (`/`). Every function is deterministic and DOM-free so the
 * choreography (scene progress, pinned steps, the traveling Living Claim Folio) is unit tested.
 */

/** Desktop travel layout: docks, pinned stages and the fixed folio only apply when this matches. */
export const TRAVEL_QUERY = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * How a scene converts its viewport position into progress (0..1):
 * - `midline`: share of the scene the viewport midline has passed.
 * - `pinned`: share of a sticky run, 0 while the top sits at or below the viewport top and 1 once
 *   the bottom reaches the viewport bottom (tall scene with a `sticky top-0` frame).
 * - `through`: 0 when the top enters at the viewport bottom, 1 when the bottom leaves at the top.
 * - `enter`: 0 when the top enters at the viewport bottom, 1 once the top reaches 40% of the viewport.
 * - `reveal`: 0 when the top enters at the viewport bottom, 1 once the bottom reaches it (fully shown),
 *   so a closing band at the end of the page always settles.
 */
export type SceneMode = "midline" | "pinned" | "through" | "enter" | "reveal";

/** Clamps any number to 0..1. Non-finite input reads as 0. */
export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Linear interpolation from `from` to `to` at `t` (not clamped, so callers may extrapolate). */
export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/** Smooth Hermite ease on 0..1 (input clamped). */
function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Share of a scene that the viewport midline has passed.
 * 0 while the scene top sits below the midline, 1 once its bottom is above it.
 */
export function sceneProgress(top: number, height: number, viewportHeight: number): number {
  if (!Number.isFinite(height) || height <= 0) return 0;
  return clamp01((viewportHeight / 2 - top) / height);
}

/** Progress (0..1) of a scene for any `SceneMode`. Degenerate travel distances read as 0 or 1. */
export function scrollProgress(mode: SceneMode, top: number, height: number, viewportHeight: number): number {
  if (!Number.isFinite(height) || height <= 0) return 0;
  switch (mode) {
    case "pinned": {
      const travel = height - viewportHeight;
      return travel > 0 ? clamp01(-top / travel) : top <= 0 ? 1 : 0;
    }
    case "through":
      return clamp01((viewportHeight - top) / (viewportHeight + height));
    case "enter":
      return viewportHeight > 0 ? clamp01((viewportHeight - top) / (viewportHeight * 0.6)) : 1;
    case "reveal":
      return clamp01((viewportHeight - top) / height);
    default:
      return sceneProgress(top, height, viewportHeight);
  }
}

/** Discrete step (0..stepCount-1) for a progress value; equal-height bands. */
export function stepIndex(progress: number, stepCount: number): number {
  const count = Math.floor(stepCount);
  if (!Number.isFinite(count) || count < 1) return 0;
  return Math.min(count - 1, Math.floor(clamp01(progress) * count));
}

/** Progress inside the current step band (0..1), so each step can scrub its own detail. */
export function stepProgress(progress: number, stepCount: number): number {
  const count = Math.floor(stepCount);
  if (!Number.isFinite(count) || count < 1) return clamp01(progress);
  return clamp01(clamp01(progress) * count - stepIndex(progress, count));
}

/**
 * Viewport `top` a pinned scene must have so its progress sits at the centre of `step`.
 * Scrolling by `rect.top - pinnedStepTop(...)` lands on that step.
 */
export function pinnedStepTop(step: number, stepCount: number, height: number, viewportHeight: number): number {
  const count = Math.max(1, Math.floor(stepCount));
  const clamped = Math.min(count - 1, Math.max(0, Math.floor(step)));
  const travel = Math.max(0, height - viewportHeight);
  return -((clamped + 0.5) / count) * travel;
}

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
 * Horizontal reading line (viewport px) the folio hands off on. It is the midline for most of the
 * page, rises to the top edge at the very start (so the first dock owns the opening screen) and
 * sinks to the bottom edge at the very end (so the last dock is always reached).
 */
export function folioReferenceLine(scrollY: number, maxScroll: number, viewportHeight: number): number {
  const half = viewportHeight / 2;
  if (!Number.isFinite(half) || half <= 0) return 0;
  const fromTop = Math.min(Math.max(0, scrollY), half);
  const remaining = Math.max(0, maxScroll - scrollY);
  return fromTop + Math.max(0, half - remaining);
}

/**
 * Continuous station index for the folio. `centers` are the docks' vertical centres in document
 * order (viewport px). Returns `i + t` while the reading line sits between dock `i` and dock `i + 1`,
 * 0 before the first dock and `centers.length - 1` after the last.
 */
export function stationProgress(centers: readonly number[], line: number): number {
  const count = centers.length;
  if (count === 0) return 0;
  const first = centers[0] ?? 0;
  if (line <= first) return 0;
  for (let i = 0; i < count - 1; i += 1) {
    const a = centers[i] ?? 0;
    const b = centers[i + 1] ?? 0;
    if (line <= b) {
      const span = b - a;
      return span > 0 ? i + clamp01((line - a) / span) : i + 1;
    }
  }
  return count - 1;
}

/** A dock the folio can rest in: viewport centre, width and resting paper tilt (degrees). */
export interface FolioStation {
  x: number;
  y: number;
  width: number;
  rx: number;
  ry: number;
  rz: number;
}

interface FolioPose extends FolioStation {
  /** Index of the dock the folio is closest to (drives the stamp and summary strip). */
  station: number;
  /** 0 when resting in a dock, peaking at 1 halfway between two docks. */
  transit: number;
}

const RESTING: FolioPose = { x: 0, y: 0, width: 0, rx: 0, ry: 0, rz: 0, station: 0, transit: 0 };

/** Extra paper turn (degrees) at the midpoint of a hand-off between two docks. */
export const FOLIO_TRANSIT_TURN = 9;

/**
 * Folio pose for a continuous station index. Position, width and tilt ease (smoothstep) from one
 * dock to the next, the sheet turns slightly on its vertical axis mid-transit, and the active
 * station flips at the halfway point. Out-of-range progress clamps to the first or last dock.
 */
export function folioPoseForProgress(progress: number, stations: readonly FolioStation[]): FolioPose {
  const count = stations.length;
  if (count === 0) return RESTING;
  const clamped = Math.min(count - 1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  const index = Math.min(count - 2, Math.floor(clamped));
  if (count === 1 || index < 0) {
    const only = stations[0] ?? RESTING;
    return { ...only, station: 0, transit: 0 };
  }
  const local = clamped - index;
  const from = stations[index] ?? RESTING;
  const to = stations[index + 1] ?? RESTING;
  const eased = smoothstep(local);
  const transit = Math.sin(Math.PI * local);
  return {
    x: lerp(from.x, to.x, eased),
    y: lerp(from.y, to.y, eased),
    width: lerp(from.width, to.width, eased),
    rx: lerp(from.rx, to.rx, eased),
    ry: lerp(from.ry, to.ry, eased) + Math.sign(to.x - from.x) * FOLIO_TRANSIT_TURN * transit,
    rz: lerp(from.rz, to.rz, eased),
    station: local < 0.5 ? index : index + 1,
    transit,
  };
}
