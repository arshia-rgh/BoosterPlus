import { render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import {
  configurationSchema,
  optionsFor,
  type Answers,
  type Release,
} from "../catalog/model";
import {
  chooseFamily,
  familyBelow,
  rankFamilyGroups,
} from "../catalog/rank-goal-fields";
import { buildAscentModel, climbHandoff } from "./ascent-model";
import { selectionFor } from "./scene-ascent";
import { ServicePage } from "../catalog/public";
import { AscentStageContext } from "../catalog/ascent-slot";
import { AscentStage } from "../catalog/ascent-stage";

vi.mock("../orders/favorites", () => ({ FavoriteButton: () => null }));

const config = configurationSchema.parse(prepared.configuration);
function fixtureService() {
  const found = config.services[0];
  if (!found) throw new Error("Missing rank service fixture");
  return found;
}
const service = fixtureService();
const ranks = service.fields.find((field) => field.key === "to_rank");
if (!ranks) throw new Error("Missing rank field");
const options = optionsFor(ranks, config);
const key = (label: string) => {
  const found = options.find((option) => option.label === label)?.key;
  if (!found) throw new Error(`Missing ${label}`);
  return found;
};
const model = (answers: Answers, slug = "mobile-legends") =>
  buildAscentModel({
    slug,
    service,
    config,
    answers,
    mode: "configure",
    atlas: "/atlas.webp",
  });

describe("Rank Ascent view model (spec §8.1)", () => {
  it("projects a climb across families from the real answers", () => {
    const result = model({
      from_rank: key("Epic V"),
      from_units: "3",
      to_rank: key("Legend V"),
      to_units: "1",
    });
    expect(result?.families.map((item) => item.family)).toEqual([
      "warrior",
      "elite",
      "master",
      "grandmaster",
      "epic",
      "legend",
      "mythic",
      "honor",
      "glory",
      "immortal",
    ]);
    expect(result?.current).toMatchObject({
      family: "epic",
      division: 0,
      divisions: 5,
      units: 3,
      unitsMax: 5,
    });
    expect(result?.target).toMatchObject({ family: "legend", division: 0 });
    expect(result?.levels).toBe(1);
    expect(result?.valid).toBe(true);
    // Families entirely below the current rank are not clickable.
    expect(
      result?.families
        .filter((item) => item.clickable)
        .map((item) => item.family),
    ).toEqual(["epic", "legend", "mythic", "honor", "glory", "immortal"]);
  });

  it("keeps a climb within one family on one plinth", () => {
    const result = model({ from_rank: key("Epic V"), to_rank: key("Epic II") });
    expect(result?.current).toMatchObject({ family: "epic", division: 0 });
    expect(result?.target).toMatchObject({ family: "epic", division: 3 });
    expect(result?.valid).toBe(true);
    expect(result?.levels).toBe(1);
  });

  it("scales units above 25 and marks open-ended bounds", () => {
    const glory = model({
      from_rank: key("Mythical Glory"),
      from_units: "75",
      to_rank: key("Mythical Immortal"),
      to_units: "130",
    });
    expect(glory?.current).toMatchObject({ units: 25, unitsMax: 49 });
    expect(glory?.target?.units).toBe(30);
    expect(glory?.target?.unitsMax).toBeUndefined();
  });

  it("marks an invalid target and dims the disabled families", () => {
    const result = model({
      from_rank: key("Legend V"),
      to_rank: key("Epic V"),
    });
    expect(result?.valid).toBe(false);
    if (!result) throw new Error("No model");
    const selection = selectionFor(result);
    expect(selection.target).toBeUndefined();
    expect(selection.ghost).toBe(true);
    expect([...(selection.dimmed ?? [])]).toEqual([
      "warrior",
      "elite",
      "master",
      "grandmaster",
    ]);
  });

  it("has no loadout markers for win rate or delivery, only heroes and play together", () => {
    const result = model({
      from_rank: key("Epic V"),
      to_rank: key("Legend V"),
      hero: [
        "option_1",
        "option_2",
        "option_3",
        "option_4",
        "option_5",
        "option_6",
      ],
      fulfillment_mode: "together",
      requested_win_rate: "80",
    });
    expect(result?.loadout).toEqual({ heroes: 5, together: true });
  });

  it("returns null for a game without rank art", () => {
    expect(model({ from_rank: key("Epic V") }, "valorant")).toBeNull();
  });
});

describe("choose this family (spec §8.5)", () => {
  const groups = rankFamilyGroups(options);
  const legend = groups.find((group) => group.name === "Legend");
  if (!legend) throw new Error("Missing Legend");
  it("picks the lowest entry at or above the current rank", () => {
    expect(chooseFamily(legend, undefined)).toBe(key("Legend V"));
    const legendThree = options.findIndex((o) => o.label === "Legend III");
    expect(chooseFamily(legend, legendThree)).toBe(key("Legend III"));
  });
  it("knows when a whole family is below the current rank", () => {
    expect(
      familyBelow(
        legend,
        options.findIndex((o) => o.label === "Mythic"),
      ),
    ).toBe(true);
    expect(
      familyBelow(
        legend,
        options.findIndex((o) => o.label === "Legend I"),
      ),
    ).toBe(false);
  });
});

describe("climb handoff (spec §6.6)", () => {
  const base = {
    slug: "mobile-legends",
    service,
    config,
    choose: chooseFamily,
  };
  const state = { climbPreview: { from: "epic", to: "legend" } };
  it("is ignored when a saved draft exists", () => {
    expect(climbHandoff({ ...base, state, hasDraft: true })).toBeUndefined();
  });
  it("silently ignores anything that does not resolve", () => {
    for (const climbPreview of [
      { from: "dragon", to: "legend" },
      { from: "legend", to: "epic" },
      { from: 3, to: "legend" },
      null,
    ])
      expect(
        climbHandoff({ ...base, state: { climbPreview }, hasDraft: false }),
      ).toBeUndefined();
    expect(
      climbHandoff({ ...base, state: null, hasDraft: false }),
    ).toBeUndefined();
  });
  it("resolves through the rank cards' rule", () => {
    expect(climbHandoff({ ...base, state, hasDraft: false })).toEqual({
      answers: { from_rank: key("Epic V"), to_rank: key("Legend V") },
      notice: "We filled in Epic V to Legend V. Change anything below.",
    });
  });
});

describe("configurator applies the handoff (spec §6.6)", () => {
  const release: Release = {
    id: "release",
    game_id: "g",
    slug: "mobile-legends",
    version: 1,
    paused: false,
    created_at: "2026-11-13T00:00:00Z",
    configuration: config,
  };
  beforeEach(() => {
    sessionStorage.clear();
  });
  function setup(state: unknown) {
    const router = createMemoryRouter(
      [
        {
          path: "/games/:slug/boosting/:service",
          loader: () => release,
          Component: ServicePage,
        },
      ],
      {
        initialEntries: [
          { pathname: `/games/mobile-legends/boosting/${service.key}`, state },
        ],
      },
    );
    render(<RouterProvider router={router} />);
    return router;
  }

  it("shows the unsaved choices, writes no draft and clears the state", async () => {
    const router = setup({ climbPreview: { from: "epic", to: "legend" } });
    expect(
      await screen.findByText(
        "We filled in Epic V to Legend V. Change anything below.",
      ),
    ).toBeVisible();
    await waitFor(() => {
      expect(router.state.location.state).toBeNull();
    });
    expect(sessionStorage.getItem("playora.configuration")).toBeNull();
    // BT-03: the Rank Ladder replaces the rank-card groups; its ends are
    // listed as text (R-049).
    const climb = screen.getByRole("list", { name: "Your climb" });
    expect(within(climb).getByText(/^Current: Epic V/)).toBeInTheDocument();
  });

  it("leaves a saved draft in charge", async () => {
    sessionStorage.setItem(
      "playora.configuration",
      JSON.stringify({
        release: "release",
        service: service.key,
        pack: "",
        variant: "",
        expires: Date.now() + 60_000,
        answers: { from_rank: key("Mythic"), to_rank: key("Mythical Honor") },
      }),
    );
    const router = setup({ climbPreview: { from: "epic", to: "legend" } });
    expect(
      await screen.findByText(/We restored your last choices/),
    ).toBeVisible();
    expect(screen.queryByText(/We filled in/)).toBeNull();
    await waitFor(() => {
      expect(router.state.location.state).toBeNull();
    });
  });
});

// BT-03 (R-056, R-060): the Details step no longer renders the Rank Ascent;
// BT-04 adds its one-line recap. The stage stays retired even where the
// storefront root still provides it.
describe("Details step renders no Rank Ascent (BT-03)", () => {
  it("renders no stage strip even when the root provides the stage", async () => {
    const { default: DynamicForm } = await import("../catalog/dynamic-form");
    const router = createMemoryRouter(
      [
        {
          path: "/",
          element: (
            <DynamicForm
              config={config}
              service={service}
              slug="mobile-legends"
              releaseID="release"
              stage="order"
              initialAnswers={{
                from_rank: key("Epic V"),
                to_rank: key("Legend V"),
              }}
              journey={{
                review: () => undefined,
                invalidate: () => undefined,
                edit: () => undefined,
              }}
            />
          ),
        },
      ],
      { initialEntries: ["/"] },
    );
    // The storefront root provides the stage (catalog/ascent-slot.tsx).
    const { container } = render(
      <AscentStageContext.Provider
        value={() => Promise.resolve({ AscentStage })}
      >
        <RouterProvider router={router} />
      </AscentStageContext.Provider>,
    );
    await waitFor(() => {
      expect(container.querySelector("form, fieldset")).not.toBeNull();
    });
    expect(container.querySelector(".ascent-stage")).toBeNull();
    expect(container.querySelector(".stage")).toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
  });
});
