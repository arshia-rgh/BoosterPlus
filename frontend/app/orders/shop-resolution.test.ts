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
it("shows processing without exposing the fulfillment operator", () => {
  const order = {
    id: "shop-one",
    kind: "shop",
    state: "in_progress",
    shop_resolution: "processing",
  } as const;
  expect(orderStatus(order)).toBe("Delivery processing");
  expect(nextAction(order)).toBe("Follow delivery");
});
it("shows the same success for manually and automatically completed shop orders", () => {
  const automatic = { id: "shop", kind: "shop", state: "completed" } as const;
  const manual = { ...automatic, shop_resolution: "completed" } as const;
  expect(orderStatus(manual)).toBe(orderStatus(automatic));
  expect(nextAction(manual)).toBe(nextAction(automatic));
  expect(orderDestination(manual)).toBe(orderDestination(automatic));
});
