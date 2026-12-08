import { expect, it, vi } from "vitest";
import masters from "./game-art-masters.json";

vi.mock("./game-art.json", () => ({
  default: {
    "dota-2": {
      name: "dota",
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

it("ships no master or provenance in the app's record; every game has its masters (#460)", async () => {
  const records = await vi.importActual<{ default: object }>("./game-art.json");
  expect(Object.keys(masters).sort()).toEqual(
    Object.keys(records.default).sort(),
  );
  // The order page's first-load budget counts every byte of this record.
  const keys = (value: unknown): string[] =>
    value && typeof value === "object"
      ? Object.entries(value).flatMap(([key, item]) => [key, ...keys(item)])
      : [];
  const provenance = ["master", "file", "source", "licence", "focal"];
  expect(
    keys(records.default).filter((key) => provenance.includes(key)),
  ).toEqual([]);
});
