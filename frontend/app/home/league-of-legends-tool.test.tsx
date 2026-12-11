import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import prepared from "../../tests/fixtures/lol-catalog/configuration.json";
import type { Release, Service } from "../catalog/model";
import type { Game } from "../catalog/game-state";
import { climbChoiceHandoff } from "../catalog/climb-choice";
import { rankArtwork } from "../catalog/rank-emblem";
import { heroClimbFor } from "./hero-climb";
import { stageFor } from "./stage";
import { toolViewFor } from "./tool-view";
import LeagueOfLegendsTool, {
  ascent,
  Greyed,
} from "./tools/tool-league-of-legends";
import "../../tests/dialog";

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock("../ui/reduced-motion", async (original) => ({
  ...(await original<typeof import("../ui/reduced-motion")>()),
  useMotionReduced: () => motion.reduced,
}));

// Card #462: League of Legends' ranked column against the fixture catalog
// (staff supply; three services, ten tiers, LP on the Now rank).
const release = {
  id: "release-1",
  slug: "league-of-legends",
  configuration: prepared,
} as unknown as Release;
const view = toolViewFor(release);
const game = {
  slug: "league-of-legends",
  name: "League of Legends",
} as unknown as Game;
const props = { game, stage: stageFor(game.slug), climb: null, view };

function Handed() {
  const state: unknown = useLocation().state;
  return <pre data-testid="state">{JSON.stringify(state)}</pre>;
}
function mount(element: React.ReactNode) {
  const router = createMemoryRouter(
    [
      { path: "/", element },
      { path: "/games/:slug/boosting/:service", element: <Handed /> },
    ],
    { initialEntries: ["/"] },
  );
  return render(<RouterProvider router={router} />);
}
const pick = (name: string) => {
  fireEvent.click(screen.getAllByRole("radio", { name })[0] as HTMLElement);
};

const animate = vi.fn();

beforeEach(() => {
  motion.reduced = false;
  animate.mockClear();
  ascent.played = false;
  Element.prototype.animate = animate as never;
});

it("builds a climb in the ranked column and hands it to the configurator", () => {
  const { container } = mount(<LeagueOfLegendsTool {...props} />);
  // Regions in DOM (and Tab) order: situation, climb, actions.
  expect(
    [
      ...container.querySelectorAll(".lol-situation, .lol-climb, .lol-actions"),
    ].map((region) => region.className.split(" ")[0]),
  ).toEqual(["lol-situation", "lol-climb", "home-hero-actions"]);
  // One radio card per published service, the first chosen.
  const need = screen.getByRole("group", { name: "What do you need?" });
  expect(within(need).getAllByRole("radio")).toHaveLength(3);
  expect(
    within(need).getByRole("radio", { name: "Division boost" }),
  ).toBeChecked();
  // Ten tiers, highest first; an apex tier is one radio.
  const rows = container.querySelectorAll(".lol-inline .lol-row");
  expect(rows).toHaveLength(10);
  expect(rows[0]?.textContent).toBe("Challenger");
  expect(rows[9]?.textContent).toBe("IronIIIIIIIV");
  // No LP until the Now rank is chosen; the primary says what is missing.
  expect(container.querySelector(".lol-lp")).toBeNull();
  const build = screen.getByRole("link", { name: "Build this boost" });
  expect(build).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(build);
  expect(document.activeElement).toHaveTextContent("Pick your current rank");

  pick("Gold II");
  // The column turns to Goal by itself; LP runs 0 to the rank's units.
  expect(screen.getByRole("radio", { name: "Goal" })).toBeChecked();
  const lp = screen.getByRole("spinbutton", { name: "Current LP (0–100)" });
  expect(lp).toHaveAttribute("aria-valuemax", "100");
  // §6.3: the range in the label, 0 by default.
  expect(lp).toHaveValue("0");
  pick("Platinum III");
  fireEvent.change(lp, { target: { value: "60" } });
  fireEvent.click(screen.getByRole("radio", { name: "Ranked Flex" }));
  expect(container.querySelector(".lol-recap")).toHaveTextContent(
    "From Gold II to Platinum III",
  );
  // One stroke piece per tier crossed, drawn once with the motion.
  expect(container.querySelectorAll(".lol-inline .lol-stroke")).toHaveLength(2);
  expect(animate).toHaveBeenCalled();
  // The hand-off: the chosen service and its answers, never the example.
  fireEvent.click(build);
  const state: unknown = JSON.parse(screen.getByTestId("state").textContent);
  expect(state).toEqual({
    climbChoice: {
      service: "division_boost",
      answers: {
        queue: "flex",
        from_rank: "gold_2",
        from_lp: "60",
        to_rank: "platinum_3",
      },
      example: false,
    },
  });
  // The configurator takes it as it is.
  expect(
    climbChoiceHandoff({
      state,
      hasDraft: false,
      service: release.configuration.services[0] as Service,
      config: release.configuration,
    })?.answers,
  ).toEqual({
    queue: "flex",
    from_rank: "gold_2",
    from_lp: "60",
    to_rank: "platinum_3",
  });
});

it("moves the choice with arrow keys and commits it with Enter or a click", () => {
  mount(<LeagueOfLegendsTool {...props} />);
  const column = screen.getAllByRole("group", { name: "Current rank" })[0];
  const arrow = (from: string, to: string) => {
    const radio = within(column as HTMLElement).getByRole("radio", {
      name: from,
    });
    fireEvent.keyDown(radio, { key: "ArrowDown" });
    fireEvent.click(
      within(column as HTMLElement).getByRole("radio", { name: to }),
    );
  };
  arrow("Gold I", "Gold II");
  // An arrow key only moves Now: the column stays on Now, nothing is said.
  expect(screen.getByRole("radio", { name: "Now" })).toBeChecked();
  arrow("Gold II", "Gold III");
  expect(screen.getByRole("radio", { name: "Now" })).toBeChecked();
  fireEvent.keyDown(
    screen.getAllByRole("radio", { name: "Gold III" })[0] as HTMLElement,
    {
      key: "Enter",
    },
  );
  // Enter commits it: the column turns to Goal and says so.
  expect(screen.getByRole("radio", { name: "Goal" })).toBeChecked();
  expect(
    screen.getByText("Editing your goal. Pick your goal rank."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "From Gold III" }),
  ).toBeInTheDocument();
});

it("commits a cell reached by arrow keys with Space or a click on it", () => {
  mount(<LeagueOfLegendsTool {...props} />);
  const column = screen.getAllByRole("group", { name: "Current rank" })[0];
  const cell = (name: string) =>
    within(column as HTMLElement).getByRole("radio", { name });
  fireEvent.keyDown(cell("Gold I"), { key: "ArrowDown" });
  fireEvent.click(cell("Gold II"));
  expect(screen.getByRole("radio", { name: "Now" })).toBeChecked();
  // Space on the chosen cell (no change event) still commits it.
  fireEvent.keyDown(cell("Gold II"), { key: " " });
  expect(screen.getByRole("radio", { name: "Goal" })).toBeChecked();
  fireEvent.click(screen.getByRole("radio", { name: "Now" }));
  // The switch back clears the announcement, so the next flip is spoken.
  expect(
    screen.queryByText("Editing your goal. Pick your goal rank."),
  ).toBeNull();
});

it("keeps focus on Now as it is committed, and never takes it as the goal", () => {
  mount(<LeagueOfLegendsTool {...props} />);
  const column = screen.getAllByRole("group", { name: "Current rank" })[0];
  const gold = within(column as HTMLElement).getByRole("radio", {
    name: "Gold II",
  });
  gold.focus();
  fireEvent.keyDown(gold, { key: " " });
  // R-052 by aria-disabled, so the focused cell is not dropped.
  expect(screen.getByRole("radio", { name: "Goal" })).toBeChecked();
  expect(gold).toHaveAttribute("aria-disabled", "true");
  expect(gold).toHaveFocus();
  fireEvent.keyDown(gold, { key: " " });
  fireEvent.click(gold);
  expect(screen.queryByText(/^From Gold II to/)).toBeNull();
  expect(gold.closest("label")).toHaveAttribute("data-end", "current");
});

it("hands off the LP shown by default when none is typed", () => {
  mount(<LeagueOfLegendsTool {...props} />);
  pick("Gold II");
  pick("Platinum III");
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  const state: unknown = JSON.parse(screen.getByTestId("state").textContent);
  expect(
    climbChoiceHandoff({
      state,
      hasDraft: false,
      service: release.configuration.services[0] as Service,
      config: release.configuration,
    })?.answers,
  ).toMatchObject({ from_rank: "gold_2", from_lp: "0", to_rank: "platinum_3" });
});

it("leaves a typed LP out of range out of the hand-off", () => {
  mount(<LeagueOfLegendsTool {...props} />);
  pick("Gold II");
  fireEvent.change(
    screen.getByRole("spinbutton", { name: "Current LP (0–100)" }),
    {
      target: { value: "150" },
    },
  );
  pick("Platinum III");
  fireEvent.click(screen.getByRole("radio", { name: "Ranked Flex" }));
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  const state: unknown = JSON.parse(screen.getByTestId("state").textContent);
  // The configurator takes the rest: ranks and queue, no LP.
  expect(
    climbChoiceHandoff({
      state,
      hasDraft: false,
      service: release.configuration.services[0] as Service,
      config: release.configuration,
    })?.answers,
  ).toEqual({ queue: "flex", from_rank: "gold_2", to_rank: "platinum_3" });
});

it("keeps the sheet open while arrow keys move the choice", () => {
  const { container } = mount(<LeagueOfLegendsTool {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "From —" }));
  const sheet = container.querySelector("dialog.lol-sheet") as HTMLElement;
  fireEvent.keyDown(within(sheet).getByRole("radio", { name: "Gold I" }), {
    key: "ArrowDown",
  });
  fireEvent.click(within(sheet).getByRole("radio", { name: "Gold II" }));
  expect(sheet.querySelector(".lol-column")).not.toBeNull();
  fireEvent.keyDown(within(sheet).getByRole("radio", { name: "Gold II" }), {
    key: "Enter",
  });
  expect(sheet.querySelector(".lol-column")).toBeNull();
  expect(
    screen.getByRole("button", { name: "From Gold II" }),
  ).toBeInTheDocument();
});

it("says a goal below Now is not a climb, and draws no stroke", () => {
  const { container } = mount(<LeagueOfLegendsTool {...props} />);
  pick("Gold II");
  pick("Silver I");
  expect(container.querySelector(".lol-recap")).toHaveTextContent(
    // The rank name is bidi-isolated (card #461, rank-ladder.tsx).
    "Your goal must be above \u2068Gold II\u2069",
  );
  expect(container.querySelectorAll(".lol-stroke")).toHaveLength(0);
  // R-042: the goal is kept and marked amber; R-052: Now is no goal target.
  const inline = container.querySelector(".lol-inline") as HTMLElement;
  expect(
    within(inline).getByRole("radio", { name: "Silver I" }).closest("label"),
  ).toHaveAttribute("data-invalid");
  expect(
    within(inline).getByRole("radio", { name: "Gold II" }),
  ).toHaveAttribute("aria-disabled", "true");
});

it("puts each tier's emblem on its row and lights them once, then with the climb", () => {
  const { container } = mount(<LeagueOfLegendsTool {...props} />);
  const emblems = container.querySelectorAll(
    ".lol-inline .lol-row > .rank-goal-emblem",
  );
  expect(emblems).toHaveLength(10);
  // Top down: Challenger's cell is 9, Iron's 0.
  expect(emblems[0]?.querySelector("img")).toHaveAttribute("data-cell", "9");
  expect(emblems[9]?.querySelector("img")).toHaveAttribute("data-cell", "0");
  // The first-view wave: every emblem once, from Iron up.
  expect(animate).toHaveBeenCalledTimes(10);
  expect(animate.mock.contexts[0]).toBe(emblems[9]);
  // Hidden row emblems (below 1280 px) do not use the wave up.
  animate.mockClear();
  ascent.played = false;
  const hidden = document.createElement("style");
  hidden.textContent = ".rank-goal-emblem{display:none}";
  document.head.append(hidden);
  mount(<LeagueOfLegendsTool {...props} />).unmount();
  hidden.remove();
  expect(animate).not.toHaveBeenCalled();
  expect(ascent.played).toBe(false);
  ascent.played = true;
  // Once per page load: a second mount does not replay it.
  mount(<LeagueOfLegendsTool {...props} />).unmount();
  expect(animate).not.toHaveBeenCalled();
  animate.mockClear();
  pick("Gold II");
  pick("Platinum III");
  // Each crossed tier's emblem lights with its stroke piece.
  const lit = animate.mock.calls.filter(
    ([frames]) =>
      JSON.stringify(frames) === '{"opacity":[0.55,1],"scale":[0.9,1]}',
  );
  expect(lit).toHaveLength(2);
  expect(container.querySelector(".lol-inline .lol-column")).toHaveAttribute(
    "data-side",
    "goal",
  );
  const faded = () =>
    animate.mock.calls.filter(
      ([frames]) =>
        JSON.stringify(frames) === '{"opacity":[0,1],"scale":[0.92,1]}',
    ).length;
  expect(faded()).toBe(1);
  // A new climb cancels the last one's runs; a new Now alone does not fade
  // the readout's Goal again.
  const cancel = vi.fn();
  animate.mockImplementation(() => ({ cancel }));
  fireEvent.click(screen.getByRole("radio", { name: "Now" }));
  pick("Gold I");
  expect(cancel).not.toHaveBeenCalled();
  pick("Gold III");
  expect(cancel).toHaveBeenCalled();
  expect(faded()).toBe(1);
  animate.mockReset();
});

it("redraws the stroke instantly under reduced motion", () => {
  motion.reduced = true;
  const { container } = mount(<LeagueOfLegendsTool {...props} />);
  pick("Gold II");
  pick("Gold I");
  expect(container.querySelectorAll(".lol-inline .lol-stroke")).toHaveLength(1);
  expect(animate).not.toHaveBeenCalled();
});

it("shows another service's own fields in the climb's place", () => {
  const { container } = mount(<LeagueOfLegendsTool {...props} />);
  fireEvent.click(screen.getByRole("radio", { name: "Placement games" }));
  const own = container.querySelector(".lol-climb");
  expect(own?.querySelector(".lol-column")).toBeNull();
  expect(
    within(own as HTMLElement).getByRole("spinbutton", {
      name: "Placement games",
    }),
  ).toBeInTheDocument();
  // The queue stays in the situation region.
  expect(
    within(container.querySelector(".lol-situation") as HTMLElement).getByRole(
      "radio",
      { name: "Ranked Solo/Duo" },
    ),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute(
    "href",
    "/games/league-of-legends/boosting/placement_games",
  );
  // A service with nothing but its queue renders no empty climb region.
  fireEvent.click(screen.getByRole("radio", { name: "Ranked unlock" }));
  expect(container.querySelector(".lol-climb")).toBeNull();
});

it("opens the column in a bottom sheet from the From and To rows", () => {
  const { container } = mount(<LeagueOfLegendsTool {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "From —" }));
  const sheet = container.querySelector("dialog.lol-sheet") as HTMLElement;
  expect(within(sheet).getByText("Your current rank")).toBeInTheDocument();
  fireEvent.click(within(sheet).getByRole("radio", { name: "Gold II" }));
  expect(
    screen.getByRole("button", { name: "From Gold II" }),
  ).toBeInTheDocument();
  expect(sheet.querySelector(".lol-column")).toBeNull();
});

it("greys the published column with nothing chosen and no motion", () => {
  const { container } = mount(
    <Greyed {...props} describedBy="state" primary={null} />,
  );
  const fieldset = container.querySelector("fieldset.tool-fieldset");
  expect(fieldset).toBeDisabled();
  expect(fieldset).toHaveAttribute("aria-describedby", "state");
  // Each region its own greyed box; the readout outside the fieldset.
  expect(
    [...container.querySelectorAll(".tool-greyed")].map(
      (region) => region.className.split(" ")[0],
    ),
  ).toEqual(["lol-situation", "lol-climb", "home-hero-actions", "lol-readout"]);
  expect(
    container.querySelector(".lol-readout")?.closest("fieldset"),
  ).toBeNull();
  expect(container.querySelectorAll(".lol-inline .lol-row")).toHaveLength(10);
  expect(container.querySelectorAll("input:checked")).toHaveLength(0);
  expect(container.querySelector(".lol-stroke, dialog")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Build this boost" }),
  ).toBeDisabled();
  expect(animate).not.toHaveBeenCalled();
});

it("puts another open service's live link in the actions' place", () => {
  const { container } = mount(
    <Greyed
      {...props}
      describedBy="state"
      primary={{ label: "Open the shop", to: "/games/league-of-legends/shop" }}
    />,
  );
  const link = screen.getByRole("link", { name: "Open the shop" });
  expect(link.closest("fieldset, .tool-greyed")).toBeNull();
  expect(link.parentElement).toHaveClass("lol-actions");
  expect(container.querySelector(".tool-greyed.lol-actions")).toBeNull();
});

it("greys a frame of labels and dashes when nothing is published", () => {
  for (const blank of [null, { ...view, services: [] }]) {
    const { container, unmount } = mount(
      <Greyed {...props} view={blank} describedBy="state" primary={null} />,
    );
    expect(screen.getByRole("radio", { name: "—" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Now" })).toBeDisabled();
    expect(container.querySelector(".lol-column")).toHaveTextContent("—");
    expect(screen.getByLabelText("Current LP")).toHaveValue("");
    expect(
      screen.getByRole("button", { name: "Build this boost" }),
    ).toBeDisabled();
    unmount();
  }
});

it("falls back to the climb slice while the loader sends no view (until #461)", () => {
  const climb = heroClimbFor(release) ?? null;
  expect(climb).not.toBeNull();
  const { container } = mount(
    <LeagueOfLegendsTool {...props} view={null} climb={climb} />,
  );
  expect(screen.getByRole("radio", { name: "Division boost" })).toBeChecked();
  expect(container.querySelector(".lol-inline")).not.toBeNull();
  // Other services exist: the link names this one, never /custom.
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/league-of-legends/boosting/division_boost");
});

it("names Riot's tier emblem for a catalog rank label, and none otherwise", () => {
  expect(rankArtwork("league-of-legends", "Gold II")).toBe("gold");
  expect(rankArtwork("league-of-legends", "Challenger")).toBe("challenger");
  expect(rankArtwork("league-of-legends", " emerald  iv ")).toBe("emerald");
  expect(rankArtwork("league-of-legends", "Gold V")).toBeUndefined();
  expect(rankArtwork("league-of-legends", "Gold Promo")).toBeUndefined();
  expect(rankArtwork("league-of-legends", "Unranked")).toBeUndefined();
});
