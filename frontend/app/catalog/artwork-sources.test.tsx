import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { GameArtSources } from "./artwork-sources";

const sources = (source: string, variant: "hero" | "card") =>
  [
    ...render(
      <picture>
        <GameArtSources source={source} variant={variant} />
      </picture>,
    ).container.querySelectorAll("source"),
  ].map((element) => element.getAttribute("srcset"));

it("serves AVIF then WebP for bundled JPEG art", () => {
  expect(sources("/catalog-assets/game-mlbb-1536.jpg", "card")).toEqual([
    "/catalog-assets/game-mlbb-640.avif",
    "/catalog-assets/game-mlbb-640.webp",
  ]);
});

it("serves WebP only for PNG art, whose AVIF shifted colours", () => {
  expect(sources("/catalog-assets/game-valorant-1536.png", "hero")).toEqual([
    "/catalog-assets/game-valorant-640.webp",
    "/catalog-assets/game-valorant-640.png",
    "/catalog-assets/game-valorant-1536.webp",
  ]);
});

it("adds nothing for uploaded art", () => {
  expect(sources("/api/v1/artwork/abc", "hero")).toEqual([]);
});
