import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import ShopOutcome from "./shop-outcome";

type Order = Parameters<typeof ShopOutcome>[0]["order"];

it.each([
  ["failed", null, "Delivery failed"],
  [
    "completed",
    {
      status: "full",
      refunded_minor: "500",
      cash_minor: "500",
      promo_minor: "0",
    },
    "Wallet refund",
  ],
])(
  "titles the %s outcome at h2 under the record's h1 (card #713)",
  (resolution, refund, heading) => {
    const order = {
      id: "order-1",
      kind: "shop",
      shop_resolution: resolution,
      shop_failure_reason: "",
      shop_refund: refund,
    } as unknown as Order;
    render(
      <MemoryRouter>
        <ShopOutcome order={order} />
      </MemoryRouter>,
    );
    const outcome = screen.getByRole("region", {
      name: "Delivery and refund outcome",
    });
    const title = within(outcome).getByRole("heading", { level: 2 });
    expect(title).toHaveTextContent(heading);
    // D2: an h2 that keeps the h3 look.
    expect(title).toHaveClass("section-heading");
  },
);
