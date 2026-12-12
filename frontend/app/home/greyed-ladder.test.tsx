import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it } from "vitest";
import type { Game } from "../catalog/game-state";
import { rankSheet } from "../catalog/rank-emblem";
import type { Release } from "../catalog/model";
import prepared from "../../tests/fixtures/lol-catalog/configuration.json";
import { GreyedTool, preloadModule, type ToolModule } from "./slot";
import { stageFor } from "./stage";
import { ladderView, toolViewFor, type ToolView } from "./tool-view";
import "../../tests/dialog";

// Card #548: the GAMES184 placeholder catalogs publish no services, so a
// closed game's greyed tool draws its ranks from its rank art instead of
// a "—" in every field.
const empty = (slug: string) => ({
  slug,
  services: [],
  config: { references: [] },
});

function show(
  slug: string,
  module: ToolModule | null,
  view: ToolView = empty(slug),
) {
  const game = { slug, name: slug } as unknown as Game;
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: (
          <GreyedTool
            module={module}
            game={game}
            stage={stageFor(slug)}
            climb={null}
            view={view}
            describedBy="state"
            primary={null}
          />
        ),
      },
    ],
    { initialEntries: ["/"] },
  );
  return render(<RouterProvider router={router} />);
}

const tools = {
  "league-of-legends": () => import("./tools/tool-league-of-legends"),
  "dota-2": () => import("./tools/tool-dota-2"),
  valorant: () => import("./tools/tool-valorant"),
  "wild-rift": () => import("./tools/tool-wild-rift"),
};

it.each(Object.entries(tools))(
  "draws %s's ranks greyed when nothing is published",
  async (slug, load) => {
    const { container } = show(slug, await load());
    const tiers = ladderView(slug)?.services[0]?.fields[0]?.options ?? [];
    // Every tier of the game's rank art, each with its emblem.
    expect(tiers.map((tier) => tier.key)).toHaveLength(
      rankSheet(slug)?.cells.length ?? -1,
    );
    for (const tier of tiers)
      expect(container.textContent).toContain(tier.label);
    expect(container.querySelectorAll("img").length).toBeGreaterThanOrEqual(2);
    // Nothing can be chosen and nothing leads to an order or a price.
    for (const input of container.querySelectorAll("input, select, button"))
      expect(input).toBeDisabled();
    expect(screen.queryByRole("link")).toBe(null);
    expect(container.textContent).not.toMatch(/\$|USD/);
  },
);

it("leaves World of Warcraft's content board as it was", async () => {
  // Its board has no rank chooser (#465): the ladder fields are not drawn.
  const { container } = show(
    "world-of-warcraft",
    await import("./tools/tool-world-of-warcraft"),
  );
  expect(container.querySelector(".wow-fields")).toBe(null);
  expect(screen.getAllByRole("radio")).toHaveLength(1);
});

it("draws no ladder for a sheet whose cells are not all rank names", () => {
  // Mobile Legends' labels are "Mythical Honor"…; World of Warcraft's
  // sheet ends in its keystone; an unknown game has no sheet.
  for (const slug of ["mobile-legends", "world-of-warcraft", "no-such-game"])
    expect(ladderView(slug)).toBe(null);
});

it("passes a published view through unchanged", async () => {
  const view = toolViewFor({
    slug: "league-of-legends",
    configuration: prepared,
  } as unknown as Release);
  const { container } = show(
    "league-of-legends",
    await tools["league-of-legends"](),
    view,
  );
  // The published services, not the "—" stand-in.
  for (const service of view.services)
    expect(container.textContent).toContain(service.name);
  const need = screen.getByRole("group", { name: "What do you need?" });
  expect(within(need).getAllByRole("radio")).toHaveLength(view.services.length);
});

it("keeps the shared frame's labelled fields when a tool has no Greyed", async () => {
  await preloadModule("frame");
  const { container } = show("league-of-legends", null);
  expect(container.textContent).not.toContain("Grandmaster");
  expect(screen.getByLabelText("Now")).toBeDisabled();
  expect(screen.getByLabelText("Goal")).toBeDisabled();
});

it.each([
  ["league-of-legends", ".lol-readout", tools["league-of-legends"]],
  ["valorant", ".home-val-readout", tools.valorant],
] as const)(
  "shows %s's ladder ends in its greyed readout",
  async (slug, readout, load) => {
    const { container } = show(slug, await load());
    // The phone readout (LoL) and the badges (VALORANT) show the lowest and
    // highest tier's emblems, decorative, with nothing chosen.
    expect(container.querySelectorAll(`${readout} img`)).toHaveLength(2);
    expect(container.querySelector(readout)).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    // Greyed, nothing steps in: no motion (home.css, the greyed tool).
    expect(container.querySelector(`${readout} [data-step]`)).toBe(null);
  },
);
