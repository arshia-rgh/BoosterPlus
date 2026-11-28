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

it("maps only games with a licensed thumbnail (asset 3), 160 at 1× and 320 at 2×", () => {
  expect(gameThumbnail("mobile-legends")).toEqual({
    src: "/artwork/game-thumbs/mlbb-thumb-160x90.webp",
    avif: "/artwork/game-thumbs/mlbb-thumb-160x90.avif 1x, /artwork/game-thumbs/mlbb-thumb-320x180.avif 2x",
    webp: "/artwork/game-thumbs/mlbb-thumb-160x90.webp 1x, /artwork/game-thumbs/mlbb-thumb-320x180.webp 2x",
  });
  for (const slug of ["dota-2", "valorant", "constructor", "__proto__"])
    expect(gameThumbnail(slug)).toBeUndefined();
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
  const { container } = render(<GameThumbnail slug="mobile-legends" />);
  const frame = container.querySelector(".game-thumbnail");
  expect(frame).toHaveAttribute("aria-hidden", "true");
  const image = frame?.querySelector("img");
  expect(image).toHaveAttribute("alt", "");
  expect(image).toHaveAttribute("width", "160");
  expect(image).toHaveAttribute("height", "90");
  if (!image) throw new Error("Missing thumbnail");
  fireEvent.error(image);
  expect(container).toBeEmptyDOMElement();
  const other = render(<GameThumbnail slug="dota-2" />);
  expect(other.container).toBeEmptyDOMElement();
});

it("puts the thumbnail before the name in a live game's row only (R-037)", () => {
  const game = (slug: string, name: string): Listing["games"][number] => ({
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
    capabilities: [
      { service: "boost", state: "active", description: "", reason: "" },
    ],
  });
  const { container } = render(
    <MemoryRouter>
      <GameCards
        games={[
          game("mobile-legends", "Mobile Legends"),
          game("wild-rift", "Wild Rift"),
        ]}
      />
    </MemoryRouter>,
  );
  const rows = container.querySelectorAll(".game-row");
  expect(rows[0]?.firstElementChild).toHaveClass("game-thumbnail");
  expect(rows[0]).toHaveTextContent(/^Mobile Legends/);
  expect(rows[1]?.querySelector(".game-thumbnail")).toBeNull();
  // The catalog's own key art never shows in the directory.
  expect(container.querySelector('img[src*="catalog-assets"]')).toBeNull();
});
