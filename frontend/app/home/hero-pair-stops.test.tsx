import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { configurationSchema, type Release } from "../catalog/model";
import { heroClimbFor } from "./hero-climb";
import { HeroLadder } from "./tools/tool-mobile-legends";

// A game without rank art (#457): its hero pair draws typographic stops,
// and both ends share one size (§6.11), whatever their name lengths.
it("draws a no-art game's hero pair as two stops of one size", () => {
  const configuration = configurationSchema.parse(prepared.configuration);
  for (const reference of configuration.references)
    if (reference.kind === "rank")
      reference.options.forEach((option, index) => {
        option.label = index === 9 ? "Grandmaster" : `Tier ${String(index)}`;
      });
  const found = heroClimbFor({
    id: "release-1",
    slug: "valorant",
    configuration,
  } as Release);
  if (!found) throw new Error("fixture needs a climb");
  // A short and a long name, which would size differently on their own.
  const options = found.config.references.find(
    (reference) => reference.kind === "rank",
  )?.options;
  const climb = {
    ...found,
    example: { from: options?.[0]?.key ?? "", to: options?.[9]?.key ?? "" },
  };
  const router = createMemoryRouter(
    [{ path: "/", element: <HeroLadder climb={climb} /> }],
    { initialEntries: ["/"] },
  );
  const { container } = render(<RouterProvider router={router} />);
  const ends = container.querySelectorAll(".home-pair-end");
  expect(ends).toHaveLength(2);
  expect(container.querySelectorAll(".home-pair-end img")).toHaveLength(0);
  const sizes = [...container.querySelectorAll(".home-pair-end text")].map(
    (text) => text.getAttribute("font-size"),
  );
  expect(
    [...container.querySelectorAll(".home-pair-end text")].map(
      (text) => text.textContent,
    ),
  ).toEqual(["Tier 0", "Grandmaster"]);
  expect(sizes).toHaveLength(2);
  expect(new Set(sizes).size).toBe(1);
});
