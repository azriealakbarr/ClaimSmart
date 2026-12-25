import { describe, expect, it } from "vitest";
import { flipDelta, flipTransform } from "@/lib/landing/flip";

describe("flipDelta", () => {
  it("moves the center of the source onto the center of the target at the width ratio", () => {
    const delta = flipDelta({ left: 600, top: 300, width: 80, height: 80 }, { left: 40, top: 20, width: 28, height: 28 });
    expect(delta.dx).toBe(-586);
    expect(delta.dy).toBe(-306);
    expect(delta.scale).toBeCloseTo(0.35);
  });

  it("expands a compact sheet into a larger slot", () => {
    const delta = flipDelta({ left: 654, top: 400, width: 132, height: 176 }, { left: 860, top: 140, width: 440, height: 586.67 });
    expect(delta.scale).toBeCloseTo(440 / 132);
    expect(delta.dx).toBeCloseTo(860 + 220 - (654 + 66));
    expect(delta.dy).toBeCloseTo(140 + 293.335 - (400 + 88));
  });

  it("uses an explicit scale when one is given", () => {
    expect(flipDelta({ left: 0, top: 0, width: 300, height: 44 }, { left: 0, top: 0, width: 90, height: 24 }, 16 / 44).scale).toBeCloseTo(
      16 / 44
    );
  });

  it("falls back to scale 1 and no shift on degenerate input", () => {
    expect(flipDelta({ left: 0, top: 0, width: 0, height: 0 }, { left: 10, top: 10, width: 20, height: 20 }).scale).toBe(1);
    expect(flipDelta({ left: 0, top: 0, width: 10, height: 10 }, { left: 0, top: 0, width: 10, height: 10 }, Number.NaN).scale).toBe(1);
    expect(flipDelta({ left: 0, top: 0, width: 10, height: 10 }, { left: Number.NaN, top: 0, width: 10, height: 10 }).dx).toBe(0);
  });
});

describe("flipTransform", () => {
  it("writes translate3d then scale", () => {
    expect(flipTransform({ dx: -586, dy: 12.345, scale: 0.35 })).toBe("translate3d(-586.00px, 12.35px, 0) scale(0.3500)");
  });
});
