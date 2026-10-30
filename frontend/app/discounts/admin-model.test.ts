import { expect, it } from "vitest";
import {
  buildDefinition,
  emptyForm,
  formFrom,
  formIssues,
  formKey,
  floorLabel,
  runsSummary,
  scopeSummary,
  targetFromRef,
  targetRef,
  type Form,
} from "./admin-model";
import { gameID, iso, rule, shopID } from "./test-data";

const valid: Form = {
  ...emptyForm(),
  name: " Shop week ",
  percent: "15",
  scope: "category",
  category: "shop",
};

it("labels the payable floor without assuming the same minimum for every service", () => {
  expect(floorLabel("minimum_total")).toBe("Minimum payable amount");
  expect(floorLabel("minimum_total", true)).toBe("the minimum payable amount");
  expect(floorLabel("supplier_cost")).toBe("Limited by supplier cost");
  expect(floorLabel("purchase_cost", true)).toBe("purchase cost");
});

it("mirrors the server limits for administrators and the owner", () => {
  expect(formIssues({ ...valid, percent: "60" }, false)).toEqual([
    {
      path: "percent",
      message: "Discounts above 50% need the owner. Enter 50 or less.",
    },
  ]);
  expect(formIssues({ ...valid, percent: "60" }, true)).toEqual([]);
  expect(formIssues({ ...valid, percent: "0" }, true)[0]?.message).toBe(
    "Enter a whole number from 1 to 90.",
  );
  expect(formIssues({ ...valid, percent: "12.5" }, false)[0]?.message).toBe(
    "Enter a whole number from 1 to 50.",
  );
  expect(formIssues(emptyForm(), false).map((issue) => issue.path)).toEqual([
    "name",
    "percent",
    "scope",
  ]);
  expect(formIssues({ ...valid, category: "" }, false)[0]?.message).toBe(
    "Choose a category.",
  );
  expect(formIssues({ ...valid, scope: "items" }, false)[0]?.message).toBe(
    "Choose at least one item.",
  );
});

it("checks schedule order and future ends", () => {
  const now = Date.parse("2026-10-23T12:00:00Z");
  expect(
    formIssues(
      { ...valid, endMode: "date", endsAt: "2026-10-01T10:00" },
      false,
      now,
    )[0]?.message,
  ).toBe("Choose an end in the future.");
  expect(
    formIssues(
      {
        ...valid,
        startMode: "later",
        startsAt: "2026-11-05T10:00",
        endMode: "date",
        endsAt: "2026-11-01T10:00",
      },
      false,
      now,
    )[0]?.message,
  ).toBe("Choose an end after the start.");
  expect(
    formIssues({ ...valid, startMode: "later" }, false, now)[0]?.path,
  ).toBe("starts_at");
});

it("builds the exact definition and binds Now to one instant", () => {
  const now = Date.parse("2026-10-23T12:00:00.789Z");
  const d = buildDefinition(
    {
      ...valid,
      game: gameID,
      exclusions: [{ target: { kind: "shop_product", id: shopID }, title: "" }],
    },
    now,
  );
  expect(d).toEqual({
    name: "Shop week",
    percent: 15,
    scope: "category",
    category: "shop",
    games: [gameID],
    items: [],
    exclusions: [{ kind: "shop_product", id: shopID }],
    starts_at: "2026-10-23T12:00:00.000Z",
    show_end_date: false,
  });
  // Specific items never carry games or exclusions.
  const items = buildDefinition(
    {
      ...valid,
      scope: "items",
      game: gameID,
      items: [
        {
          target: { kind: "package", game_id: gameID, key: "mythic" },
          title: "",
        },
      ],
    },
    now,
  );
  expect(items.games).toEqual([]);
  expect(items.items).toEqual([
    { kind: "package", game_id: gameID, key: "mythic" },
  ]);
  expect(formKey(valid)).toBe(formKey({ ...valid }));
  expect(
    buildDefinition(
      {
        ...valid,
        endMode: "date",
        endsAt: "2026-10-31T23:59",
        showEndDate: true,
      },
      now,
    ).show_end_date,
  ).toBe(true);
});

it("round-trips stored rules and keeps an earlier start", () => {
  const stored = rule({
    definition: {
      ...rule().definition,
      games: [gameID, "other"],
      show_end_date: true,
    },
  });
  const form = formFrom(stored.definition);
  expect(form.startMode).toBe("now");
  expect(form.startedAt).toBe(stored.definition.starts_at);
  expect(form.game).toBe("keep");
  const rebuilt = buildDefinition(form);
  expect(rebuilt.starts_at).toBe(stored.definition.starts_at);
  expect(rebuilt.games).toEqual([gameID, "other"]);
  expect(rebuilt.show_end_date).toBe(true);
  const scheduled = formFrom({ ...stored.definition, starts_at: iso(3) });
  expect(scheduled.startMode).toBe("later");
});

it("summarises scope, schedule and references", () => {
  expect(scopeSummary(rule().definition)).toEqual([
    "Boost services",
    "All games · packages and custom estimates",
  ]);
  expect(
    scopeSummary({
      ...rule().definition,
      scope: "items",
      items: [{ kind: "shop_product", id: shopID }],
    }),
  ).toEqual(["One item", "Shop product"]);
  expect(
    scopeSummary({
      ...rule().definition,
      scope: "all",
      games: [gameID],
      exclusions: [{ kind: "shop_product", id: shopID }],
    }),
  ).toEqual(["Everything", "1 game · 1 excluded"]);
  const live = rule();
  expect(runsSummary(live.definition, live)[1]).toBe("Ends in 8 days");
  expect(
    runsSummary(live.definition, { status: "active", phase: "scheduled" })[1],
  ).toMatch(/^Starts /);
  expect(
    runsSummary(live.definition, { status: "active", phase: "expired" })[1],
  ).toBe("Ended automatically");
  const target = { kind: "package" as const, game_id: gameID, key: "mythic" };
  expect(targetFromRef("package", targetRef(target))).toEqual(target);
  expect(targetFromRef("shop_product", shopID)).toEqual({
    kind: "shop_product",
    id: shopID,
  });
  expect(targetFromRef("package", "broken")).toBeNull();
  expect(targetFromRef("account_listing", "a/b")).toBeNull();
});
