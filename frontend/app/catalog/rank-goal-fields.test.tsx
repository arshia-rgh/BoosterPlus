import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useState } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { configurationSchema, type Answers, type Field } from "./model";
import RankGoalFields, { rankArtwork, rankSprite } from "./rank-goal-fields";
import { Input } from "./dynamic-form";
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
function Fixture({
  slug = "mobile-legends",
  shown = fields,
  enhanced = true,
}: {
  slug?: string;
  shown?: Field[];
  enhanced?: boolean;
}) {
  const [values, setValues] = useState<Answers>({
    from_rank: "option_15",
    from_units: "3",
    to_rank: "option_26",
    to_units: "25",
  });
  return (
    <RankGoalFields
      fields={shown}
      service={service}
      config={config}
      values={values}
      slug={slug}
      enhanced={enhanced}
      renderField={(field) => (
        <Input
          key={field.key}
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
  );
}
describe("rank goal presentation", () => {
  it("keeps each exact rank and star answer together and updates the crest", () => {
    render(<Fixture />);
    const current = screen.getByRole("region", { name: "Current rank" }),
      target = screen.getByRole("region", { name: "Target rank" });
    expect(within(current).getByRole("combobox")).toHaveValue("option_15");
    expect(within(current).getByLabelText(/Current stars/)).toHaveValue("3");
    expect(within(target).getByRole("combobox")).toHaveValue("option_26");
    expect(within(target).getByLabelText(/Target stars/)).toHaveValue("25");
    const image = current.querySelector("img");
    expect(image).toHaveAttribute("src", rankSprite);
    expect(image).toHaveAttribute("data-rank", "epic");
    expect(image).not.toHaveAttribute("style");
    fireEvent.change(within(current).getByRole("combobox"), {
      target: { value: "option_28" },
    });
    expect(current.querySelector("img")).toBe(image);
    expect(image).toHaveAttribute("src", rankSprite);
    expect(image).toHaveAttribute("data-rank", "immortal");
    expect(image).not.toHaveAttribute("style");
    expect(within(current).getByLabelText(/Current stars/)).toHaveValue("3");
    expect(within(current).getByText(/100–10000 stars/)).toBeInTheDocument();
  });
  it("retains a readable selection when an image fails and recovers on rank change", () => {
    render(<Fixture />);
    const current = screen.getByRole("region", { name: "Current rank" });
    const img = current.querySelector("img");
    if (!img) throw new Error("Missing current emblem");
    fireEvent.error(img);
    expect(current.querySelector("img")).toBeNull();
    expect(
      within(current).getByText("Epic V", { selector: "p" }),
    ).toBeInTheDocument();
    fireEvent.change(within(current).getByRole("combobox"), {
      target: { value: "option_20" },
    });
    expect(current.querySelector("img")).toHaveAttribute("src", rankSprite);
    expect(current.querySelector("img")).toHaveAttribute("data-rank", "legend");
    fireEvent.change(within(current).getByRole("combobox"), {
      target: { value: "option_15" },
    });
    expect(current.querySelector("img")).toHaveAttribute("data-rank", "epic");
  });
  it("shows a neutral empty state without inventing a rank", () => {
    render(<Fixture />);
    const current = screen.getByRole("region", { name: "Current rank" });
    fireEvent.change(within(current).getByRole("combobox"), {
      target: { value: "" },
    });
    expect(within(current).getByText("Choose your rank")).toBeInTheDocument();
    expect(current.querySelector("img")).toBeNull();
  });
  it("does not apply MLBB images to a different game", () => {
    const { container } = render(<Fixture slug="other-game" />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getAllByRole("combobox")).toHaveLength(2);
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
    render(<Fixture />);
    for (const select of screen.getAllByRole("combobox")) {
      fireEvent.change(select, { target: { value: "" } });
    }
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
