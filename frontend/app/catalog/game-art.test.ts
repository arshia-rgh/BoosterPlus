import { expect, it, vi } from "vitest";

vi.mock("./game-art.json", () => ({
  default: {
    "dota-2": {
      name: "dota",
      master: {
        file: "m.png",
        width: 1920,
        height: 1080,
        source: "s",
        licence: "l",
        focal: { x: 50, y: 40 },
      },
      grade: "o7",
      portal: { ratio: [4, 5] },
    },
  },
}));

it("gives a game's kit record only while its art is approved (#374)", async () => {
  const { approvedArt } = await import("./game-art");
  expect(approvedArt("dota-2", true)?.portal).toEqual({ ratio: [4, 5] });
  expect(approvedArt("dota-2", false)).toBeUndefined();
  expect(approvedArt("dota-2", undefined)).toBeUndefined();
  for (const slug of ["mobile-legends", "constructor", "__proto__"])
    expect(approvedArt(slug, true)).toBeUndefined();
});
