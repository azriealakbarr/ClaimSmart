import { describe, expect, it } from "vitest";
import {
  FOLIO_TRANSIT_TURN,
  clamp01,
  folioPoseForProgress,
  folioReferenceLine,
  lerp,
  pinnedStepTop,
  pointerOffset,
  sceneProgress,
  scrollProgress,
  stationProgress,
  stepIndex,
  stepProgress,
  type FolioStation,
} from "@/lib/landing/scroll";

describe("clamp01", () => {
  it("clamps to 0..1 and maps non-finite input to 0", () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(0.42)).toBe(0.42);
    expect(clamp01(7)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("lerp", () => {
  it("interpolates between both ends", () => {
    expect(lerp(0, 100, 0)).toBe(0);
    expect(lerp(0, 100, 0.25)).toBe(25);
    expect(lerp(84, 0, 1)).toBe(0);
    expect(lerp(-10, 10, 0.5)).toBe(0);
  });

  it("extrapolates outside 0..1 so callers decide whether to clamp", () => {
    expect(lerp(0, 10, 1.5)).toBe(15);
    expect(lerp(0, 10, -1)).toBe(-10);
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

describe("scrollProgress", () => {
  const vh = 800;

  it("midline mode matches sceneProgress", () => {
    expect(scrollProgress("midline", -600, 2000, vh)).toBeCloseTo(sceneProgress(-600, 2000, vh), 6);
  });

  it("pinned mode spans the sticky run", () => {
    expect(scrollProgress("pinned", 64, 1240, vh)).toBe(0);
    expect(scrollProgress("pinned", -220, 1240, vh)).toBeCloseTo(0.5, 6);
    expect(scrollProgress("pinned", -440, 1240, vh)).toBe(1);
    expect(scrollProgress("pinned", 10, 600, vh)).toBe(0);
    expect(scrollProgress("pinned", -10, 600, vh)).toBe(1);
  });

  it("through mode runs from entering at the bottom to leaving at the top", () => {
    expect(scrollProgress("through", vh, 400, vh)).toBe(0);
    expect(scrollProgress("through", 200, 400, vh)).toBeCloseTo(0.5, 6);
    expect(scrollProgress("through", -400, 400, vh)).toBe(1);
  });

  it("enter mode completes once the top reaches 40% of the viewport", () => {
    expect(scrollProgress("enter", vh, 400, vh)).toBe(0);
    expect(scrollProgress("enter", vh * 0.7, 400, vh)).toBeCloseTo(0.5, 6);
    expect(scrollProgress("enter", vh * 0.4, 400, vh)).toBe(1);
  });

  it("reveal mode completes when the bottom reaches the viewport bottom", () => {
    expect(scrollProgress("reveal", vh, 600, vh)).toBe(0);
    expect(scrollProgress("reveal", vh - 300, 600, vh)).toBeCloseTo(0.5, 6);
    expect(scrollProgress("reveal", vh - 600, 600, vh)).toBe(1);
  });

  it("treats empty or non-finite heights as 0", () => {
    expect(scrollProgress("through", 0, 0, vh)).toBe(0);
    expect(scrollProgress("pinned", 0, Number.NaN, vh)).toBe(0);
  });
});

describe("stepIndex", () => {
  it("splits progress into equal bands and keeps 1 on the last step", () => {
    expect(stepIndex(0, 4)).toBe(0);
    expect(stepIndex(0.249, 4)).toBe(0);
    expect(stepIndex(0.25, 4)).toBe(1);
    expect(stepIndex(0.5, 4)).toBe(2);
    expect(stepIndex(0.99, 4)).toBe(3);
    expect(stepIndex(1, 4)).toBe(3);
  });

  it("clamps out-of-range progress and guards step counts below 1", () => {
    expect(stepIndex(-2, 4)).toBe(0);
    expect(stepIndex(3, 4)).toBe(3);
    expect(stepIndex(Number.NaN, 4)).toBe(0);
    expect(stepIndex(0.8, 0)).toBe(0);
    expect(stepIndex(0.8, Number.NaN)).toBe(0);
  });
});

describe("stepProgress", () => {
  it("reports progress inside the current band", () => {
    expect(stepProgress(0.125, 4)).toBeCloseTo(0.5, 6);
    expect(stepProgress(0.3, 4)).toBeCloseTo(0.2, 6);
    expect(stepProgress(1, 4)).toBe(1);
    expect(stepProgress(0.4, 0)).toBeCloseTo(0.4, 6);
  });
});

describe("pinnedStepTop", () => {
  it("lands a pinned scene in the centre of each step", () => {
    const height = 3600;
    const vh = 900;
    for (let step = 0; step < 4; step += 1) {
      const progress = scrollProgress("pinned", pinnedStepTop(step, 4, height, vh), height, vh);
      expect(progress).toBeCloseTo((step + 0.5) / 4, 6);
      expect(stepIndex(progress, 4)).toBe(step);
    }
  });

  it("clamps steps outside the scene", () => {
    expect(pinnedStepTop(-1, 4, 2000, 800)).toBe(pinnedStepTop(0, 4, 2000, 800));
    expect(pinnedStepTop(9, 4, 2000, 800)).toBe(pinnedStepTop(3, 4, 2000, 800));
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

describe("folioReferenceLine", () => {
  const vh = 900;

  it("starts at the top edge so the opening dock owns the first screen", () => {
    expect(folioReferenceLine(0, 8000, vh)).toBe(0);
    expect(folioReferenceLine(200, 8000, vh)).toBe(200);
  });

  it("sits on the midline through the body of the page", () => {
    expect(folioReferenceLine(3000, 8000, vh)).toBe(450);
  });

  it("sinks to the bottom edge at the end so the last dock is always reached", () => {
    expect(folioReferenceLine(8000, 8000, vh)).toBe(900);
    expect(folioReferenceLine(7800, 8000, vh)).toBe(700);
  });

  it("returns 0 for an empty viewport", () => {
    expect(folioReferenceLine(100, 1000, 0)).toBe(0);
  });
});

describe("stationProgress", () => {
  const centers = [100, 500, 1300];

  it("reads 0 before the first dock and the last index after the last dock", () => {
    expect(stationProgress(centers, 40)).toBe(0);
    expect(stationProgress(centers, 2000)).toBe(2);
    expect(stationProgress([], 300)).toBe(0);
  });

  it("interpolates between neighbouring docks", () => {
    expect(stationProgress(centers, 300)).toBeCloseTo(0.5, 6);
    expect(stationProgress(centers, 500)).toBe(1);
    expect(stationProgress(centers, 1100)).toBeCloseTo(1.75, 6);
  });

  it("skips past docks that share a position", () => {
    expect(stationProgress([100, 100, 400], 100)).toBe(0);
    expect(stationProgress([100, 100, 400], 250)).toBeCloseTo(1.5, 6);
  });
});

describe("folioPoseForProgress", () => {
  const stations: FolioStation[] = [
    { x: 1000, y: 450, width: 440, rx: 6, ry: -14, rz: 2 },
    { x: 300, y: 450, width: 400, rx: 3, ry: 10, rz: -3 },
    { x: 300, y: 450, width: 260, rx: 0, ry: 4, rz: -4 },
  ];

  it("rests exactly on a dock at integer progress", () => {
    expect(folioPoseForProgress(0, stations)).toEqual({ ...stations[0], station: 0, transit: 0 });
    const second = folioPoseForProgress(1, stations);
    expect(second.x).toBe(300);
    expect(second.width).toBe(400);
    expect(second.station).toBe(1);
    expect(second.transit).toBeCloseTo(0, 6);
  });

  it("eases position, width and tilt halfway between docks with a mid-transit paper turn", () => {
    const pose = folioPoseForProgress(0.5, stations);
    expect(pose.x).toBeCloseTo(650, 6);
    expect(pose.width).toBeCloseTo(420, 6);
    expect(pose.rx).toBeCloseTo(4.5, 6);
    expect(pose.transit).toBeCloseTo(1, 6);
    expect(pose.ry).toBeCloseTo(-2 - FOLIO_TRANSIT_TURN, 6);
    expect(pose.station).toBe(1);
  });

  it("eases in and out instead of moving linearly", () => {
    const early = folioPoseForProgress(0.1, stations);
    expect(early.x).toBeGreaterThan(lerp(1000, 300, 0.1));
    expect(early.station).toBe(0);
  });

  it("does not add a sideways turn between docks in the same column", () => {
    expect(folioPoseForProgress(1.5, stations).ry).toBeCloseTo(7, 6);
  });

  it("clamps out-of-range and non-finite progress to the first or last dock", () => {
    expect(folioPoseForProgress(-3, stations).x).toBe(1000);
    expect(folioPoseForProgress(9, stations)).toMatchObject({ x: 300, width: 260, station: 2 });
    expect(folioPoseForProgress(Number.NaN, stations).station).toBe(0);
  });

  it("handles one or zero docks", () => {
    expect(folioPoseForProgress(0.7, [stations[1]!])).toEqual({ ...stations[1], station: 0, transit: 0 });
    expect(folioPoseForProgress(0.7, []).width).toBe(0);
  });
});
