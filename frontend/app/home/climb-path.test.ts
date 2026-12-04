import { describe, expect, it } from "vitest";
import {
  along,
  boostPath,
  bridgePath,
  climbPath,
  emblemDiameter,
  type PathPoint,
} from "./climb-path";

// Skill decisions of 13 November 2026: "Nothing overlaps". Emblems are laid
// out in picture space (u right, v down, sizes in picture widths), so a
// separation here holds at every stage size (1024, 1440, the phone poster):
// the stage only scales the picture uniformly.
const families = 10;
const step = 1 / (families - 1);

function separated(
  path: PathPoint[],
  a: number,
  b: number,
  stride: number,
  aspect: number,
) {
  const [ua, va] = along(path, a);
  const [ub, vb] = along(path, b);
  const distance = Math.hypot(ua - ub, (va - vb) / aspect);
  const radii =
    (emblemDiameter(path, a, stride, aspect) +
      emblemDiameter(path, b, stride, aspect)) /
    2;
  return distance - radii;
}

describe("emblem layout on the painted paths", () => {
  it("never overlaps two rank stops on the Climb stairway (story, configurator, package, phone poster)", () => {
    for (let i = 0; i < families; i += 1)
      for (let j = i + 1; j < families; j += 1)
        expect(
          separated(climbPath, i * step, j * step, step, 1),
        ).toBeGreaterThan(0);
  });

  it("keeps the two ends apart on the Boosting stairs and the Handoff bridge", () => {
    expect(separated(boostPath, 0, 1, 0, 16 / 9)).toBeGreaterThan(0);
    expect(separated(bridgePath, 0, 1, 0, 16 / 9)).toBeGreaterThan(0);
  });

  it("caps a size at 85% of the gap to the neighbouring stop", () => {
    for (let i = 0; i < families; i += 1) {
      const t = i * step;
      const [u, v] = along(climbPath, t);
      const [un, vn] = along(climbPath, t + (t + step <= 1 ? step : -step));
      expect(emblemDiameter(climbPath, t, step, 1)).toBeLessThanOrEqual(
        Math.hypot(u - un, v - vn) * 0.85 + 1e-9,
      );
    }
  });
});
