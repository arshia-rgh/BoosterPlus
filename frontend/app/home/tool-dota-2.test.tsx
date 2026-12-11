import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import {
  medalConfiguration,
  medalNames,
  medalView,
} from "../../tests/fixtures/home-dota/medals";
import { climbChoiceHandoff } from "../catalog/climb-choice";
import type { Game } from "../catalog/game-state";
import { stageFor } from "./stage";
import type { ToolView } from "./tool-view";
import Dota2Tool, { Greyed } from "./tools/tool-dota-2";

// Card #461: Dota 2's medal board, against a fixture catalog.
const game = { slug: "dota-2", name: "Dota 2" } as unknown as Game;
const stage = stageFor("dota-2");

function show(view: ToolView | null) {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: (
          <Dota2Tool game={game} stage={stage} climb={null} view={view} />
        ),
      },
      { path: "*", element: <p>Configurator</p> },
    ],
    { initialEntries: ["/"] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const board = (name: string) => screen.getByRole("group", { name });
// Staff names in a translated line are bidi-isolated (U+2068 … U+2069).
const iso = (text: string) => `\u2068${text}\u2069`;

it("builds a medal climb by pointer and hands the medals, stars and position over", () => {
  const router = show(medalView());
  // The board: every published medal, one radio group, nothing chosen.
  const medals = within(board("Current rank")).getAllByRole("radio");
  expect(medals).toHaveLength(medalNames.length);
  expect(medals.every((medal) => !(medal as HTMLInputElement).checked)).toBe(
    true,
  );
  fireEvent.click(screen.getByRole("radio", { name: "Sentinel" }));
  // A medal with stars keeps Now open for them: its units, 1 to 5.
  expect(screen.getByRole("radio", { name: "Now" })).toBeChecked();
  // The line asks for those stars, not yet for a goal.
  expect(screen.getByText("Add your current stars")).toBeInTheDocument();
  const currentStars = board("Current stars (1–5)");
  expect(within(currentStars).getAllByRole("radio")).toHaveLength(5);
  fireEvent.click(within(currentStars).getByRole("radio", { name: "3" }));
  // The current stars finish Now: the switch moves to Goal and says so,
  // and focus moves to the goal's board.
  expect(screen.getByRole("radio", { name: "Goal" })).toBeChecked();
  expect(
    screen.getByText("Editing your goal. Pick your goal rank."),
  ).toBeInTheDocument();
  expect(board("Goal rank")).toContainElement(
    document.activeElement as HTMLElement,
  );
  // On Goal, a medal below Now is no target.
  expect(
    within(board("Goal rank")).getByRole("radio", { name: "Wanderer" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("radio", { name: "Paragon" }));
  const goalStars = board("Goal stars (1–5)");
  fireEvent.click(within(goalStars).getByRole("radio", { name: "2" }));
  fireEvent.click(screen.getByRole("radio", { name: "Support" }));
  fireEvent.change(screen.getByRole("combobox", { name: "Region" }), {
    target: { value: "eu" },
  });
  expect(
    screen.getByText(
      `From ${iso("Sentinel")}, 3 stars to ${iso("Paragon")}, 2 stars.`,
    ),
  ).toBeInTheDocument();
  const primary = screen.getByRole("link", { name: "Build this boost" });
  expect(primary).not.toHaveAttribute("aria-disabled");
  fireEvent.click(primary);
  expect(router.state.location.pathname).toBe("/games/dota-2/boosting/custom");
  const state = router.state.location.state as { climbChoice: unknown };
  expect(state.climbChoice).toEqual({
    service: "medal_boost",
    answers: {
      from_medal: "medal_2",
      from_stars: "3",
      to_medal: "medal_4",
      to_stars: "2",
      position: "support",
      region: "eu",
    },
    example: false,
  });
  // The configurator accepts every answer.
  const config = medalConfiguration();
  const service = config.services[0];
  if (!service) throw new Error("fixture needs a service");
  expect(
    climbChoiceHandoff({ state, hasDraft: false, service, config })?.answers,
  ).toEqual({
    from_medal: "medal_2",
    from_stars: "3",
    to_medal: "medal_4",
    to_stars: "2",
    position: "support",
    region: "eu",
  });
});

it("works by keyboard, and an unfinished climb sends focus to its message", () => {
  const router = show(medalView());
  // A browser moves an arrow key to the next radio and chooses it.
  const sentinel = screen.getByRole("radio", { name: "Sentinel" });
  fireEvent.keyDown(screen.getByRole("radio", { name: "Wanderer" }), {
    key: "ArrowRight",
  });
  fireEvent.click(sentinel);
  expect(sentinel).toBeChecked();
  // Browsing by arrow keys stays on Now.
  expect(screen.getByRole("radio", { name: "Now" })).toBeChecked();
  // Stars are required for Now; the primary stays focusable and says why.
  const primary = screen.getByRole("link", { name: "Build this boost" });
  expect(primary).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(primary);
  expect(router.state.location.pathname).toBe("/");
  expect(document.activeElement).toHaveTextContent("Add your current stars");
  // Arrow keys choose stars without leaving Now; Space on the chosen pip
  // finishes Now.
  const pips = board("Current stars (1–5)");
  const two = within(pips).getByRole("radio", { name: "2" });
  fireEvent.keyDown(within(pips).getByRole("radio", { name: "1" }), {
    key: "ArrowRight",
  });
  fireEvent.click(two);
  fireEvent.keyUp(two, { key: "ArrowRight" });
  expect(screen.getByRole("radio", { name: "Now" })).toBeChecked();
  fireEvent.keyDown(two, { key: " " });
  expect(screen.getByRole("radio", { name: "Goal" })).toBeChecked();
});

it("keeps an invalid goal, marks it and offers the one-press fix (R-042)", () => {
  const { container } = render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            path: "/",
            element: (
              <Dota2Tool
                game={game}
                stage={stage}
                climb={null}
                view={medalView()}
              />
            ),
          },
        ],
        { initialEntries: ["/"] },
      )}
    />,
  );
  fireEvent.click(screen.getByRole("radio", { name: "Sentinel" }));
  fireEvent.click(screen.getByRole("radio", { name: "1" }));
  fireEvent.click(screen.getByRole("radio", { name: "Vanguard" }));
  fireEvent.click(screen.getByRole("radio", { name: "Now" }));
  fireEvent.click(screen.getByRole("radio", { name: /^Champion/ }));
  expect(
    screen.getByText("Your goal must be above \u2068Champion\u2069"),
  ).toBeInTheDocument();
  expect(container.querySelector(".dota-tile[data-invalid]")).toHaveTextContent(
    "Vanguard",
  );
  // The invalid climb is never recapped.
  expect(screen.queryByText(/^From /)).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: `Set goal to ${iso("Exalted")}` }),
  );
  expect(container.querySelector(".dota-tile[data-goal]")).toHaveTextContent(
    "Exalted",
  );
  expect(container.querySelector("[data-invalid]")).toBeNull();
});

it("draws no pips for a medal without stars, and no Position without a role reference", () => {
  show(medalView(false));
  fireEvent.click(screen.getByRole("radio", { name: "Ascendant" }));
  expect(screen.queryByRole("group", { name: /stars/ })).toBeNull();
  // Nothing is above the top medal: focus leaves its now-disabled tile for
  // the message, never for the page.
  expect(screen.getByRole("radio", { name: "Goal" })).toBeChecked();
  expect(document.activeElement).toHaveClass("dota-recap");
  expect(screen.queryByRole("group", { name: "Position" })).toBeNull();
});

it("without a published medal progression, the primary is the boosting page", () => {
  show({ slug: "dota-2", services: [], config: { references: [] } });
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/dota-2/boosting");
});

function showGreyed(
  view: ToolView | null,
  primary: { label: string; to: string } | null = null,
) {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: (
          <>
            <p id="state">Paused.</p>
            <Greyed
              game={game}
              stage={stage}
              climb={null}
              view={view}
              describedBy="state"
              primary={primary}
            />
          </>
        ),
      },
    ],
    { initialEntries: ["/"] },
  );
  return render(<RouterProvider router={router} />);
}

it("greys the published board: the names, nothing chosen, nothing enabled", () => {
  const { container } = showGreyed(medalView(), {
    label: "Browse accounts",
    to: "/games/dota-2/accounts",
  });
  const fieldset = screen.getByRole("group", { name: "Boosting for Dota 2" });
  expect(fieldset).toBeDisabled();
  expect(fieldset).toHaveAttribute("aria-describedby", "state");
  for (const name of medalNames)
    expect(screen.getByRole("radio", { name })).not.toBeChecked();
  expect(
    within(fieldset)
      .getAllByRole("radio")
      .every((radio) => radio.matches(":disabled")),
  ).toBe(true);
  expect(screen.getByRole("radio", { name: "Support" })).toBeInTheDocument();
  expect(container.querySelector(".dota-pips")).toBeNull();
  expect(container.querySelectorAll("[data-greyed]")).toHaveLength(1);
  // The open service's live link, after the fieldset, in full colour; no
  // disabled primary beside it.
  const link = screen.getByRole("link", { name: "Browse accounts" });
  expect(fieldset.contains(link)).toBe(false);
  expect(link.closest("[data-greyed]")).toBeNull();
  expect(screen.queryByRole("button", { name: "Build this boost" })).toBeNull();
});

it("greys a frame of labels with '—' when nothing is published", () => {
  showGreyed(null);
  for (const label of ["Now", "Goal"])
    expect(screen.getByRole("radio", { name: label })).toBeDisabled();
  for (const label of ["Current rank", "Stars", "Position"])
    expect(
      within(screen.getByRole("group", { name: label })).getByRole("radio", {
        name: "—",
      }),
    ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Build this boost" }),
  ).toBeDisabled();
  expect(document.body.textContent).not.toMatch(/Wanderer|Ascendant/);
});

it("hands a climb within one medal over (R-043)", () => {
  const router = show(medalView());
  fireEvent.click(screen.getByRole("radio", { name: "Sentinel" }));
  fireEvent.click(screen.getByRole("radio", { name: "1" }));
  fireEvent.click(
    within(board("Goal rank")).getByRole("radio", { name: /^Sentinel/ }),
  );
  fireEvent.click(
    within(board("Goal stars (1–5)")).getByRole("radio", { name: "4" }),
  );
  expect(
    screen.getByText(
      `From ${iso("Sentinel")}, 1 star to ${iso("Sentinel")}, 4 stars.`,
    ),
  ).toBeInTheDocument();
  // One medal for both ends: its label names the side being edited.
  const mark = () =>
    document.querySelector("[data-now][data-goal] .dota-tile-mark");
  expect(mark()).toHaveTextContent("Goal");
  fireEvent.click(screen.getByRole("radio", { name: "Now" }));
  expect(mark()).toHaveTextContent("Now");
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  const state: unknown = router.state.location.state;
  const config = medalConfiguration();
  const service = config.services[0];
  if (!service) throw new Error("fixture needs a service");
  expect(
    climbChoiceHandoff({ state, hasDraft: false, service, config })?.answers,
  ).toMatchObject({
    from_medal: "medal_2",
    to_medal: "medal_2",
    to_stars: "4",
  });
});

it("leads to the medal service's own configurator when the game has several", () => {
  const view = medalView();
  const [service] = view.services;
  if (!service) throw new Error("fixture needs a service");
  show({ ...view, services: [service, { ...service, key: "other" }] });
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/dota-2/boosting/medal_boost");
});

it("keeps the boosting link when the goal medal is not on the board", () => {
  const view = medalView();
  const [service] = view.services;
  if (!service) throw new Error("fixture needs a service");
  show({
    ...view,
    services: [
      {
        ...service,
        fields: service.fields.filter((field) => field.key !== "to_medal"),
      },
    ],
  });
  expect(screen.queryByRole("group", { name: "Current rank" })).toBeNull();
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/dota-2/boosting");
});

it("keeps Now's own medal off Goal once no star above Now's is left, and waits for goal stars on it", () => {
  const { container } = render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            path: "/",
            element: (
              <Dota2Tool
                game={game}
                stage={stage}
                climb={null}
                view={medalView()}
              />
            ),
          },
        ],
        { initialEntries: ["/"] },
      )}
    />,
  );
  fireEvent.click(screen.getByRole("radio", { name: "Sentinel" }));
  fireEvent.click(screen.getByRole("radio", { name: "1" }));
  // Sentinel 1★: Sentinel itself is still a goal, judged once its stars are in.
  fireEvent.click(
    within(board("Goal rank")).getByRole("radio", { name: /^Sentinel/ }),
  );
  expect(screen.getByText("Add your goal stars")).toBeInTheDocument();
  // Its goal stars start above Now's 1.
  const goalPips = board("Goal stars (1–5)");
  expect(within(goalPips).getByRole("radio", { name: "1" })).toBeDisabled();
  expect(within(goalPips).getByRole("radio", { name: "2" })).toBeEnabled();
  expect(container.querySelector("[data-invalid]")).toBeNull();
  expect(screen.queryByRole("button", { name: /^Set goal to/ })).toBeNull();
  // Back on Now, the unfinished goal still waits rather than erring.
  fireEvent.click(screen.getByRole("radio", { name: "Now" }));
  expect(screen.getByText("Add your goal stars")).toBeInTheDocument();
  // Sentinel 5★: nothing above Now on its own medal.
  fireEvent.click(screen.getByRole("radio", { name: "5" }));
  expect(
    within(board("Goal rank")).getByRole("radio", { name: /^Sentinel/ }),
  ).toBeDisabled();
  // No goal star is left, so the kept goal is judged, with its fix.
  expect(screen.queryByText("Add your goal stars")).toBeNull();
  expect(
    screen.getByRole("button", { name: `Set goal to ${iso("Vanguard")}` }),
  ).toBeInTheDocument();
});

it("hands over a climb within one medal whose current stars are optional", () => {
  const config = medalConfiguration();
  const [base] = config.services;
  if (!base) throw new Error("fixture needs a service");
  const service = {
    ...base,
    fields: base.fields.map((field) =>
      field.key === "from_stars" ? { ...field, required: false } : field,
    ),
  };
  const handed = climbChoiceHandoff({
    state: {
      climbChoice: {
        service: service.key,
        answers: { from_medal: "medal_2", to_medal: "medal_2", to_stars: "4" },
        example: false,
      },
    },
    hasDraft: false,
    service,
    config: { ...config, services: [service] },
  });
  expect(handed?.answers).toMatchObject({ to_stars: "4" });
  // The notice names only the stars the visitor chose.
  const notice = JSON.stringify(handed?.notice);
  expect(notice).toContain("Sentinel ★4");
  expect(notice).not.toContain("★1");
});

it("never fills a 0 pip: a range from 0 marks 'none' apart from one star", () => {
  const view = medalView();
  show({
    ...view,
    config: {
      references: view.config.references.map((reference) =>
        reference.key === "medals"
          ? {
              ...reference,
              options: reference.options.map((option) => ({
                ...option,
                unit_start: undefined,
              })),
            }
          : reference,
      ),
    },
  });
  fireEvent.click(screen.getByRole("radio", { name: "Sentinel" }));
  const pips = board("Current stars (0–5)");
  expect(within(pips).getAllByRole("radio")).toHaveLength(6);
  fireEvent.keyDown(within(pips).getByRole("radio", { name: "1" }), {
    key: "ArrowLeft",
  });
  fireEvent.click(within(pips).getByRole("radio", { name: "0" }));
  expect(document.querySelector(".dota-pip[data-filled]")).toBeNull();
  expect(
    document.querySelector(".dota-pip[data-none][data-chosen]"),
  ).not.toBeNull();
});

it("draws and hands over a conditional field only while its condition holds", () => {
  const view = medalView(false);
  const [service] = view.services;
  if (!service) throw new Error("fixture needs a service");
  const region = service.fields.find((field) => field.key === "region");
  if (!region) throw new Error("fixture needs a region");
  const server = {
    ...region,
    key: "server",
    label: "Server",
    options: [{ key: "s1", label: "Server one", units: 0 }],
    visible_when: { op: "eq", field: "region", values: ["sea"], children: [] },
  };
  const router = show({
    ...view,
    services: [{ ...service, fields: [...service.fields, server] }],
  });
  expect(screen.queryByRole("combobox", { name: "Server" })).toBeNull();
  const regionBox = screen.getByRole("combobox", { name: "Region" });
  fireEvent.change(regionBox, { target: { value: "sea" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Server" }), {
    target: { value: "s1" },
  });
  fireEvent.change(regionBox, { target: { value: "eu" } });
  expect(screen.queryByRole("combobox", { name: "Server" })).toBeNull();
  // A climb to hand over: Ascendant has no stars, so pick below it.
  fireEvent.click(screen.getByRole("radio", { name: "Sentinel" }));
  fireEvent.click(screen.getByRole("radio", { name: "1" }));
  fireEvent.click(screen.getByRole("radio", { name: "Vanguard" }));
  fireEvent.click(screen.getByRole("radio", { name: "2" }));
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  const state = router.state.location.state as {
    climbChoice: { answers: Record<string, unknown> };
  };
  expect(state.climbChoice.answers).toMatchObject({ region: "eu" });
  expect(state.climbChoice.answers).not.toHaveProperty("server");
});

it("keeps Now's own medal off Goal when the service asks no goal stars", () => {
  const view = medalView();
  const [service] = view.services;
  if (!service) throw new Error("fixture needs a service");
  show({
    ...view,
    services: [
      {
        ...service,
        fields: service.fields.filter((field) => field.key !== "to_stars"),
        rules: service.rules.map((rule) => ({ ...rule, to_units: "" })),
      },
    ],
  });
  fireEvent.click(screen.getByRole("radio", { name: "Sentinel" }));
  fireEvent.click(screen.getByRole("radio", { name: "1" }));
  expect(
    within(board("Goal rank")).getByRole("radio", { name: /^Sentinel/ }),
  ).toBeDisabled();
});

it("keeps the boosting link when the medal list is empty", () => {
  const view = medalView();
  show({
    ...view,
    config: {
      ...view.config,
      references: view.config.references.map((reference) =>
        reference.key === "medals" ? { ...reference, options: [] } : reference,
      ),
    },
  });
  expect(screen.queryByRole("group", { name: "Current rank" })).toBeNull();
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/dota-2/boosting");
});

it("uses the configurator's own number field, not hundreds of pips, for a wide star range", () => {
  const view = medalView();
  const [service] = view.services;
  if (!service) throw new Error("fixture needs a service");
  const router = show({
    ...view,
    services: [
      {
        ...service,
        fields: service.fields.map((field) =>
          field.key.endsWith("_stars")
            ? { ...field, min: "2000", max: "2999" }
            : field,
        ),
      },
    ],
    config: {
      references: view.config.references.map((reference) =>
        reference.key === "medals"
          ? {
              ...reference,
              options: reference.options.map((option) =>
                option.units > 0
                  ? { ...option, units: 1000, unit_start: 2000 }
                  : option,
              ),
            }
          : reference,
      ),
    },
  });
  fireEvent.click(screen.getByRole("radio", { name: "Sentinel" }));
  expect(document.querySelector(".dota-pips-row")).toBeNull();
  const field = screen.getByRole("spinbutton", { name: "Current stars" });
  // Typing keeps every digit and stays on Now.
  for (const typed of ["2", "20", "200", "2005"]) {
    fireEvent.change(field, { target: { value: typed } });
    expect(field).toHaveValue(typed);
  }
  expect(screen.getByRole("radio", { name: "Now" })).toBeChecked();
  fireEvent.click(screen.getByRole("radio", { name: "Goal" }));
  fireEvent.click(
    within(board("Goal rank")).getByRole("radio", { name: /^Vanguard/ }),
  );
  fireEvent.change(screen.getByRole("spinbutton", { name: "Goal stars" }), {
    target: { value: "2500" },
  });
  const build = screen.getByRole("link", { name: "Build this boost" });
  expect(build).not.toHaveAttribute("aria-disabled");
  // A count outside the medal's range is not its stars: it holds the
  // primary and asks for the stars, rather than losing the hand-off.
  const goalField = screen.getByRole("spinbutton", { name: "Goal stars" });
  fireEvent.change(goalField, { target: { value: "5000" } });
  expect(build).toHaveAttribute("aria-disabled", "true");
  // The line says why: the medal's range.
  expect(
    document.getElementById(build.getAttribute("aria-describedby") ?? ""),
  ).toHaveTextContent("Goal stars (2,000–2,999)");
  fireEvent.change(goalField, { target: { value: "2500" } });
  fireEvent.click(build);
  const state = router.state.location.state as {
    climbChoice: { answers: Record<string, unknown> };
  };
  expect(state.climbChoice.answers).toMatchObject({
    from_stars: "2005",
    to_stars: "2500",
  });
});

it("fades pips only for a new choice there, not after a wide medal's count field", () => {
  const view = medalView();
  const { animate, restore } = stubFade();
  try {
    show({
      ...view,
      config: {
        references: view.config.references.map((reference) =>
          reference.key === "medals"
            ? {
                ...reference,
                options: reference.options.map((option) =>
                  option.label === "Sentinel"
                    ? { ...option, units: 1000, unit_start: 2000 }
                    : option,
                ),
              }
            : reference,
        ),
      },
    });
    fireEvent.click(screen.getByRole("radio", { name: "Goal" }));
    fireEvent.click(
      within(board("Goal rank")).getByRole("radio", { name: /^Champion/ }),
    );
    // A new medal there: its pips fade in once.
    expect(animate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("radio", { name: "Now" }));
    fireEvent.click(
      within(board("Current rank")).getByRole("radio", { name: /^Sentinel/ }),
    );
    expect(document.querySelector(".dota-pips-row")).toBeNull();
    animate.mockClear();
    // Back on Goal nothing new was chosen there: no fade.
    fireEvent.click(screen.getByRole("radio", { name: "Goal" }));
    expect(document.querySelector(".dota-pips-row")).not.toBeNull();
    expect(animate).not.toHaveBeenCalled();
  } finally {
    restore();
  }
});

// jsdom has no Web Animations and no tokens: stand both in for a fade test.
function stubFade() {
  const animate = vi.fn();
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    writable: true,
    value: animate,
  });
  const real = window.getComputedStyle.bind(window);
  const styles = vi
    .spyOn(window, "getComputedStyle")
    .mockImplementation((element, pseudo) => {
      const style = real(element, pseudo);
      const value = style.getPropertyValue.bind(style);
      style.getPropertyValue = (name: string) =>
        name === "--dur-value" ? "320ms" : value(name);
      return style;
    });
  return {
    animate,
    restore: () => {
      styles.mockRestore();
      Reflect.deleteProperty(HTMLElement.prototype, "animate");
    },
  };
}

it("does not fade Now's pips again when the one-press fix sets the goal", () => {
  const { animate, restore } = stubFade();
  try {
    show(medalView());
    fireEvent.click(screen.getByRole("radio", { name: "Sentinel" }));
    fireEvent.click(screen.getByRole("radio", { name: "1" }));
    fireEvent.click(screen.getByRole("radio", { name: "Vanguard" }));
    fireEvent.click(screen.getByRole("radio", { name: "Now" }));
    fireEvent.click(screen.getByRole("radio", { name: /^Champion/ }));
    expect(document.querySelector(".dota-pips-row")).not.toBeNull();
    animate.mockClear();
    fireEvent.click(
      screen.getByRole("button", { name: `Set goal to ${iso("Exalted")}` }),
    );
    // Still on Now, whose medal did not change: no fade.
    expect(screen.getByRole("radio", { name: "Now" })).toBeChecked();
    expect(animate).not.toHaveBeenCalled();
  } finally {
    restore();
  }
});
