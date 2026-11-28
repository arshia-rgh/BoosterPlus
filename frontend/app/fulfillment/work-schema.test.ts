import { expect, it } from "vitest";
import { earningsSchema } from "../earnings/model";
import { workSchema } from "./model";

const work = {
  coordination_id: "thread",
  coordination_shared: true,
  order_id: "order",
  order_version: 1,
  access_version: 1,
  version: 1,
  game: "Mobile Legends",
  service: "Rank boost",
  state: "in_progress",
  mode: "account",
  secret_hours: 24,
  alias: "Kairo",
  progress: 60,
  completion_pending: false,
  note: "",
  estimated_start: null,
  estimated_finish: null,
  forecast_review: false,
  shared: [],
  updated_at: "2026-11-20T00:00:00Z",
};

it("drops a malformed optional field instead of rejecting the whole work read (J1)", () => {
  const parsed = workSchema.safeParse({
    ...work,
    service_name: 42,
    // `units` is not digits here, and `label` is missing on one end.
    rank_route: { from: { rank: "a", units: "Ready" }, to: { rank: "b" } },
  });
  expect(parsed.success).toBe(true);
  expect(parsed.data?.service_name).toBeUndefined();
  expect(parsed.data?.rank_route).toBeUndefined();
  expect(parsed.data?.state).toBe("in_progress");
});

it("keeps a well-formed route and name", () => {
  const parsed = workSchema.parse({
    ...work,
    service_name: "Custom rank boost",
    rank_route: {
      from: {
        rank: "a",
        label: "Epic III",
        units: "3",
        units_display: "3 stars",
      },
      to: { rank: "b", label: "Mythic" },
    },
  });
  expect(parsed.service_name).toBe("Custom rank boost");
  expect(parsed.rank_route?.to.label).toBe("Mythic");
});

it("tolerates the same in earnings", () => {
  const shape = earningsSchema.shape;
  expect(shape.rank_route.safeParse({ from: 1 }).data).toBeUndefined();
  expect(shape.service_name.safeParse(7).data).toBeUndefined();
});
