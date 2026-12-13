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

it("ships every canvas picture with its master, no provenance and no upscale (#556)", async () => {
  const { readdirSync } = await import("node:fs");
  const { default: pictures } = await import("./game-pictures.json");
  type Box = { x: number; y: number; width: number; height: number };
  type Master = {
    width: number;
    height: number;
    crop?: Box;
    portrait?: Box;
    focal: { x: number; y: number };
  };
  // Each picture's master with the game it is recorded under.
  const recorded = new Map(
    Object.entries(
      masters as Record<string, { pictures?: Record<string, Master> }>,
    ).flatMap(([game, own]) =>
      Object.entries(own.pictures ?? {}).map(
        ([stem, master]) => [stem, { game, ...master }] as const,
      ),
    ),
  );
  expect(Object.keys(pictures).length).toBeGreaterThan(0);
  const expected: string[] = [];
  for (const [stem, picture] of Object.entries(pictures)) {
    // The app record carries layout data only; provenance stays in masters.
    expect(
      Object.keys(picture)
        .filter((key) => key !== "portrait")
        .sort(),
    ).toEqual(["game", "position", "ratio", "widths"]);
    const master = recorded.get(stem);
    expect(master?.game, `${stem} is under its own game`).toBe(picture.game);
    const width = master?.crop?.width ?? master?.width ?? 0;
    expect(picture.ratio[0], stem).toBe(width);
    expect(
      picture.widths.every((w) => w <= width),
      stem,
    ).toBe(true);
    // The canvas framing, recorded once as the master's focal point.
    expect(picture.position, stem).toBe(
      `${String(master?.focal.x)}% ${String(master?.focal.y)}%`,
    );
    for (const w of picture.widths)
      for (const type of ["avif", "webp"])
        expected.push(`${stem}-${String(w)}.${type}`);
    // The 2:3 phone band: the frame's full height, cut at the canvas's own x
    // position, so the same object-position shows the same framing.
    const portrait = "portrait" in picture ? picture.portrait : undefined;
    const band = master?.portrait;
    expect(Boolean(portrait), `${stem} portrait recorded twice`).toBe(
      Boolean(band),
    );
    if (portrait && band) {
      const frame = master.crop ?? {
        x: 0,
        y: 0,
        width: master.width,
        height: master.height,
      };
      expect(portrait.ratio).toEqual([band.width, band.height]);
      expect(band.height).toBe(frame.height);
      expect(band.y).toBe(frame.y);
      expect(Math.abs(band.width / band.height - 2 / 3)).toBeLessThan(0.002);
      expect(
        Math.abs(
          band.x -
            frame.x -
            (master.focal.x / 100) * (frame.width - band.width),
        ),
      ).toBeLessThanOrEqual(1);
      expect(portrait.widths.every((w) => w <= band.width)).toBe(true);
      for (const w of portrait.widths)
        for (const type of ["avif", "webp"])
          expected.push(`${stem}-portrait-${String(w)}.${type}`);
    }
  }
  // Exactly the recorded files ship: none missing, none stray.
  expect(readdirSync(`${import.meta.dirname}/pictures`).sort()).toEqual(
    expected.sort(),
  );
});
