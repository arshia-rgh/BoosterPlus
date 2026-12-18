import { fireEvent, render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import GameCards from "./game-cards";
import { GameThumbnail, gameThumbnail } from "./game-thumbnail";
import type { Listing } from "./model";

beforeEach(() => {
  vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(new Response(null, { status: 404 })),
  );
});
afterEach(() => vi.restoreAllMocks());

it("shows only kit thumbnails whose art is approved (#374), 160 at 1× and 320 at 2×", () => {
  expect(gameThumbnail("mobile-legends", true)).toEqual({
    src: "/artwork/game-thumbs/mlbb-thumb-160x90.webp",
    avif: "/artwork/game-thumbs/mlbb-thumb-160x90.avif 1x, /artwork/game-thumbs/mlbb-thumb-320x180.avif 2x",
    webp: "/artwork/game-thumbs/mlbb-thumb-160x90.webp 1x, /artwork/game-thumbs/mlbb-thumb-320x180.webp 2x",
  });
  // The approval flag is off: the files stay in the build, nothing shows.
  expect(gameThumbnail("mobile-legends", false)).toBeUndefined();
  expect(gameThumbnail("mobile-legends", undefined)).toBeUndefined();
  expect(gameThumbnail("valorant", true)?.src).toBe(
    "/artwork/game-thumbs/valorant-thumb-160x90.webp",
  );
  // Approved but no kit files: nothing to show.
  for (const slug of ["pubg-mobile", "constructor", "__proto__"])
    expect(gameThumbnail(slug, true)).toBeUndefined();
  // Card #464: Wild Rift has its kit thumbnail.
  expect(gameThumbnail("wild-rift", true)?.src).toBe(
    "/artwork/game-thumbs/wildrift-thumb-160x90.webp",
  );
  // Card #462: League of Legends has its kit thumbnail.
  expect(gameThumbnail("league-of-legends", true)?.src).toBe(
    "/artwork/game-thumbs/lol-thumb-160x90.webp",
  );
  // The files are in public, unchanged sizes from the handover.
  for (const [file, limit] of [
    ["mlbb-thumb-160x90.avif", 10_000],
    ["mlbb-thumb-160x90.webp", 10_000],
    ["mlbb-thumb-320x180.avif", 25_000],
    ["mlbb-thumb-320x180.webp", 25_000],
  ] as const) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- file names from the list above
    const bytes = readFileSync(`public/artwork/game-thumbs/${file}`);
    expect(bytes.length).toBeLessThan(limit);
  }
});

it("draws a decorative 160 × 90 thumbnail and leaves the name alone if it fails", () => {
  const { container } = render(
    <GameThumbnail slug="mobile-legends" approved />,
  );
  const frame = container.querySelector(".game-thumbnail");
  expect(frame).toHaveAttribute("aria-hidden", "true");
  const image = frame?.querySelector("img");
  expect(image).toHaveAttribute("alt", "");
  expect(image).toHaveAttribute("width", "160");
  expect(image).toHaveAttribute("height", "90");
  if (!image) throw new Error("Missing thumbnail");
  fireEvent.error(image);
  expect(container).toBeEmptyDOMElement();
  const other = render(<GameThumbnail slug="pubg-mobile" approved />);
  expect(other.container).toBeEmptyDOMElement();
});

it("puts the picture before the name, only for approved kit art (R-037)", () => {
  const game = (
    slug: string,
    name: string,
    art = true,
  ): Listing["games"][number] => ({
    id: slug,
    slug,
    name,
    description: "",
    asset: "/catalog-assets/game-mlbb-640.jpg",
    asset_alt: "",
    published: true,
    paused: false,
    archived: false,
    revision: 1,
    art_approved: art,
    capabilities: [
      { service: "boost", state: "active", description: "", reason: "" },
    ],
  });
  const { container } = render(
    <MemoryRouter>
      <GameCards
        games={[
          game("mobile-legends", "Mobile Legends"),
          // No kit thumbnail: approved, yet nothing to show.
          game("pubg-mobile", "PUBG Mobile"),
          game("mobile-legends", "Mobile Legends, approval withdrawn", false),
        ]}
      />
    </MemoryRouter>,
  );
  // Card #560: the row's picture slot comes first; it holds the kit picture
  // only for approved art that has one.
  const rows = container.querySelectorAll(".game-row");
  expect(rows[0]?.firstElementChild).toHaveClass("game-row-art");
  expect(rows[0]?.querySelector(".game-row-art picture")).not.toBeNull();
  expect(rows[0]).toHaveTextContent(/^Mobile Legends/);
  expect(rows[1]?.querySelector(".game-row-art")).toBeEmptyDOMElement();
  expect(rows[2]?.querySelector(".game-row-art")).toBeEmptyDOMElement();
  // The catalog's own key art never shows in the directory.
  expect(container.querySelector('img[src*="catalog-assets"]')).toBeNull();
});
