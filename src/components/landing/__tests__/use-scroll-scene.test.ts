import { describe, expect, it } from "vitest";
import { pointerOffset } from "@/components/landing/use-pointer-drift";
import {
  clamp01,
  sceneProgress,
  scrollProgress,
  stepIndex,
  stepTargetTop,
} from "@/components/landing/use-scroll-scene";

describe("clamp01", () => {
  it("clamps to 0..1 and maps non-finite input to 0", () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(0.42)).toBe(0.42);
    expect(clamp01(7)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("sceneProgress", () => {
  const viewport = 800;

  it("is 0 while the scene top is below the viewport midline", () => {
    expect(sceneProgress(400, 2000, viewport)).toBe(0);
    expect(sceneProgress(1200, 2000, viewport)).toBe(0);
  });

  it("grows linearly as the midline crosses the scene", () => {
    expect(sceneProgress(-100, 2000, viewport)).toBeCloseTo(0.25);
    expect(sceneProgress(-600, 2000, viewport)).toBeCloseTo(0.5);
  });

  it("clamps to 1 once the scene bottom passes the midline", () => {
    expect(sceneProgress(-1600, 2000, viewport)).toBe(1);
    expect(sceneProgress(-5000, 2000, viewport)).toBe(1);
  });

  it("returns 0 for empty, negative or non-finite heights", () => {
    expect(sceneProgress(-100, 0, viewport)).toBe(0);
    expect(sceneProgress(-100, -50, viewport)).toBe(0);
    expect(sceneProgress(-100, Number.NaN, viewport)).toBe(0);
  });
});

describe("stepIndex", () => {
  it("splits progress into equal bands", () => {
    expect(stepIndex(0, 4)).toBe(0);
    expect(stepIndex(0.249, 4)).toBe(0);
    expect(stepIndex(0.25, 4)).toBe(1);
    expect(stepIndex(0.5, 4)).toBe(2);
    expect(stepIndex(0.99, 4)).toBe(3);
  });

  it("keeps progress 1 on the last step instead of overflowing", () => {
    expect(stepIndex(1, 4)).toBe(3);
  });

  it("clamps out-of-range progress", () => {
    expect(stepIndex(-2, 4)).toBe(0);
    expect(stepIndex(3, 4)).toBe(3);
    expect(stepIndex(Number.NaN, 4)).toBe(0);
  });

  it("returns 0 for a step count below 1", () => {
    expect(stepIndex(0.8, 0)).toBe(0);
    expect(stepIndex(0.8, -3)).toBe(0);
    expect(stepIndex(0.8, Number.NaN)).toBe(0);
    expect(stepIndex(0.8, 1)).toBe(0);
  });
});

describe("stepTargetTop", () => {
  it("lands the midline in the centre of the requested step", () => {
    const height = 2880;
    const viewport = 900;
    for (let step = 0; step < 4; step += 1) {
      const top = stepTargetTop(step, 4, height, viewport);
      const progress = sceneProgress(top, height, viewport);
      expect(progress).toBeCloseTo((step + 0.5) / 4);
      expect(stepIndex(progress, 4)).toBe(step);
    }
  });

  it("clamps steps outside the scene", () => {
    expect(stepTargetTop(-1, 4, 2000, 800)).toBe(stepTargetTop(0, 4, 2000, 800));
    expect(stepTargetTop(9, 4, 2000, 800)).toBe(stepTargetTop(3, 4, 2000, 800));
  });
});

describe("scrollProgress", () => {
  const vh = 800;

  it("midline mode matches sceneProgress", () => {
    expect(scrollProgress("midline", 0, 2000, vh)).toBe(sceneProgress(0, 2000, vh));
    expect(scrollProgress("midline", -600, 2000, vh)).toBeCloseTo(0.5, 6);
  });

  it("pinned mode spans the sticky run from top 0 to bottom at the viewport bottom", () => {
    expect(scrollProgress("pinned", 64, 1240, vh)).toBe(0);
    expect(scrollProgress("pinned", 0, 1240, vh)).toBe(0);
    expect(scrollProgress("pinned", -220, 1240, vh)).toBeCloseTo(0.5, 6);
    expect(scrollProgress("pinned", -440, 1240, vh)).toBe(1);
    expect(scrollProgress("pinned", -900, 1240, vh)).toBe(1);
  });

  it("pinned mode reads a scene no taller than the viewport as 0 or 1", () => {
    expect(scrollProgress("pinned", 10, 600, vh)).toBe(0);
    expect(scrollProgress("pinned", -10, 600, vh)).toBe(1);
  });

  it("stage mode starts at the midline and ends when the bottom reaches the viewport bottom", () => {
    expect(scrollProgress("stage", vh / 2, 2400, vh)).toBe(0);
    expect(scrollProgress("stage", vh - 2400, 2400, vh)).toBe(1);
    expect(scrollProgress("stage", vh / 2 - 1000, 2400, vh)).toBeCloseTo(0.5, 6);
    expect(scrollProgress("stage", 100, 300, vh)).toBe(1);
    expect(scrollProgress("stage", 500, 300, vh)).toBe(0);
  });

  it("through mode runs from entering at the bottom to leaving at the top", () => {
    expect(scrollProgress("through", vh, 400, vh)).toBe(0);
    expect(scrollProgress("through", -400, 400, vh)).toBe(1);
    expect(scrollProgress("through", 200, 400, vh)).toBeCloseTo(0.5, 6);
  });

  it("treats empty or non-finite heights as 0", () => {
    expect(scrollProgress("through", 0, 0, vh)).toBe(0);
    expect(scrollProgress("pinned", 0, Number.NaN, vh)).toBe(0);
  });
});

describe("pointerOffset", () => {
  it("maps the viewport centre to 0 and edges to -1 / 1", () => {
    expect(pointerOffset(720, 450, 1440, 900)).toEqual({ x: 0, y: 0 });
    expect(pointerOffset(0, 900, 1440, 900)).toEqual({ x: -1, y: 1 });
  });

  it("clamps outside positions and guards invalid sizes", () => {
    expect(pointerOffset(2000, -50, 1440, 900)).toEqual({ x: 1, y: -1 });
    expect(pointerOffset(10, 10, 0, Number.NaN)).toEqual({ x: 0, y: 0 });
  });
});
