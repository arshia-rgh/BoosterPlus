import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import type { SharedField } from "./model";
import { goalLine, OrderDetailsCard } from "./order-details-card";

const field = (
  key: string,
  group: SharedField["group"],
  display: string,
  type = "short_text",
): SharedField => ({
  key,
  label: key.replaceAll("_", " "),
  value: "",
  display,
  type,
  group,
});

it("composes the goal from ranks, keeping stars with their own rank", () => {
  expect(
    goalLine([
      field("from", "goal", "Epic III", "rank"),
      field("from_stars", "goal", "2 stars", "integer"),
      field("to", "goal", "Legend V", "rank"),
    ]),
  ).toBe("Epic III, 2 stars → Legend V");
  expect(
    goalLine([
      field("from", "goal", "40", "integer"),
      field("to", "goal", "60", "integer"),
    ]),
  ).toBe("40 → 60");
});

it("groups answers, hides empty rows and never shows a raw value", () => {
  render(
    <OrderDetailsCard
      caption="Your booster sees these details."
      shared={[
        field("from", "goal", "Epic III", "rank"),
        field("to", "goal", "Legend V", "rank"),
        field("mlbb_user_id", "player", "123456"),
        field("zone_id", "player", "2001"),
        field("server", "player", "Europe"),
        field("stream", "options", "Yes", "boolean"),
        field("unanswered", "options", ""),
        field("notes", "notes", "Evenings\nonly", "long_text"),
      ]}
    />,
  );
  const card = screen.getByRole("region", { name: "Order details" });
  // Card #713: h2 under the record's h1, groups h3; both keep their look (D2).
  const title = within(card).getByRole("heading", { level: 2 });
  expect(title).toHaveTextContent("Order details");
  expect(title).toHaveClass("section-heading");
  expect(within(card).queryAllByRole("heading", { level: 4 })).toEqual([]);
  expect(screen.getByText("Your booster sees these details.")).toBeVisible();
  expect(screen.getByText("Epic III → Legend V")).toBeVisible();
  const headings = within(card)
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
  expect(headings).toEqual([
    "The goal",
    "Player",
    "Options and add-ons",
    "Customer's notes",
  ]);
  // MLBB User ID and Zone ID lead the Player group; the server orders them.
  expect(
    within(card)
      .getAllByRole("term")
      .map((term) => term.textContent),
  ).toEqual(["mlbb user id", "zone id", "server", "stream"]);
  expect(screen.queryByText("unanswered")).not.toBeInTheDocument();
  expect(screen.getByText(/Evenings/)).toHaveClass("preserve-lines");
  expect(card).not.toHaveTextContent(/option_\d/);
});

it("renders nothing when nothing was answered", () => {
  const { container } = render(
    <OrderDetailsCard shared={[field("a", "options", "")]} />,
  );
  expect(container).toBeEmptyDOMElement();
});
