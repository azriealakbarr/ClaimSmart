import { describe, expect, it } from "vitest";
import { clamp01, sceneProgress, stepIndex, stepTargetTop } from "@/components/landing/use-scroll-scene";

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
