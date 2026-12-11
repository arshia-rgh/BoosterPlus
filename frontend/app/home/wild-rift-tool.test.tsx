import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { wildRiftRelease } from "../../tests/fixtures/wild-rift-catalog/release";
import { climbChoiceHandoff } from "../catalog/climb-choice";
import type { Game } from "../catalog/game-state";
import { stageFor } from "./stage";
import { heroClimbFor } from "./hero-climb";
import { toolViewFor } from "./tool-view";
import WildRiftTool, { Greyed } from "./tools/tool-wild-rift";

// Card #464: Wild Rift's thumb climb, against a fixture release.
const view = toolViewFor(wildRiftRelease);
const game = { slug: "wild-rift", name: "Wild Rift" } as Game;
const props = { game, stage: stageFor("wild-rift"), climb: null, view };
const options = wildRiftRelease.configuration.references.find(
  (reference) => reference.key === "ranks",
)?.options;
const key = (label: string) =>
  options?.find((option) => option.label === label)?.key;

function show(element: ReactNode) {
  const router = createMemoryRouter(
    [
      { path: "/", element },
      { path: "*", element: <p>Configurator</p> },
    ],
    { initialEntries: ["/"] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
const group = (name: string | RegExp) => screen.getByRole("group", { name });
// A pointer press: the only input that hands a finished Now over to Goal.
const press = (element: HTMLElement) => {
  fireEvent.pointerDown(element);
  fireEvent.click(element);
};

it("picks a tier, its division and marks for each end, and hands the climb to the configurator", () => {
  const router = show(<WildRiftTool {...props} />);
  const tiers = within(group("Tier")).getAllByRole("radio");
  expect(tiers).toHaveLength(10);
  // Before a tier, no placeholder rows; both ends read "—", never a rank.
  expect(screen.queryByRole("group", { name: "Division" })).toBeNull();
  expect(screen.queryByRole("group", { name: "Marks" })).toBeNull();
  expect(screen.getByRole("radio", { name: /^Now/ })).toHaveAccessibleName(
    "Now —",
  );
  expect(screen.getByRole("radio", { name: /^Goal/ })).toHaveAccessibleName(
    "Goal —",
  );

  fireEvent.click(within(group("Tier")).getByLabelText("Gold"));
  expect(within(group("Division")).getByLabelText("IV")).toBeChecked();
  const marks = group("Marks");
  expect(within(marks).getAllByRole("radio")).toHaveLength(5);
  press(within(marks).getByRole("radio", { name: "2 marks" }));
  // A finished Now hands over to Goal, and says so; Now keeps its recap.
  expect(screen.getByRole("radio", { name: /^Goal/ })).toBeChecked();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Editing your goal. Pick your goal rank.",
  );
  // Goal has no tier yet: its rows keep their height but say nothing.
  expect(document.querySelectorAll(".wr-group[data-pending]")).toHaveLength(2);
  // The pressed pip is gone with Now's row: focus moves to Goal's tier row,
  // on Now's tier (already in view), without choosing it.
  expect(document.activeElement).toBe(
    within(group("Tier")).getByLabelText("Gold"),
  );
  expect(screen.getByRole("radio", { name: /^Now/ })).toHaveAccessibleName(
    "Now Gold IV · 2 marks",
  );
  // Back on Now: only the pips up to the choice fill; "0" never does.
  fireEvent.click(screen.getByRole("radio", { name: /^Now/ }));
  expect(group("Marks").querySelectorAll("[data-on]")).toHaveLength(2);

  fireEvent.click(screen.getByRole("radio", { name: /^Goal/ }));
  expect(within(group("Tier")).getByLabelText("Gold")).not.toBeChecked();
  fireEvent.click(within(group("Tier")).getByLabelText("Platinum"));
  fireEvent.click(within(group("Division")).getByLabelText("II"));
  expect(screen.getByText("Platinum II")).toBeInTheDocument();
  // With a Goal tier chosen, a later hand-over focuses that tier.
  fireEvent.click(screen.getByRole("radio", { name: /^Now/ }));
  press(within(group("Marks")).getByRole("radio", { name: "3 marks" }));
  expect(document.activeElement).toBe(
    within(group("Tier")).getByLabelText("Platinum"),
  );

  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  expect(router.state.location.pathname).toBe(
    "/games/wild-rift/boosting/custom",
  );
  const state = router.state.location.state as {
    climbChoice: { answers: Record<string, string>; example: boolean };
  };
  expect(state.climbChoice).toEqual({
    service: "rank_boost",
    answers: {
      from_rank: key("Gold IV"),
      from_units: "3",
      to_rank: key("Platinum II"),
    },
    example: false,
  });
  // The configurator takes it as it is.
  const service = wildRiftRelease.configuration.services[0];
  if (!service) throw new Error("expected the fixture service");
  expect(
    climbChoiceHandoff({
      state,
      hasDraft: false,
      service,
      config: wildRiftRelease.configuration,
    })?.answers,
  ).toMatchObject(state.climbChoice.answers);
});

it("keeps an incomplete or falling climb on the hero and points to its reason", () => {
  const router = show(<WildRiftTool {...props} />);
  const build = screen.getByRole("link", { name: "Build this boost" });
  expect(build).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(build);
  expect(router.state.location.pathname).toBe("/");
  expect(document.activeElement).toHaveTextContent("Pick your current rank");
  expect(screen.getByRole("status")).not.toHaveAttribute("data-tone");

  fireEvent.click(within(group("Tier")).getByLabelText("Diamond"));
  fireEvent.click(screen.getByRole("radio", { name: /^Goal/ }));
  fireEvent.click(within(group("Tier")).getByLabelText("Gold"));
  expect(build).toHaveAccessibleDescription(
    "Your goal must be above Diamond IV",
  );
  // A problem, not a prompt: announced, full-contrast, and the goal marked.
  const line = screen.getByRole("status");
  expect(line).toHaveAttribute("data-tone", "problem");
  expect(line.querySelector("svg")).not.toBeNull();
  expect(document.querySelector(".wr")).toHaveAttribute("data-invalid");
  // Only the goal is marked: on Now the same pair marks nothing.
  fireEvent.click(screen.getByRole("radio", { name: /^Now/ }));
  expect(document.querySelector(".wr")).not.toHaveAttribute("data-invalid");
  expect(screen.getByRole("status")).toHaveAttribute("data-tone", "problem");
  fireEvent.click(screen.getByRole("radio", { name: /^Goal/ }));
  fireEvent.click(build);
  expect(router.state.location.pathname).toBe("/");
});

it("keeps the division and marks rows, as a dash, for a tier without them, so the column never jumps", () => {
  show(<WildRiftTool {...props} />);
  press(within(group("Tier")).getByLabelText("Grandmaster"));
  // No divisions and no marks: a finished Now, so Goal is next.
  expect(screen.getByRole("radio", { name: /^Goal/ })).toBeChecked();
  for (const row of [group("Division"), group("Marks")]) {
    expect(within(row).queryAllByRole("radio")).toHaveLength(0);
    expect(row).toHaveTextContent("—");
  }
});

it("reads the climb the loader sends while boosting is active", () => {
  const router = show(
    <WildRiftTool
      {...props}
      view={null}
      climb={heroClimbFor(wildRiftRelease) ?? null}
    />,
  );
  fireEvent.click(within(group("Tier")).getByLabelText("Iron"));
  fireEvent.click(screen.getByRole("radio", { name: /^Goal/ }));
  fireEvent.click(within(group("Tier")).getByLabelText("Bronze"));
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  expect(router.state.location.pathname).toBe(
    "/games/wild-rift/boosting/custom",
  );
});

it("links to the boosting page when no rank climb is published", () => {
  show(<WildRiftTool {...props} view={null} />);
  expect(
    screen.getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/wild-rift/boosting");
});

it("greys the column with the published tiers, nothing chosen and a disabled Build this boost", () => {
  show(
    <>
      <p id="state">Paused</p>
      <Greyed {...props} describedBy="state" primary={null} />
    </>,
  );
  const tool = screen.getByRole("group", { name: "Boosting for Wild Rift" });
  expect(tool).toBeDisabled();
  expect(tool).toHaveAccessibleDescription("Paused");
  expect(tool.querySelectorAll(".tool-greyed")).toHaveLength(1);
  const tiers = within(group("Tier")).getAllByRole("radio");
  expect(tiers.map((tier) => tier.closest("label")?.textContent)).toContain(
    "Grandmaster",
  );
  for (const radio of within(tool).getAllByRole("radio"))
    expect(radio).not.toBeChecked();
  expect(tool.querySelector("[data-on]")).toBeNull();
  expect(
    within(tool).getByRole("button", { name: "Build this boost" }),
  ).toBeDisabled();
});

it("greys a blank column as one dash, and leaves the actions to another open service", () => {
  show(
    <>
      <p id="state">Paused</p>
      <Greyed
        {...props}
        view={null}
        describedBy="state"
        primary={{ label: "Browse accounts", to: "/games/wild-rift/accounts" }}
      />
    </>,
  );
  // No published names: a read-only "—", not a radio.
  expect(within(group("Tier")).queryAllByRole("radio")).toHaveLength(0);
  expect(group("Tier")).toHaveTextContent("—");
  const tool = screen.getByRole("group", { name: "Boosting for Wild Rift" });
  expect(within(tool).queryByRole("button")).toBeNull();
  const link = screen.getByRole("link", { name: "Browse accounts" });
  expect(tool.contains(link)).toBe(false);
});

it("shows no division row before a tier is chosen, even when the top tier has divisions", () => {
  // Without Master and above, Diamond (four divisions) is the last tier.
  const capped = {
    ...wildRiftRelease,
    configuration: {
      ...wildRiftRelease.configuration,
      references: wildRiftRelease.configuration.references.map((reference) =>
        reference.key === "ranks"
          ? {
              ...reference,
              options: reference.options.filter((option) => option.units > 0),
            }
          : reference,
      ),
    },
  };
  show(<WildRiftTool {...props} view={toolViewFor(capped)} />);
  expect(within(group("Tier")).getAllByRole("radio")).toHaveLength(7);
  expect(screen.queryByRole("group", { name: "Division" })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: /^Goal/ }));
  expect(screen.queryByRole("group", { name: "Division" })).toBeNull();
});

it("stays on Now when a key, not a press, picks the marks or a final tier", () => {
  show(<WildRiftTool {...props} />);
  // Arrow keys check native radios; the change arrives without a press.
  const tiers = group("Tier");
  // A press first (Iron has divisions, so it only sets): a key must disarm it.
  press(within(tiers).getByLabelText("Iron"));
  fireEvent.keyDown(tiers, { key: "ArrowRight" });
  fireEvent.click(within(tiers).getByLabelText("Gold"));
  fireEvent.keyDown(group("Marks"), { key: "ArrowRight" });
  fireEvent.click(
    within(group("Marks")).getByRole("radio", { name: "3 marks" }),
  );
  expect(screen.getByRole("radio", { name: /^Now/ })).toBeChecked();
  expect(
    within(group("Marks")).getByRole("radio", { name: "3 marks" }),
  ).toBeChecked();
  fireEvent.keyDown(tiers, { key: "ArrowRight" });
  fireEvent.click(within(tiers).getByLabelText("Challenger"));
  expect(screen.getByRole("radio", { name: /^Now/ })).toBeChecked();
  expect(within(tiers).getByLabelText("Challenger")).toBeChecked();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Now pick your goal rank",
  );
});

// The motion spec on card #464: camera, tier preview, carry and marks.
function stage() {
  const animate = vi.fn();
  const cancel = vi.fn();
  Element.prototype.animate = animate;
  // A carry in flight, which the next carry lands first.
  Element.prototype.getAnimations = () => [{ cancel } as unknown as Animation];
  show(
    <div className="home-tool">
      <WildRiftTool {...props} />
      <div className="home-aperture" data-art data-testid="art" />
    </div>,
  );
  const climb = () =>
    screen.getByTestId("art").style.getPropertyValue("--wr-climb");
  return { animate, cancel, climb };
}

it("lifts the camera with the tier, previews a tier under a mouse, and carries a pressed tier", () => {
  const { animate, climb } = stage();
  expect(climb()).toBe("");
  press(within(group("Tier")).getByLabelText("Gold"));
  expect(climb()).toBe("0.333");
  // The pressed tier's emblem flies into Now's segment.
  expect(animate).toHaveBeenCalledTimes(1);
  // A mouse on Challenger previews its height; leaving the column returns.
  fireEvent.pointerOver(within(group("Tier")).getByLabelText("Challenger"));
  expect(climb()).toBe("1.000");
  fireEvent.pointerLeave(document.querySelector(".wr") as Element);
  expect(climb()).toBe("0.333");
  // A key-driven pick swaps the emblem in place, with no flight.
  fireEvent.keyDown(within(group("Tier")).getByLabelText("Gold"));
  fireEvent.click(within(group("Tier")).getByLabelText("Silver"));
  expect(climb()).toBe("0.222");
  expect(animate).toHaveBeenCalledTimes(1);
  // Newly earned marks fill in reading order; the empty ones wait at 0.
  fireEvent.click(
    within(group("Marks")).getByRole("radio", { name: "3 marks" }),
  );
  const pips = [...document.querySelectorAll<HTMLElement>(".wr-pip")];
  // Silver's pips are 0 to 3 marks.
  expect(pips.map((pip) => pip.style.getPropertyValue("--wr-n"))).toEqual([
    "0",
    "0",
    "1",
    "2",
  ]);
});

it.each([
  ["the account's Reduce motion", "playora.motion", "reduce"],
  ["a stored Animated scenes: Off", "playora.scenes", "off"],
])("keeps the camera and the emblems still under %s", (_, key, value) => {
  localStorage.setItem(key, value);
  try {
    const { animate, climb } = stage();
    press(within(group("Tier")).getByLabelText("Gold"));
    fireEvent.pointerOver(within(group("Tier")).getByLabelText("Challenger"));
    expect(climb()).toBe("");
    expect(animate).not.toHaveBeenCalled();
  } finally {
    localStorage.removeItem(key);
  }
});

it("lands a finishing tier's emblem in Now while the selection moves to Goal", () => {
  const { animate } = stage();
  press(within(group("Tier")).getByLabelText("Grandmaster"));
  expect(screen.getByRole("radio", { name: /^Goal/ })).toBeChecked();
  expect(animate).toHaveBeenCalledTimes(1);
  const [flown] = animate.mock.contexts as Element[];
  expect(flown?.closest(".wr-opt")).toContainElement(
    screen.getByRole("radio", { name: /^Now/ }),
  );
});

it("marks the column still for CSS motion under a stored Animated scenes: Off", () => {
  localStorage.setItem("playora.scenes", "off");
  try {
    stage();
    expect(document.querySelector(".wr")).toHaveAttribute("data-still");
  } finally {
    localStorage.removeItem("playora.scenes");
  }
});

it.each([".32s", "320ms"])(
  "carries over the value duration, whether the token reads %s",
  (token) => {
    const real = window.getComputedStyle.bind(window);
    const spy = vi
      .spyOn(window, "getComputedStyle")
      .mockImplementation((element) => {
        const style = real(element);
        style.getPropertyValue = (name) =>
          name === "--dur-value" ? token : "ease-out";
        return style;
      });
    try {
      const { animate, cancel } = stage();
      press(within(group("Tier")).getByLabelText("Gold"));
      press(within(group("Tier")).getByLabelText("Silver"));
      expect(animate).toHaveBeenCalledTimes(2);
      expect(animate.mock.calls[1]?.[1]).toMatchObject({ duration: 320 });
      // The second carry lands the first before measuring.
      expect(cancel).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  },
);
