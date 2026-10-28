import { expect, it } from "vitest";
import { orderStatus } from "./model";
import { nextAction, orderDestination } from "./presentation";
it("keeps shop staff failure distinct from the payment-compatible order state", () => {
  const order = {
    id: "shop-one",
    kind: "shop",
    state: "on_hold",
    shop_resolution: "failed",
  } as const;
  expect(orderStatus(order)).toBe("Delivery failed");
  expect(nextAction(order)).toBe(
    "Review the delivery decision and contact support",
  );
  expect(orderDestination(order)).toBe("/orders/shop-one?section=delivery");
});
it("keeps an unresolved ordinary hold open and directs it to help", () => {
  const order = { id: "shop-one", kind: "shop", state: "on_hold" } as const;
  expect(orderStatus(order)).toBe("on hold");
  expect(nextAction(order)).toBe("Review the hold and contact support");
  expect(orderDestination(order)).toBe("/orders/shop-one?section=help");
});
it("shows staff-managed delivery without labeling it failed", () => {
  const order = {
    id: "shop-one",
    kind: "shop",
    state: "in_progress",
    shop_resolution: "processing",
  } as const;
  expect(orderStatus(order)).toBe("Staff managing delivery");
  expect(nextAction(order)).toBe("Follow staff delivery");
});
