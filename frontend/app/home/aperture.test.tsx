import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { Aperture } from "./aperture";
import { stageFor } from "./stage";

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
});

it("leaves art outside the kit to its stage", () => {
  const { container } = render(
    <Aperture stage={stageFor("mobile-legends")} name="Mobile Legends" />,
  );
  expect(container.querySelector("img")?.getAttribute("src")).toBe(
    "/artwork/portal/mlbb-climb-480.webp",
  );
});
