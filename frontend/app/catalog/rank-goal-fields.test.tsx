import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useState } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import {
  configurationSchema,
  optionsFor,
  type Answers,
  type Field,
} from "./model";
import RankGoalFields, {
  climbIssues,
  climbSummaryValues,
  climbWords,
  climbsBelow,
  rankArtwork,
  rankFamilyGroups,
  RankStage,
  rankSprite,
  rankUnitsMessage,
  stageDistance,
} from "./rank-goal-fields";
import DynamicForm, { Input } from "./dynamic-form";
import { rankUnitsField } from "./rank-units";
const config = configurationSchema.parse(prepared.configuration);
function fixtureService() {
  const result = config.services[0];
  if (!result) throw new Error("Missing rank service fixture");
  return result;
}
const service = fixtureService();
const fields = service.fields.filter((field) =>
  ["from_rank", "from_units", "to_rank", "to_units"].includes(field.key),
);
const rankField = fields.find((field) => field.key === "from_rank");
if (!rankField) throw new Error("Missing rank field");
const options = optionsFor(rankField, config);
/** The catalog key of a rank label ("Epic V" → "option_15"). */
const key = (label: string) => {
  const found = options.find((option) => option.label === label);
  if (!found) throw new Error(`No rank ${label}`);
  return found.key;
};
const initialValues: Answers = {
  from_rank: key("Epic V"),
  from_units: "3",
  to_rank: key("Mythical Honor"),
  to_units: "25",
};
function Fixture({
  slug = "mobile-legends",
  shown = fields,
  enhanced = true,
  initial = initialValues,
  readOnly = false,
}: {
  slug?: string;
  shown?: Field[];
  enhanced?: boolean;
  initial?: Answers;
  readOnly?: boolean;
}) {
  const [values, setValues] = useState<Answers>(initial);
  const patch = (changes: Record<string, Answers[string] | undefined>) => {
    setValues((old) => {
      const next = { ...old };
      for (const [name, value] of Object.entries(changes))
        if (value === undefined) Reflect.deleteProperty(next, name);
        else Reflect.set(next, name, value);
      return next;
    });
  };
  return (
    <>
      <RankGoalFields
        fields={shown}
        service={service}
        config={config}
        values={values}
        slug={slug}
        enhanced={enhanced}
        change={readOnly ? undefined : patch}
        renderField={(field, presentation) => (
          <Input
            key={field.key}
            presentation={presentation}
            field={rankUnitsField(service, config, field, values)}
            config={config}
            value={values[field.key]}
            change={(value) => {
              patch({ [field.key]: value });
            }}
            required={field.required}
            error={undefined}
          />
        )}
      />
      <div data-testid="answers">{JSON.stringify(values)}</div>
    </>
  );
}
function answers(): Answers {
  return JSON.parse(
    screen.getByTestId("answers").textContent || "{}",
  ) as Answers;
}
const track = () => screen.getByRole("listbox");
const stop = (name: string) => within(track()).getByRole("option", { name });
const mode = (name: "Now" | "Goal") => screen.getByRole("radio", { name });
const message = () =>
  document.querySelector(".rank-ladder-message") as HTMLElement;

describe("Rank Ladder (BT-03)", () => {
  it("draws the configurator's tiles: tier tints, Now / Goal tags, a hint and no phone rows (§6.11)", () => {
    const { container } = render(<Fixture />);
    const ladder = container.querySelector(".rank-ladder");
    expect(ladder).toHaveAttribute("data-layout", "tiles");
    // Ten families in six tint steps, lowest first.
    expect(
      within(track())
        .getAllByRole("option")
        .map((option) => option.getAttribute("data-tier")),
    ).toEqual(["1", "1", "2", "2", "3", "4", "4", "5", "5", "6"]);
    expect(stop("Epic").querySelector(".rank-ladder-tag")).toHaveTextContent(
      "Now",
    );
    expect(
      stop("Mythical Honor").querySelector(".rank-ladder-tag"),
    ).toHaveTextContent("Goal");
    expect(container.querySelectorAll(".rank-ladder-tag")).toHaveLength(2);
    // Owner decision (§15.17 #9): the tile may print "Grand-master", as the
    // canvas does, while the tile's accessible name stays the plain word.
    expect(
      stop("Grandmaster").querySelector(".rank-ladder-name"),
    ).toHaveTextContent("Grand\u00admaster");
    expect(
      stop("Grandmaster").querySelector(".rank-ladder-name"),
    ).toHaveAttribute("lang", "en");
    // The tiles serve phones too: no From / To rows or rank sheet.
    expect(container.querySelector(".rank-ladder-phone")).toBeNull();
    expect(screen.getByText("Tap your current rank.")).toBeInTheDocument();
    fireEvent.click(mode("Goal"));
    expect(
      screen.getByText("Tap the rank you want to reach."),
    ).toBeInTheDocument();
    // At or below Now is not a goal.
    expect(stop("Master")).toHaveAttribute("aria-disabled", "true");
  });
  it("is one ladder of ten rank families with a Now / Goal switch", () => {
    const { container } = render(<Fixture />);
    expect(within(track()).getAllByRole("option")).toHaveLength(10);
    expect(
      within(track())
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(expect.arrayContaining(["Warrior", "Mythical Immortal"]));
    // R-041: no card grids, no canvas, no painted stage.
    expect(
      container.querySelector(".rank-card, canvas, .rank-stage"),
    ).toBeNull();
    expect(screen.getByRole("group", { name: "Editing" })).toBeInTheDocument();
    expect(mode("Now")).toBeChecked();
    expect(track()).toHaveAccessibleName("Current rank");
    // Both ends as text (R-049).
    const climb = screen.getByRole("list", { name: "Your climb" });
    expect(
      within(climb).getByText("Current: Epic V, 3 stars"),
    ).toBeInTheDocument();
    expect(
      within(climb).getByText("Goal: Mythical Honor, 25 stars"),
    ).toBeInTheDocument();
    expect(container.querySelector(".rank-ladder")).toHaveAttribute(
      "data-ladder-state",
      "valid",
    );
  });
  it("sets the current rank, then switches to the goal and says so", () => {
    render(<Fixture initial={{}} />);
    expect(message()).toHaveTextContent("Pick your current rank");
    fireEvent.click(stop("Legend"));
    // A new family starts at its lowest division: the catalog key, not a label.
    expect(answers().from_rank).toBe(key("Legend V"));
    expect(mode("Goal")).toBeChecked();
    expect(track()).toHaveAccessibleName("Goal rank");
    expect(
      document.querySelector('.rank-ladder [aria-live="polite"]'),
    ).toHaveTextContent("Editing your goal. Pick your goal rank.");
    // Current stars start empty (PR-3); the goal gets a visible 0.
    expect(answers().from_units).toBeUndefined();
    fireEvent.click(stop("Mythic"));
    expect(answers().to_rank).toBe(key("Mythic"));
    expect(answers().to_units).toBe("0");
    expect(message()).toHaveTextContent("Add your current stars");
  });
  it("dims stops below the current rank while editing the goal, with no repeated text (R-043, R-053)", () => {
    const { container } = render(<Fixture />);
    fireEvent.click(mode("Goal"));
    for (const name of ["Warrior", "Elite", "Master", "Grandmaster"])
      expect(stop(name)).toHaveAttribute("aria-disabled", "true");
    expect(stop("Legend")).not.toHaveAttribute("aria-disabled");
    expect(container.textContent).not.toMatch(/above your current one/);
    fireEvent.click(stop("Master"));
    expect(answers().to_rank).toBe(key("Mythical Honor"));
  });
  it("never sets the goal to the current rank from its own stop (R-052)", () => {
    render(<Fixture />);
    fireEvent.click(mode("Goal"));
    fireEvent.click(stop("Epic"));
    // The current family's stop gives the next division, never Epic V again.
    expect(answers().to_rank).toBe(key("Epic IV"));
  });
  it("keeps an invalid goal, marks it and offers a one-press fix (R-042)", () => {
    const { container } = render(
      <Fixture
        initial={{
          from_rank: key("Mythical Glory"),
          from_units: "60",
          to_rank: key("Mythic"),
          to_units: "10",
        }}
      />,
    );
    const ladder = container.querySelector(".rank-ladder");
    expect(ladder).toHaveAttribute("data-ladder-state", "invalid");
    expect(ladder).toHaveAttribute("data-fill", "none");
    expect(answers().to_rank).toBe(key("Mythic"));
    expect(container.querySelector(".rank-ladder-invalid")).not.toBeNull();
    expect(
      container.querySelector(".rank-ladder-emblem[data-invalid]"),
    ).not.toBeNull();
    expect(message()).toHaveTextContent(
      "Your goal must be above \u2068Mythical Glory\u2069",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Set goal to Mythical Immortal" }),
    );
    expect(answers().to_rank).toBe(key("Mythical Immortal"));
    // The old goal stars no longer fit: the new goal starts at its range.
    expect(answers().to_units).toBe("100");
    expect(ladder).toHaveAttribute("data-ladder-state", "valid");
    expect(document.activeElement).toBe(message());
  });
  it("fills a handed-off climb whose current stars are still empty (PR-3)", () => {
    const { container } = render(
      <Fixture
        initial={{
          from_rank: key("Epic V"),
          to_rank: key("Legend V"),
          to_units: "0",
        }}
      />,
    );
    const ladder = container.querySelector(".rank-ladder");
    expect(ladder).toHaveAttribute("data-ladder-state", "incomplete");
    expect(ladder).not.toHaveAttribute("data-fill", "none");
    expect(message()).toHaveTextContent("Add your current stars");
  });
  it("names an equal goal once (R-043)", () => {
    render(
      <Fixture
        initial={{
          from_rank: key("Epic V"),
          to_rank: key("Epic V"),
          to_units: "0",
        }}
      />,
    );
    expect(message()).toHaveTextContent(
      "Your goal must be above \u2068Epic V\u2069",
    );
    expect(screen.getAllByText(/must be above/)).toHaveLength(1);
  });
  it("draws a same-family climb as one emblem with division ticks (PR-2, D14)", () => {
    const { container } = render(
      <Fixture
        initial={{
          from_rank: key("Epic V"),
          from_units: "0",
          to_rank: key("Epic I"),
          to_units: "3",
        }}
      />,
    );
    const both = container.querySelector('.rank-ladder-stop[data-end="both"]');
    expect(
      container.querySelectorAll(".rank-ladder-stop[data-end]"),
    ).toHaveLength(1);
    expect(both?.querySelectorAll(".rank-goal-emblem")).toHaveLength(1);
    expect(both?.querySelectorAll(".rank-ladder-ticks i")).toHaveLength(5);
    expect(
      both?.querySelectorAll(".rank-ladder-ticks i[data-on]"),
    ).toHaveLength(5);
    // Ticks are not controls.
    expect(
      both?.querySelector(
        ".rank-ladder-ticks button, .rank-ladder-ticks input",
      ),
    ).toBeNull();
    // Tiles (canvas Configurator): the one tile is tagged with both ends;
    // the divisions and stars are in the list below and the steppers.
    expect(both?.querySelector(".rank-ladder-tag")).toHaveTextContent(
      "Now → Goal",
    );
    const climb = screen.getByRole("list", { name: "Your climb" });
    expect(
      within(climb).getByText("Current: Epic V, 0 stars"),
    ).toBeInTheDocument();
    expect(
      within(climb).getByText("Goal: Epic I, 3 stars"),
    ).toBeInTheDocument();
  });
  it("draws a stars-only climb as a small proportional bar (D15)", () => {
    const { container } = render(
      <Fixture
        initial={{
          from_rank: key("Mythic"),
          from_units: "10",
          to_rank: key("Mythic"),
          to_units: "22",
        }}
      />,
    );
    expect(container.querySelector(".rank-ladder-bar")).not.toBeNull();
    expect(container.querySelector(".rank-ladder-ticks")).toBeNull();
    expect(
      (
        container.querySelector(".rank-ladder-bar") as HTMLElement
      ).style.getPropertyValue("--ladder-bar"),
    ).toBe(String(12 / 24));
  });
  it("moves with the arrow keys and selects with Enter or Space (R-051)", () => {
    render(<Fixture initial={{}} />);
    const first = stop("Warrior");
    expect(first).toHaveAttribute("tabindex", "0");
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(document.activeElement).toBe(stop("Elite"));
    fireEvent.keyDown(stop("Elite"), { key: "End" });
    expect(document.activeElement).toBe(stop("Mythical Immortal"));
    fireEvent.keyDown(stop("Mythical Immortal"), { key: "Home" });
    fireEvent.keyDown(stop("Warrior"), { key: " " });
    expect(answers().from_rank).toBe(key("Warrior III"));
    fireEvent.keyDown(stop("Warrior"), { key: "ArrowRight" });
    fireEvent.keyDown(stop("Elite"), { key: "Enter" });
    expect(answers().to_rank).toBe(key("Elite III"));
    // Every stop has its own name (R-054).
    const names = within(track())
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(new Set(names).size).toBe(10);
  });
  it("names each side's division and stars uniquely, with the range in the label (R-054, R-055)", () => {
    render(<Fixture />);
    const current = screen.getByRole("group", { name: "Current rank" });
    const goal = screen.getByRole("group", { name: "Goal rank" });
    expect(within(current).getByText("Current division")).toBeInTheDocument();
    expect(
      within(current).getByRole("spinbutton", {
        name: /Current stars \(0–5\)/,
      }),
    ).toHaveValue("3");
    expect(
      within(goal).getByRole("spinbutton", { name: /Goal stars \(25–49\)/ }),
    ).toHaveValue("25");
    fireEvent.click(
      within(current).getByRole("button", { name: "Raise current division" }),
    );
    expect(answers().from_rank).toBe(key("Epic IV"));
    // The stars still fit Epic IV, so they stay.
    expect(answers().from_units).toBe("3");
    const lower = within(current).getByRole("button", {
      name: "Lower current division",
    });
    fireEvent.click(lower);
    expect(answers().from_rank).toBe(key("Epic V"));
    // aria-disabled at the end of the range, so the button keeps focus.
    expect(lower).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(lower);
    expect(answers().from_rank).toBe(key("Epic V"));
  });
  it("empties current stars that no longer fit a new current rank (PR-3)", () => {
    render(<Fixture initial={{ ...initialValues, from_units: "5" }} />);
    fireEvent.click(stop("Warrior"));
    expect(answers().from_rank).toBe(key("Warrior III"));
    expect(answers().from_units).toBeUndefined();
  });
  it("keeps the emblem art on each stop and a readable stop when it fails", () => {
    render(<Fixture />);
    const epic = stop("Epic");
    const image = epic.querySelector("img");
    expect(image).toHaveAttribute("src", rankSprite);
    expect(image).toHaveAttribute("data-rank", "epic");
    expect(image).not.toHaveAttribute("style");
    if (!image) throw new Error("Missing emblem");
    fireEvent.error(image);
    expect(epic.querySelector("img")).toBeNull();
    expect(epic).toHaveTextContent("Epic");
  });
  it("does not apply MLBB images to a different game", () => {
    const { container } = render(<Fixture slug="other-game" />);
    expect(container.querySelector("img")).toBeNull();
    expect(within(track()).getAllByRole("option")).toHaveLength(10);
  });
  it("renders a read-only ladder with no controls", () => {
    const { container } = render(<Fixture readOnly />);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(container.querySelector('[role="option"], [tabindex]')).toBeNull();
    expect(screen.getByRole("group", { name: "Climb" })).toBeInTheDocument();
  });
  it("preserves partially visible groups without resurrecting hidden fields", () => {
    render(
      <Fixture shown={fields.filter((field) => field.key !== "to_rank")} />,
    );
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
    expect(screen.getByLabelText(/Target stars/)).toHaveValue("25");
  });
  it("leaves fixed package and later-stage fields in the ordinary layout", () => {
    render(<Fixture enhanced={false} />);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(2);
  });
  it("does not map unknown or inherited object keys to an emblem", () => {
    for (const label of [
      "Unreviewed rank",
      "constructor",
      "Epic Dragon",
      "Mythic V",
    ])
      expect(rankArtwork("mobile-legends", label)).toBeUndefined();
  });
  it("warms the sheet even when the form has no selected rank", () => {
    render(<Fixture initial={{}} />);
    const preload = document.querySelector('link[rel="preload"][as="image"]');
    expect(preload).toHaveAttribute("type", "image/avif");
    expect(preload).toHaveAttribute(
      "imagesrcset",
      "/artwork/mlbb-ranks/ranks-128-v2.avif 1x, /artwork/mlbb-ranks/ranks-256-v2.avif 2x",
    );
  });
  it("serves asset 1: the 128 px sheet at 1× and the 256 px sheet from 1.5×, AVIF first", () => {
    render(<Fixture />);
    const image = stop("Epic").querySelector("img");
    expect(image).toHaveAttribute("src", rankSprite);
    expect(image).toHaveAttribute("width", "1280");
    expect(image).toHaveAttribute("height", "128");
    expect(image?.getAttribute("srcset")).toBe(
      "/artwork/mlbb-ranks/ranks-128-v2.webp 1x, /artwork/mlbb-ranks/ranks-256-v2.webp 2x",
    );
    expect(
      image?.parentElement?.querySelector('source[type="image/avif"]'),
    ).toHaveAttribute(
      "srcset",
      "/artwork/mlbb-ranks/ranks-128-v2.avif 1x, /artwork/mlbb-ranks/ranks-256-v2.avif 2x",
    );
    // Each sheet is ten square cells in one row, within its size target.
    for (const [size, limit] of [
      [128, 60_000],
      [256, 140_000],
    ] as const) {
      // The paths come solely from the two sheet sizes listed above.
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      const webp = readFileSync(
        `public/artwork/mlbb-ranks/ranks-${String(size)}-v2.webp`,
      );
      expect(webp.subarray(0, 4).toString()).toBe("RIFF");
      expect(webp.subarray(8, 12).toString()).toBe("WEBP");
      expect(webp.length).toBeLessThan(limit);
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      const avif = readFileSync(
        `public/artwork/mlbb-ranks/ranks-${String(size)}-v2.avif`,
      );
      expect(avif.subarray(4, 12).toString()).toBe("ftypavif");
      expect(avif.length).toBeLessThan(limit);
    }
  });
  it("keeps the earlier sheet and the original rank artwork on disk", () => {
    const sprite = readFileSync("public/artwork/mlbb-ranks/ranks-176-v1.webp");
    expect(sprite.subarray(0, 4).toString()).toBe("RIFF");
    expect(sprite.subarray(8, 12).toString()).toBe("WEBP");
    let total = 0;
    for (const [label, family] of [
      ["Warrior III", "warrior"],
      ["Elite I", "elite"],
      ["Master IV", "master"],
      ["Grandmaster V", "grandmaster"],
      ["Epic V", "epic"],
      ["Legend I", "legend"],
      ["Mythic", "mythic"],
      ["Mythical Honor", "honor"],
      ["Mythical Glory", "glory"],
      ["Mythical Immortal", "immortal"],
    ]) {
      if (!label || !family) throw new Error("Missing rank fixture");
      expect(rankArtwork("mobile-legends", label)).toBe(family);
      // The path comes solely from the explicit test rank-family list above.
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      const file = readFileSync(
        resolve("public/artwork/mlbb-ranks", `${family}.png`),
      );
      expect(file.subarray(1, 4).toString()).toBe("PNG");
      expect(file.readUInt32BE(16)).toBeLessThanOrEqual(400);
      expect(file.readUInt32BE(20)).toBeLessThanOrEqual(400);
      expect(file.length).toBeLessThan(250_000);
      total += file.length;
    }
    expect(total).toBeLessThan(2_000_000);
  });
});

describe("Goal step checks (R-042, R-044, PR-3)", () => {
  it("names what stops the step, in order, by catalog key", () => {
    expect(climbIssues(service, config, {})).toEqual([
      { path: "from_rank", message: "Choose your current rank" },
    ]);
    expect(climbIssues(service, config, { from_rank: key("Epic V") })).toEqual([
      { path: "to_rank", message: "Choose your goal rank" },
    ]);
    expect(
      climbIssues(service, config, {
        from_rank: key("Mythical Glory"),
        to_rank: key("Mythic"),
        to_units: "0",
      }),
    ).toEqual([
      {
        path: "to_rank",
        message: "Your goal must be above \u2068Mythical Glory\u2069",
      },
    ]);
    expect(
      climbIssues(service, config, {
        from_rank: key("Epic V"),
        to_rank: key("Legend V"),
        to_units: "0",
      }),
    ).toEqual([{ path: "from_units", message: "Add your current stars" }]);
    expect(
      climbIssues(service, config, {
        from_rank: key("Epic V"),
        from_units: "2",
        to_rank: key("Legend V"),
        to_units: "0",
      }),
    ).toEqual([]);
  });
  it("leaves an invalid goal and out-of-range stars out of the summary", () => {
    expect(
      climbSummaryValues(service, config, {
        from_rank: key("Legend V"),
        from_units: "9",
        to_rank: key("Epic V"),
        to_units: "1",
        region: "eu",
      }),
    ).toEqual({ from_rank: key("Legend V"), region: "eu" });
  });
});

describe("rank stage (still the boosting list and package poster)", () => {
  it("draws one dash per rank level crossed, capped, without a second announcement", () => {
    const { container } = render(
      <RankStage
        slug="mobile-legends"
        from={{ label: "Epic V", index: 15 }}
        to={{ label: "Mythical Honor", index: 26 }}
      />,
    );
    const stage = container.querySelector(".rank-stage");
    expect(stage).toHaveAttribute("aria-hidden", "true");
    expect(stage).toHaveAttribute("data-steps", "3");
    expect(stage?.querySelectorAll(".rank-stage-path i")).toHaveLength(10);
    expect(stage?.querySelectorAll(".rank-stage-path i[data-on]")).toHaveLength(
      3,
    );
    expect(stage?.querySelectorAll("img")).toHaveLength(2);
    expect(stage?.querySelector("[style]")).toBeNull();
  });
  it("shows a neutral track when the target is not above the current rank", () => {
    const { container } = render(
      <RankStage
        slug="mobile-legends"
        from={{ label: "Epic V", index: 15 }}
        to={{ label: "Epic V", index: 15 }}
      />,
    );
    const stage = container.querySelector(".rank-stage");
    expect(stage).toHaveAttribute("data-steps", "0");
    expect(
      stage?.querySelectorAll(".rank-stage-path i[data-ghost]"),
    ).toHaveLength(3);
  });
});

describe("rank families", () => {
  it("groups per-division catalog keys by family without losing any option", () => {
    const rank = fields.find((field) => field.key === "from_rank");
    if (!rank) throw new Error("Missing rank field");
    const options = optionsFor(rank, config);
    const groups = rankFamilyGroups(options);
    expect(groups.map((group) => group.name)).toEqual([
      "Warrior",
      "Elite",
      "Master",
      "Grandmaster",
      "Epic",
      "Legend",
      "Mythic",
      "Mythical Honor",
      "Mythical Glory",
      "Mythical Immortal",
    ]);
    expect(
      groups.flatMap((group) => group.entries.map((entry) => entry.option.key)),
    ).toEqual(options.map((option) => option.key));
    expect(groups[4]?.entries.map((entry) => entry.division)).toEqual([
      "V",
      "IV",
      "III",
      "II",
      "I",
    ]);
  });
  it("keeps unmapped or repeated labels as their own cards", () => {
    const groups = rankFamilyGroups([
      { key: "a", label: "Bronze II", units: 0 },
      { key: "b", label: "Bronze I", units: 0 },
      { key: "c", label: "Champion", units: 0 },
      { key: "d", label: "Bronze III", units: 0 },
    ]);
    expect(groups.map((group) => group.name)).toEqual([
      "Bronze",
      "Champion",
      "Bronze III",
    ]);
    expect(groups.flatMap((group) => group.entries)).toHaveLength(4);
  });
});

describe("stars message", () => {
  it("states the catalog bounds in plain words", () => {
    const stars = fields.find((field) => field.key === "from_units");
    if (!stars) throw new Error("Missing stars field");
    expect(
      rankUnitsMessage(service, config, stars, {
        from_rank: "option_25",
        from_units: "30",
      }),
    ).toBe("Mythic has 0 to 24 stars.");
    expect(
      rankUnitsMessage(service, config, stars, {
        from_rank: "option_25",
        from_units: "4",
      }),
    ).toBeUndefined();
  });
});

describe("climb words", () => {
  it("names the climb with its stars", () => {
    expect(
      climbWords(service, config, {
        from_rank: "option_25",
        from_units: "2",
        to_rank: "option_27",
      }),
    ).toBe("From Mythic, 2 stars to Mythical Glory.");
    expect(
      climbWords(service, config, {
        from_rank: "option_25",
        from_units: "1",
        to_rank: "option_27",
        to_units: "50",
      }),
    ).toBe("From Mythic, 1 star to Mythical Glory, 50 stars.");
  });
  it("names the chosen climb for the summary's live region, or nothing yet", () => {
    expect(
      climbWords(service, config, {
        from_rank: "option_15",
        to_rank: "option_26",
      }),
    ).toMatch(/^From .+ to .+\.$/);
    expect(climbWords(service, config, { from_rank: "option_15" })).toBe("");
  });
  it("treats fewer goal stars on the same rank as below the current one (R-042 interim)", () => {
    const down = {
      from_rank: "option_25",
      from_units: "20",
      to_rank: "option_25",
      to_units: "10",
    };
    expect(climbWords(service, config, down)).toBe("");
    expect(climbsBelow(service, config, down)).toHaveLength(1);
    const up = { ...down, to_units: "21" };
    expect(climbWords(service, config, up)).toBe(
      "From Mythic, 20 stars to Mythic, 21 stars.",
    );
    expect(climbsBelow(service, config, up)).toHaveLength(0);
    // A lower rank is below whatever the stars say.
    expect(
      climbsBelow(service, config, {
        from_rank: "option_27",
        to_rank: "option_25",
        to_units: "40",
      }),
    ).toHaveLength(1);
  });
  it("never names a goal below the current rank (R-042 interim)", () => {
    expect(
      climbWords(service, config, {
        from_rank: "option_27",
        to_rank: "option_25",
      }),
    ).toBe("");
  });
});

describe("custom boost goal in the form", () => {
  it("uses the ladder and steppers from the catalog's structure, whatever the game", () => {
    render(
      <DynamicForm
        config={config}
        service={service}
        releaseID="r"
        slug="another-game"
        initialAnswers={{ from_rank: key("Mythic"), from_units: "30" }}
      />,
    );
    // No images outside MLBB, but every family stays selectable.
    expect(within(track()).getAllByRole("option")).toHaveLength(10);
    expect(stop("Mythic")).toHaveAttribute("data-end", "current");
    const stars = screen.getByRole("spinbutton", {
      name: /Current stars \(0–24\)/,
    });
    expect(stars).toHaveValue("30");
    // Inline bounds error in the spec's words; no hint beside it (PR-3).
    expect(screen.getByText("Mythic has 0 to 24 stars.")).toBeVisible();
    expect(stars).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText(/Mythic: 0–24 stars/)).toBeNull();
    // The summary never echoes "30 stars".
    expect(screen.getByLabelText("Selection summary")).not.toHaveTextContent(
      "30 stars",
    );
    expect(
      screen.getByRole("button", { name: /How to count stars/ }),
    ).toBeInTheDocument();
  });
});

describe("rank stage distance (§11.2)", () => {
  const at = (label: string, index: number) => ({ label, index });
  it("draws one dash per rank level crossed, so long and short climbs differ", () => {
    expect(
      stageDistance(
        "mobile-legends",
        at("Warrior III", 0),
        at("Mythical Immortal", 40),
      ),
    ).toBe(9);
    expect(
      stageDistance("mobile-legends", at("Epic V", 20), at("Mythic", 30)),
    ).toBe(2);
    // A climb within one level still shows one dash.
    expect(
      stageDistance("mobile-legends", at("Epic V", 20), at("Epic I", 24)),
    ).toBe(1);
    expect(
      stageDistance("mobile-legends", at("Epic I", 24), at("Epic V", 20)),
    ).toBe(0);
  });
  it("falls back to the option distance for ranks without art", () => {
    // VALORANT has no rank art yet (Dota 2 has, since card #461).
    expect(stageDistance("valorant", at("Herald", 0), at("Crusader", 3))).toBe(
      3,
    );
    expect(stageDistance("valorant", at("Herald", 0), at("Immortal", 40))).toBe(
      10,
    );
    // With art, Dota 2 counts medals: Herald to Crusader is two.
    expect(stageDistance("dota-2", at("Herald", 0), at("Crusader", 3))).toBe(2);
  });
});
