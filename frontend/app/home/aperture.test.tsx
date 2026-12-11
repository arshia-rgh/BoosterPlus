import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { Aperture } from "./aperture";
import type { Stage } from "./stage";

const stage = (aperture: Stage["aperture"]): Stage => ({
  sentence: { key: "k", defaults: "d", claims: [] },
  aperture,
  aperturePlacement: "after-hero",
  art: "game",
  copy: {},
});

const files = (shape: Stage["aperture"]) => {
  const { container } = render(<Aperture stage={stage(shape)} name="Game" />);
  const source = container.querySelector("source");
  const img = container.querySelector("img");
  return {
    avif: source?.getAttribute("srcset"),
    webp: img?.getAttribute("srcset"),
    src: img?.getAttribute("src"),
    sizes: [source?.getAttribute("sizes"), img?.getAttribute("sizes")],
  };
};

it("serves League of Legends' 16:9 picture at 960 and 1920 for its column span", () => {
  expect(files("wide-16x9")).toEqual({
    avif: "/artwork/portal/game-960.avif 960w, /artwork/portal/game-1920.avif 1920w",
    webp: "/artwork/portal/game-960.webp 960w, /artwork/portal/game-1920.webp 1920w",
    src: "/artwork/portal/game-960.webp",
    sizes: Array(2).fill(
      "(min-width: 1024px) min(61vw, 867px), calc(100vw - 32px)",
    ),
  });
});

it("keeps every other shape at the plate's 480 and 960", () => {
  for (const shape of ["square", "portrait-4x5", "cinema-21x9"] as const)
    expect(files(shape)).toEqual({
      avif: "/artwork/portal/game-480.avif 480w, /artwork/portal/game-960.avif 960w",
      webp: "/artwork/portal/game-480.webp 480w, /artwork/portal/game-960.webp 960w",
      src: "/artwork/portal/game-480.webp",
      sizes: Array(2).fill("(min-width: 1024px) 480px, 100vw"),
    });
});
