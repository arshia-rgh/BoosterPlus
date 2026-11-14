import { describe, expect, it } from "vitest";
import { depthAllowed, depthMaps, type DepthEnvironment } from "./gate";
import { coverTransform, parsePosition, settle } from "./world-depth";

const allowed: DepthEnvironment = {
  game: "mlbb",
  search: "?world-depth=preview",
  previewBuild: true,
  reducedMotion: false,
  forcedColors: false,
  saveData: false,
  deviceMemory: 8,
  played: false,
};

describe("World depth gate (06-3d-plan §3.3)", () => {
  it("keeps the unreviewed depth map off without the preview opt-in", () => {
    // DESIGN §15.2 item 5: the effect ships only with a reviewed depth map.
    expect(depthMaps.mlbb?.reviewed).toBe(false);
    expect(depthAllowed({ ...allowed, search: "" })).toBe(false);
    expect(depthAllowed({ ...allowed, search: "?world-depth=yes" })).toBe(
      false,
    );
    expect(depthAllowed(allowed)).toBe(true);
    // Production builds ignore the parameter (review W3D-03).
    expect(depthAllowed({ ...allowed, previewBuild: false })).toBe(false);
  });

  it("skips games without a depth map and uploaded art", () => {
    expect(depthAllowed({ ...allowed, game: null })).toBe(false);
    expect(depthAllowed({ ...allowed, game: "dota" })).toBe(false);
  });

  it("respects motion, colour, data and device limits", () => {
    expect(depthAllowed({ ...allowed, reducedMotion: true })).toBe(false);
    expect(depthAllowed({ ...allowed, forcedColors: true })).toBe(false);
    expect(depthAllowed({ ...allowed, saveData: true })).toBe(false);
    expect(depthAllowed({ ...allowed, deviceMemory: 2 })).toBe(false);
    expect(depthAllowed({ ...allowed, deviceMemory: 4 })).toBe(true);
    // Browsers without the hint (Safari, Firefox) are not excluded.
    expect(depthAllowed({ ...allowed, deviceMemory: undefined })).toBe(true);
  });

  it("plays once per session, while previews replay", () => {
    expect(depthAllowed({ ...allowed, played: true })).toBe(true);
    depthMaps.mlbb = { reviewed: true };
    try {
      const reviewed = { ...allowed, search: "", previewBuild: false };
      expect(depthAllowed(reviewed)).toBe(true);
      expect(depthAllowed({ ...reviewed, played: true })).toBe(false);
    } finally {
      depthMaps.mlbb = { reviewed: false };
    }
  });
});

describe("World depth frame mapping", () => {
  it("matches object-fit: cover for a wide image in a tall box", () => {
    // 1536 × 1024 art in a 390 × 400 phone aperture, framed at 70% 30%.
    const result = coverTransform(
      { width: 390, height: 400 },
      { width: 1536, height: 1024 },
      parsePosition("70% 30%"),
    );
    const drawnWidth = 1536 * (400 / 1024);
    expect(result.scale[1]).toBeCloseTo(1);
    expect(result.offset[1]).toBeCloseTo(0);
    expect(result.scale[0]).toBeCloseTo(390 / drawnWidth);
    // 70% of the overflow is hidden on the left.
    expect(result.offset[0]).toBeCloseTo(
      ((drawnWidth - 390) * 0.7) / drawnWidth,
    );
    // The visible window stays inside the image.
    expect(
      (result.offset[0] ?? 0) + (result.scale[0] ?? 0),
    ).toBeLessThanOrEqual(1 + 1e-9);
  });

  it("matches object-fit: cover for a wide box and pixel positions", () => {
    const result = coverTransform(
      { width: 1000, height: 400 },
      { width: 1536, height: 1024 },
      parsePosition("0px 50%"),
    );
    expect(result.scale[0]).toBeCloseTo(1);
    expect(result.offset[0]).toBeCloseTo(0);
    expect(result.scale[1]).toBeCloseTo(400 / (1024 * (1000 / 1536)));
  });

  it("falls back to centre for unreadable positions", () => {
    expect(parsePosition("")).toEqual([
      { x: 50, unit: "%" },
      { x: 50, unit: "%" },
    ]);
  });
});

describe("World depth timing", () => {
  it("starts and ends on the still frame and settles once", () => {
    expect(settle(0)).toBe(0);
    expect(settle(1)).toBe(0);
    expect(settle(-1)).toBe(0);
    expect(settle(2)).toBe(0);
    const samples = Array.from({ length: 101 }, (_, i) => settle(i / 100));
    const peak = samples.indexOf(Math.max(...samples));
    expect(peak).toBeGreaterThan(25);
    expect(peak).toBeLessThan(45);
    expect(Math.max(...samples)).toBeCloseTo(1, 2);
    // One rise and one fall: no second bump (it settles and stays still).
    const after = samples.slice(peak);
    for (let i = 1; i < after.length; i += 1)
      // eslint-disable-next-line security/detect-object-injection -- numeric index into a local array.
      expect(after[i]).toBeLessThanOrEqual((after[i - 1] ?? 0) + 1e-12);
    // It keeps settling until the end rather than sitting still (no static
    // tail), and is below 1% of the peak in the last 5%.
    expect(settle(0.8)).toBeGreaterThan(0.05);
    expect(settle(0.95)).toBeLessThan(0.01);
  });
});
