import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { FeaturedPlate } from "./featured-plate";

type Offer = Parameters<typeof FeaturedPlate>[0]["offer"];
const base: Offer = {
  key: "k",
  title: "",
  description: "",
  service: "boost",
  target: "package",
  release_id: "r",
  currency: "USD",
  amount_minor: "100",
  starts_at: "2026-11-27T00:00:00Z",
  priority: 0,
  indicative: false,
};
const plate = (offer: Partial<Offer>, slug = "mobile-legends") =>
  render(<FeaturedPlate offer={{ ...base, ...offer }} slug={slug} />).container;
const end = (label: string) => ({ rank: label.toLowerCase(), label });

it("draws a package's published rank route, not its title (AF2)", () => {
  const view = plate({
    target: "package",
    title: "Season start special",
    rank_route: { from: end("Legend V"), to: end("Mythic") },
  });
  expect(view.querySelector(".plate-ranks-label")?.textContent).toBe(
    "Legend V → Mythic",
  );
  expect(view.querySelectorAll(".plate-ranks .rank-goal-emblem")).toHaveLength(
    2,
  );
});

it("names the kind for a package without a route, whatever its title says", () => {
  const view = plate({ target: "package", title: "Legend to Mythic" });
  expect(view.querySelector(".plate-ranks")).toBeNull();
  expect(view.textContent).toContain("Boost package");
});

it("draws an account's rank emblem and only a published skin total", () => {
  const counted = plate({
    target: "account",
    title: "Collector",
    account_rank: "Mythical Glory",
    skin_count: 412,
  });
  expect(
    counted.querySelector(".plate-account .rank-goal-emblem"),
  ).not.toBeNull();
  expect(counted.querySelector(".plate-account-count")?.textContent).toBe(
    "412skins",
  );
  const bare = plate({
    target: "account",
    title: "Collector",
    account_rank: "Mythical Glory",
  });
  expect(bare.querySelector(".plate-account-count")).toBeNull();
  expect(
    plate({ target: "account", title: "Mythical Glory 60★ account" })
      .textContent,
  ).toContain("Account");
  expect(
    plate(
      {
        target: "account",
        title: "x",
        account_rank: "Radiant",
      },
      "other-game",
    ).textContent,
  ).toContain("Radiant");
});
