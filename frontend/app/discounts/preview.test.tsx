import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PreviewPanel } from "./preview";
import { preview, shopView } from "./test-data";

it.each([
  ["100", true],
  ["101", false],
] as const)(
  "distinguishes a limited price of %s from no reduction",
  (withMinor, saving) => {
    render(
      <PreviewPanel
        state={{
          kind: "ready",
          more: false,
          data: preview({
            overlaps: [],
            counts: {
              boost: 0,
              shop: 1,
              accounts: 0,
              by_outcome: { limited: 1 },
            },
            items: [
              {
                ...shopView,
                amount_minor: "101",
                with_minor: withMinor,
                percent_off: 0,
                outcome: "limited",
                floor_reason: "minimum_total",
              },
            ],
          }),
        }}
        more={vi.fn()}
        retry={vi.fn()}
      />,
    );
    if (saving) {
      expect(screen.getByText("<1% off")).toBeVisible();
      expect(screen.queryByText("No reduction")).toBeNull();
      expect(
        screen.queryByText("This discount does not lower any price right now."),
      ).toBeNull();
    } else {
      expect(screen.getByText("No reduction")).toBeVisible();
      expect(
        screen.getByText("This discount does not lower any price right now."),
      ).toBeVisible();
      expect(screen.queryByText("<1% off")).toBeNull();
    }
  },
);

it.each([
  ["525", true],
  ["1057", false],
] as const)(
  "marks a published price of %s below its known floor for review",
  (amount, review) => {
    render(
      <PreviewPanel
        state={{
          kind: "ready",
          more: false,
          data: preview({
            overlaps: [],
            counts: {
              boost: 0,
              shop: 0,
              accounts: 1,
              by_outcome: { limited: 1 },
            },
            items: [
              {
                ...shopView,
                title: "Bought-first account",
                amount_minor: amount,
                with_minor: amount,
                floor_minor: "1057",
                outcome: "limited",
                percent_off: 0,
                floor_reason: "purchase_cost",
              },
            ],
          }),
        }}
        more={vi.fn()}
        retry={vi.fn()}
      />,
    );
    const row = screen.getByRole("row", { name: /Bought-first account/ });
    if (review) {
      expect(within(row).getByText("Price review required")).toBeVisible();
      expect(within(row).getAllByText("USD 5.25")).toHaveLength(1);
      expect(within(row).queryByText("No reduction")).toBeNull();
    } else {
      expect(within(row).queryByText("Price review required")).toBeNull();
      expect(within(row).getByText("No reduction")).toBeVisible();
      expect(within(row).getAllByText("USD 10.57")).toHaveLength(2);
    }
  },
);

it("shows a one-cent shop total without claiming a USD1 minimum", () => {
  render(
    <PreviewPanel
      state={{
        kind: "ready",
        more: false,
        data: preview({
          overlaps: [],
          counts: {
            boost: 0,
            shop: 1,
            accounts: 0,
            by_outcome: { limited: 1 },
          },
          items: [
            {
              ...shopView,
              amount_minor: "1",
              with_minor: "1",
              floor_minor: "1",
              outcome: "limited",
              percent_off: 0,
              floor_reason: "minimum_total",
            },
          ],
        }),
      }}
      more={vi.fn()}
      retry={vi.fn()}
    />,
  );
  expect(screen.queryByText("Price review required")).toBeNull();
  expect(screen.getByText("No reduction")).toBeVisible();
  expect(screen.getAllByText("USD 0.01")).toHaveLength(2);
  expect(screen.getByText("Minimum payable amount")).toBeVisible();
  expect(screen.queryByText("USD 1.00 minimum")).not.toBeInTheDocument();
});
