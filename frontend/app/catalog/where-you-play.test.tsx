import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { configurationSchema, type Service } from "./model";
import WhereYouPlay, { wherePairFor } from "./where-you-play";

const config = configurationSchema.parse(prepared.configuration);
const service = config.services[0] as Service;

describe("wherePairFor (D13)", () => {
  it("groups every server under its one region, with Other last", () => {
    const pair = wherePairFor(service, config);
    if (!pair) throw new Error("Expected the combined question");
    expect(pair.parent.key).toBe("region");
    expect(pair.child.key).toBe("server");
    expect(pair.groups.map((group) => group.region.label)).toEqual([
      "Southeast Asia",
      "Eastern Europe / Central Asia",
      "Europe, Middle East & Africa",
      "East Asia",
      "Americas",
      "South Asia",
      "Oceania",
    ]);
    expect(pair.other?.key).toBe("other");
    expect(pair.regionOf("australia")).toBe("oceania");
  });
  it("keeps two questions when a server lacks exactly one region", () => {
    const rules = service.rules.map((rule) =>
      rule.kind === "linked_choices" && rule.from === "region"
        ? {
            ...rule,
            links: (rule.links ?? []).map((link) =>
              link.parent === "option_1"
                ? { ...link, children: link.children.slice(1) }
                : link,
            ),
          }
        : rule,
    );
    expect(wherePairFor({ ...service, rules }, config)).toBeUndefined();
    const twice = service.rules.map((rule) =>
      rule.kind === "linked_choices" && rule.from === "region"
        ? {
            ...rule,
            links: [
              ...(rule.links ?? []),
              { parent: "option_4", children: ["option_1"] },
            ],
          }
        : rule,
    );
    expect(wherePairFor({ ...service, rules: twice }, config)).toBeUndefined();
  });
});

describe("WhereYouPlay", () => {
  it("stores the same region and server values as the two questions did", () => {
    const pair = wherePairFor(service, config);
    if (!pair) throw new Error("Expected the combined question");
    const change = vi.fn();
    render(<WhereYouPlay pair={pair} values={{}} change={change} />);
    const select = screen.getByLabelText(/Where you play/);
    expect(
      within(select).getByRole("group", { name: "Oceania" }),
    ).toBeInTheDocument();
    fireEvent.change(select, { target: { value: "option_13" } });
    expect(change).toHaveBeenLastCalledWith({
      region: "option_4",
      server: "option_13",
    });
    fireEvent.change(select, { target: { value: "other" } });
    expect(change).toHaveBeenLastCalledWith({
      region: "other",
      server: "other",
    });
    expect(
      within(select).getByRole("option", { name: "Other / not listed" }),
    ).toBeInTheDocument();
  });
  it("shows a checked problem with either field under the one question", () => {
    const pair = wherePairFor(service, config);
    if (!pair) throw new Error("Expected the combined question");
    render(
      <WhereYouPlay
        pair={pair}
        values={{}}
        change={vi.fn()}
        error="Choose where you play."
      />,
    );
    const select = screen.getByLabelText(/Where you play/);
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(select).toHaveAccessibleDescription("Choose where you play.");
  });
});
