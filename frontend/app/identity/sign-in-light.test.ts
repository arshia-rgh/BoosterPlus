import { expect, it } from "vitest";
import { poseAt, rest, rimAt } from "./sign-in-light";

// A 720 × 800 stage frame with a 551 px logo centred in it: one CSS px is
// one logo unit, and the logo's box starts at (84.5, 348).
const frame = { left: 0, top: 0, width: 720, height: 800 };

it("puts the light under the pointer and leaves the plate flat at the centre", () => {
  expect(poseAt(360, 400, frame, 551)).toEqual({
    x: 275.5,
    y: 52,
    tx: 0,
    ty: 0,
  });
  // The logo's own top-left corner.
  expect(poseAt(84.5, 348, frame, 551)).toMatchObject({ x: 0, y: 0 });
});

it("scales with the logo's width and clamps at the stage's edges", () => {
  // Half the width: one CSS px is two logo units.
  expect(poseAt(360 + 10, 400, frame, 275.5).x).toBeCloseTo(295.5);
  expect(poseAt(-500, -500, frame, 551)).toEqual({
    x: -80,
    y: -110,
    tx: -1,
    ty: -1,
  });
  expect(poseAt(5000, 5000, frame, 551)).toEqual({
    x: 631,
    y: 214,
    tx: 1,
    ty: 1,
  });
});

it("fades the rim out as the light crosses the centre", () => {
  expect(rimAt(275, 52).strength).toBe(0);
  // The server-rendered rest pose: full strength from the upper left.
  const atRest = rimAt(rest.x, rest.y);
  expect(atRest.strength).toBe(1);
  expect(atRest.azimuth).toBeCloseTo(227.3, 1);
  // To the right of the logo the rim comes from the right.
  expect(rimAt(600, 52).azimuth).toBe(0);
});
