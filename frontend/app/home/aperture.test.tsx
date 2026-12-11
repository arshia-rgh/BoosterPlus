import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { Aperture } from "./aperture";
import { stage as mlbb } from "./stages/mobile-legends";
import { stage as wow } from "./stages/world-of-warcraft";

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
    sizes: Array(2).fill("(min-width: 1024px) 800px, 100vw"),
  });
  expect(files(mlbb)).toEqual({
    src: "/artwork/portal/mlbb-climb-480.webp",
    srcset:
      "/artwork/portal/mlbb-climb-480.webp 480w, /artwork/portal/mlbb-climb-960.webp 960w",
    avif: "/artwork/portal/mlbb-climb-480.avif 480w, /artwork/portal/mlbb-climb-960.avif 960w",
    sizes: Array(2).fill("(min-width: 1024px) 480px, 100vw"),
  });
});
