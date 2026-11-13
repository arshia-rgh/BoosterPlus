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
  climbWords,
  rankArtwork,
  rankFamilyGroups,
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
const initialValues: Answers = {
  from_rank: "option_15",
  from_units: "3",
  to_rank: "option_26",
  to_units: "25",
};
function Fixture({
  slug = "mobile-legends",
  shown = fields,
  enhanced = true,
  initial = initialValues,
}: {
  slug?: string;
  shown?: Field[];
  enhanced?: boolean;
  initial?: Answers;
}) {
  const [values, setValues] = useState<Answers>(initial);
  return (
    <>
      <RankGoalFields
        fields={shown}
        service={service}
        config={config}
        values={values}
        slug={slug}
        enhanced={enhanced}
        renderField={(field, presentation) => (
          <Input
            key={field.key}
            presentation={presentation}
            field={rankUnitsField(service, config, field, values)}
            config={config}
            value={values[field.key]}
            change={(value) => {
              setValues({ ...values, [field.key]: value ?? "" });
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
const belowReason = "Pick a rank above your current one";
const region = (name: string) => screen.getByRole("region", { name });
const card = (side: string, name: string) =>
  within(region(side)).getByRole("radio", {
    // A disabled card's name ends with its reason.
    name: (accessible) =>
      accessible === name || accessible === `${name} ${belowReason}`,
  });
describe("rank goal presentation", () => {
  it("shows one card per rank family and submits the exact division key", () => {
    render(<Fixture />);
    const current = region("Current rank");
    const radios = within(current).getAllByRole("radio");
    expect(radios).toHaveLength(10);
    expect(card("Current rank", "Epic")).toBeChecked();
    expect(within(current).getByLabelText("Division")).toHaveValue("V");
    fireEvent.click(card("Current rank", "Legend"));
    // A new family starts at its lowest division: catalog key, not a label.
    expect(answers().from_rank).toBe("option_20");
    fireEvent.click(
      within(current).getByRole("button", { name: "Higher division" }),
    );
    expect(answers().from_rank).toBe("option_21");
    expect(within(current).getByLabelText("Division")).toHaveValue("IV");
    fireEvent.click(
      within(current).getByRole("button", { name: "Lower division" }),
    );
    expect(answers().from_rank).toBe("option_20");
    expect(
      within(current).getByRole("button", { name: "Lower division" }),
    ).toBeDisabled();
  });
  it("accepts a typed division and explains one that does not exist", () => {
    render(<Fixture />);
    const division = within(region("Current rank")).getByLabelText("Division");
    fireEvent.change(division, { target: { value: "ii" } });
    fireEvent.blur(division);
    expect(answers().from_rank).toBe("option_18");
    expect(division).toHaveValue("II");
    fireEvent.change(division, { target: { value: "VII" } });
    fireEvent.blur(division);
    expect(answers().from_rank).toBe("option_18");
    expect(division).toHaveValue("II");
    expect(division).toHaveAttribute("aria-invalid", "true");
    expect(
      within(region("Current rank")).getByText(/We kept Epic II\./),
    ).toBeInTheDocument();
  });
  it("disables target ranks below the current one with the reason in text", () => {
    render(<Fixture />);
    const target = region("Target rank");
    for (const name of ["Warrior", "Elite", "Master", "Grandmaster"])
      expect(card("Target rank", name)).toBeDisabled();
    expect(
      within(target).getAllByText("Pick a rank above your current one"),
    ).toHaveLength(4);
    expect(card("Target rank", "Epic")).toBeEnabled();
    fireEvent.click(card("Target rank", "Legend"));
    expect(answers().to_rank).toBe("option_20");
    // Same family as the current rank: divisions start at the current one.
    fireEvent.click(card("Target rank", "Epic"));
    expect(answers().to_rank).toBe("option_15");
    expect(
      within(target).getByRole("button", { name: "Lower division" }),
    ).toBeDisabled();
  });
  it("moves stars with a stepper inside the selected rank's bounds", () => {
    render(<Fixture />);
    const target = region("Target rank");
    const stars = within(target).getByRole("spinbutton", {
      name: /Target stars/,
    });
    expect(stars).toHaveValue("25");
    expect(stars).toHaveAttribute("aria-valuemin", "25");
    expect(stars).toHaveAttribute("aria-valuemax", "49");
    expect(
      within(target).getByRole("button", { name: "Decrease Target stars" }),
    ).toBeDisabled();
    fireEvent.click(
      within(target).getByRole("button", { name: "Increase Target stars" }),
    );
    expect(answers().to_units).toBe("26");
    fireEvent.keyDown(stars, { key: "ArrowUp" });
    expect(answers().to_units).toBe("27");
    fireEvent.keyDown(stars, { key: "ArrowDown" });
    expect(answers().to_units).toBe("26");
    fireEvent.change(stars, { target: { value: "40" } });
    expect(answers().to_units).toBe("40");
  });
  it("keeps the rank emblem on each card and updates it with the selection", () => {
    render(<Fixture />);
    const epic = card("Current rank", "Epic").closest("label");
    const image = epic?.querySelector("img");
    expect(image).toHaveAttribute("src", rankSprite);
    expect(image).toHaveAttribute("data-rank", "epic");
    expect(image).not.toHaveAttribute("style");
    const immortal = card("Current rank", "Mythical Immortal");
    expect(immortal.closest("label")?.querySelector("img")).toHaveAttribute(
      "data-rank",
      "immortal",
    );
    fireEvent.click(immortal);
    expect(answers().from_rank).toBe("option_28");
    expect(
      within(region("Current rank")).getByText(/100–10000 stars/),
    ).toBeInTheDocument();
    expect(answers().from_units).toBe("3");
  });
  it("retains a readable card when its image fails", () => {
    render(<Fixture />);
    const label = card("Current rank", "Epic").closest("label");
    const img = label?.querySelector("img");
    if (!label || !img) throw new Error("Missing current emblem");
    fireEvent.error(img);
    expect(label.querySelector("img")).toBeNull();
    expect(within(label).getByText("Epic")).toBeInTheDocument();
    expect(card("Current rank", "Epic")).toBeChecked();
  });
  it("shows a neutral empty state without inventing a rank", () => {
    const { container } = render(<Fixture initial={{}} />);
    const current = region("Current rank");
    expect(within(current).queryByRole("radio", { checked: true })).toBeNull();
    expect(within(current).queryByLabelText("Division")).toBeNull();
    const stage = container.querySelector(".rank-stage");
    expect(stage?.querySelectorAll("[data-empty]")).toHaveLength(1);
    expect(stage).toHaveTextContent("Current");
  });
  it("does not apply MLBB images to a different game", () => {
    const { container } = render(<Fixture slug="other-game" />);
    expect(container.querySelector("img")).toBeNull();
    expect(within(region("Current rank")).getAllByRole("radio")).toHaveLength(
      10,
    );
  });
  it("preserves partially visible groups without resurrecting hidden fields", () => {
    render(
      <Fixture shown={fields.filter((field) => field.key !== "to_rank")} />,
    );
    expect(
      screen.queryByRole("region", { name: "Current rank" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
    expect(screen.getByLabelText(/Target stars/)).toHaveValue("25");
  });
  it("leaves fixed package and later-stage fields in the ordinary layout", () => {
    render(<Fixture enhanced={false} />);
    expect(
      screen.queryByRole("region", { name: "Current rank" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(2);
    expect(screen.queryByRole("radio")).toBeNull();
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
    expect(
      document.querySelector('link[rel="preload"][as="image"]'),
    ).toHaveAttribute("href", rankSprite);
  });
  it("ships one compact WebP sheet and preserves the original rank artwork", () => {
    const sprite = readFileSync("public/artwork/mlbb-ranks/ranks-176-v1.webp");
    expect(sprite.subarray(0, 4).toString()).toBe("RIFF");
    expect(sprite.subarray(8, 12).toString()).toBe("WEBP");
    expect(sprite.length).toBeLessThan(100_000);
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

describe("rank stage", () => {
  it("draws one dash per rank level crossed, capped, without a second announcement", () => {
    const { container } = render(<Fixture />);
    const stage = container.querySelector(".rank-stage");
    expect(stage).toHaveAttribute("aria-hidden", "true");
    const steps = Number(stage?.getAttribute("data-steps"));
    expect(steps).toBeGreaterThan(0);
    expect(steps).toBeLessThanOrEqual(10);
    // Ten fixed slots; the climb lights its steps (opacity only).
    expect(stage?.querySelectorAll(".rank-stage-path i")).toHaveLength(10);
    expect(stage?.querySelectorAll(".rank-stage-path i[data-on]")).toHaveLength(
      steps,
    );
    expect(stage?.querySelector("[data-ghost]")).toBeNull();
    // Decorative stage with no hidden copy of the climb: the estimate's live
    // region announces "From X to Y" once (04 §5.2).
    expect(container.querySelector(".rank-stage + .sr-only")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(stage?.querySelectorAll("img")).toHaveLength(2);
    expect(stage?.querySelector("[style]")).toBeNull();
  });
  it("shows a neutral track when the target is not above the current rank", () => {
    const { container } = render(<Fixture />);
    fireEvent.click(card("Target rank", "Epic"));
    expect(answers().to_rank).toBe("option_15");
    const stage = container.querySelector(".rank-stage");
    expect(stage).toHaveAttribute("data-steps", "0");
    expect(
      stage?.querySelectorAll(".rank-stage-path i[data-ghost]"),
    ).toHaveLength(3);
    expect(stage?.querySelector("i[data-on]")).toBeNull();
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
});

describe("custom boost goal in the form", () => {
  it("uses rank cards and steppers from the catalog's structure, whatever the game", () => {
    render(
      <DynamicForm
        config={config}
        service={service}
        releaseID="r"
        slug="another-game"
        initialAnswers={{ from_rank: "option_25", from_units: "30" }}
      />,
    );
    const current = region("Current rank");
    expect(
      within(current).getByRole("group", {
        name: /^Starting rank \/ division/,
      }),
    ).toBeInTheDocument();
    expect(card("Current rank", "Mythic")).toBeChecked();
    // No images outside MLBB, but every family stays selectable.
    expect(within(current).getAllByRole("radio")).toHaveLength(10);
    const stars = within(current).getByRole("spinbutton", {
      name: /Current stars/,
    });
    expect(stars).toHaveValue("30");
    // Inline bounds error in the spec's words, shown once editing stops.
    expect(
      within(current).getByText("Mythic has 0 to 24 stars."),
    ).toBeVisible();
    expect(stars).toHaveAttribute("aria-invalid", "true");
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
    expect(stageDistance("dota-2", at("Herald", 0), at("Crusader", 3))).toBe(3);
    expect(stageDistance("dota-2", at("Herald", 0), at("Immortal", 40))).toBe(
      10,
    );
  });
});
