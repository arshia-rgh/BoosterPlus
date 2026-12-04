import { expect, it } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { configurationSchema, type Release } from "./model";
import { packageFacts } from "./package-facts";

const configuration = configurationSchema.parse(prepared.configuration);
const release: Release = {
  id: "r",
  game_id: "g",
  slug: "mobile-legends",
  version: 1,
  paused: false,
  created_at: "2026-11-19T00:00:00Z",
  configuration,
};
const service = configuration.services[0];

it("lists the climb, then up to two preset answers, from the catalog only (R-040)", () => {
  const pack = configuration.packages.find(
    (item) => item.key === "epic_to_legend",
  );
  const facts = packageFacts(release, service, pack?.variants[0]);
  expect(facts.length).toBeLessThanOrEqual(3);
  expect(facts[0]).toMatch(/^Epic.* → Legend/);
  // The stars stay with each end; the climb's own fields are not repeated.
  expect(facts[0]).toContain("0 stars");
  expect(facts.slice(1).join(" ")).not.toMatch(/Epic|Legend/);
  expect(facts.length).toBeGreaterThan(1);
});

it("gives no facts without a service or preset answers", () => {
  const variant = configuration.packages[0]?.variants[0];
  expect(packageFacts(release, undefined, variant)).toEqual([]);
  expect(packageFacts(release, service, undefined)).toEqual([]);
  expect(
    packageFacts(
      release,
      service,
      variant ? { ...variant, preset_answers: undefined } : undefined,
    ),
  ).toEqual([]);
});
