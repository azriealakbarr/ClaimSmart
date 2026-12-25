import { describe, expect, it } from "vitest";
import { easeOutCubic, formatAnimatedNumber, tweenValue } from "@/components/ui/animated-number";
import { nextTabIndex } from "@/components/ui/sliding-tabs";

describe("easeOutCubic", () => {
  it("maps 0 to 0, 1 to 1, and eases out in between", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 6);
    expect(easeOutCubic(0.25)).toBeGreaterThan(0.25);
  });

  it("clamps out-of-range and non-finite time", () => {
    expect(easeOutCubic(-2)).toBe(0);
    expect(easeOutCubic(3)).toBe(1);
    expect(easeOutCubic(Number.NaN)).toBe(0);
    expect(easeOutCubic(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("tweenValue", () => {
  it("starts at from, ends at to, and never overshoots", () => {
    expect(tweenValue(2140, 680, 0)).toBe(2140);
    expect(tweenValue(2140, 680, 1)).toBe(680);
    expect(tweenValue(2140, 680, 1.4)).toBe(680);
    const mid = tweenValue(84, 0, 0.5);
    expect(mid).toBeLessThan(84);
    expect(mid).toBeGreaterThan(0);
  });
});

describe("formatAnimatedNumber", () => {
  it("rounds integers and groups thousands", () => {
    expect(formatAnimatedNumber(83.6, "integer")).toBe("84");
    expect(formatAnimatedNumber(12345, "integer")).toBe("12,345");
    expect(formatAnimatedNumber(-3.2, "integer")).toBe("-3");
  });

  it("formats tariffs and signed tariff deltas", () => {
    expect(formatAnimatedNumber(2140, "usd")).toBe("$2,140");
    expect(formatAnimatedNumber(-680, "usd")).toBe("-$680");
    expect(formatAnimatedNumber(1460, "usd-delta")).toBe("+$1,460");
    expect(formatAnimatedNumber(-1460, "usd-delta")).toBe("-$1,460");
    expect(formatAnimatedNumber(0.4, "usd-delta")).toBe("$0");
  });

  it("formats percentages and treats non-finite input as zero", () => {
    expect(formatAnimatedNumber(19.6, "percent")).toBe("20%");
    expect(formatAnimatedNumber(Number.NaN, "usd")).toBe("$0");
  });

  it("keeps years ungrouped", () => {
    expect(formatAnimatedNumber(2020.6, "year")).toBe("2021");
  });
});

describe("nextTabIndex", () => {
  it("moves forward and backward with wrap-around", () => {
    expect(nextTabIndex(0, "ArrowRight", 4)).toBe(1);
    expect(nextTabIndex(3, "ArrowRight", 4)).toBe(0);
    expect(nextTabIndex(3, "ArrowDown", 4)).toBe(0);
    expect(nextTabIndex(0, "ArrowLeft", 4)).toBe(3);
    expect(nextTabIndex(2, "ArrowUp", 4)).toBe(1);
  });

  it("jumps to the ends with Home and End", () => {
    expect(nextTabIndex(2, "Home", 4)).toBe(0);
    expect(nextTabIndex(0, "End", 4)).toBe(3);
  });

  it("ignores other keys and empty or invalid groups", () => {
    expect(nextTabIndex(1, "Enter", 4)).toBeNull();
    expect(nextTabIndex(0, "ArrowRight", 0)).toBeNull();
    expect(nextTabIndex(0, "ArrowRight", 2.5)).toBeNull();
  });

  it("starts from a clamped index when nothing is selected", () => {
    expect(nextTabIndex(-1, "ArrowRight", 3)).toBe(1);
    expect(nextTabIndex(9, "ArrowLeft", 3)).toBe(1);
  });
});
