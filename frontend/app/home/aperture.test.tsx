import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { gameArtKit } from "../catalog/game-art";
import { Aperture } from "./aperture";
import { stageFor, type Stage } from "./stage";
import { stage as mlbb } from "./stages/mobile-legends";
import { stage as wow } from "./stages/world-of-warcraft";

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

it("keeps the square and 4:5 shapes at the plate's 480 and 960", () => {
  for (const shape of ["square", "portrait-4x5"] as const)
    expect(files(shape)).toEqual({
      avif: "/artwork/portal/game-480.avif 480w, /artwork/portal/game-960.avif 960w",
      webp: "/artwork/portal/game-480.webp 480w, /artwork/portal/game-960.webp 960w",
      src: "/artwork/portal/game-480.webp",
      sizes: Array(2).fill("(min-width: 1024px) 480px, 100vw"),
    });
});

it("gives the 21:9 panorama its own 800 and 1600 files and sizes, and keeps 480 and 960 for the rest (card #465)", () => {
  const files = (stage: typeof wow) => {
    const { container, unmount } = render(
      <Aperture stage={stage} name="Game" />,
    );
    const img = container.querySelector("img");
    const avif = container.querySelector('source[type="image/avif"]');
    const out = {
      src: img?.getAttribute("src"),
      srcset: img?.getAttribute("srcset"),
      avif: avif?.getAttribute("srcset"),
      sizes: [img?.getAttribute("sizes"), avif?.getAttribute("sizes")],
    };
    unmount();
    return out;
  };
  expect(files({ ...wow, art: "wow-flight" })).toEqual({
    src: "/artwork/portal/wow-flight-800.webp",
    srcset:
      "/artwork/portal/wow-flight-800.webp 800w, /artwork/portal/wow-flight-1600.webp 1600w",
    avif: "/artwork/portal/wow-flight-800.avif 800w, /artwork/portal/wow-flight-1600.avif 1600w",
    sizes: Array(2).fill(
      "(min-width: 1024px) 800px, calc(min(100vw - 32px, 640px) * 1.5)",
    ),
  });
  expect(files(mlbb)).toEqual({
    src: "/artwork/portal/mlbb-climb-480.webp",
    srcset:
      "/artwork/portal/mlbb-climb-480.webp 480w, /artwork/portal/mlbb-climb-960.webp 960w",
    avif: "/artwork/portal/mlbb-climb-480.avif 480w, /artwork/portal/mlbb-climb-960.avif 960w",
    sizes: Array(2).fill("(min-width: 1024px) 480px, 100vw"),
  });
});

// Card #464: kit art (a portal export) shows only while staff approve it.
it("shows Wild Rift's kit picture only with art_approved, else the name face", () => {
  const stage = stageFor("wild-rift");
  for (const approved of [false, undefined]) {
    const { container, unmount } = render(
      <Aperture stage={stage} name="Wild Rift" approved={approved} />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("Wild Rift");
    unmount();
  }
  const { container } = render(
    <Aperture stage={stage} name="Wild Rift" approved />,
  );
  expect(container.querySelector("img")?.getAttribute("src")).toBe(
    "/artwork/portal/wildrift-480.webp",
  );
  expect(container.querySelector("source")?.getAttribute("srcset")).toContain(
    "/artwork/portal/wildrift-960.avif 960w",
  );
  expect(container.querySelector("img")?.getAttribute("sizes")).toBe(
    "(min-width: 1024px) 310px, 200px",
  );
});

it("leaves art outside the kit to its stage", () => {
  const { container } = render(
    <Aperture stage={stageFor("mobile-legends")} name="Mobile Legends" />,
  );
  expect(container.querySelector("img")?.getAttribute("src")).toBe(
    "/artwork/portal/mlbb-climb-480.webp",
  );
});

it("serves VALORANT's 3:1 band at 960 and 1920 across the page (card #525)", () => {
  expect(files("band-3x1")).toEqual({
    avif: "/artwork/portal/game-960.avif 960w, /artwork/portal/game-1920.avif 1920w",
    webp: "/artwork/portal/game-960.webp 960w, /artwork/portal/game-1920.webp 1920w",
    src: "/artwork/portal/game-960.webp",
    sizes: Array(2).fill(
      "(min-width: 1024px) min(100vw, 1312px), (min-width: 768px) 100vw, calc((100vw - 32px) * 1.69)",
    ),
  });
});

// Card #525: the kit's widths (checked for size and bytes) are the ones the
// game's aperture asks for, and each game's stage names its kit picture.
it("asks for exactly the kit's portal files for every game with one", () => {
  for (const [slug, art] of gameArtKit) {
    if (!art.portal) continue;
    const stage = stageFor(slug);
    expect(stage.art, slug).toBe(art.name);
    const { container, unmount } = render(
      <Aperture stage={stage} name={slug} approved />,
    );
    const [small, large] = art.portal.widths ?? [480, 960];
    expect(container.querySelector("img")?.getAttribute("srcset"), slug).toBe(
      `/artwork/portal/${art.name}-${String(small)}.webp ${String(small)}w, /artwork/portal/${art.name}-${String(large)}.webp ${String(large)}w`,
    );
    unmount();
  }
});
