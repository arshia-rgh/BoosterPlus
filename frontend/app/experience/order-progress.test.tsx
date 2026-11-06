import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { OrderSteps, orderStep } from "./order-progress";
import { states, type Detail } from "../orders/model";
// These are the only fields read by the presentation component.
const detail = (state: Detail["order"]["state"], payment?: string) =>
  ({
    order: { state },
    ...(payment ? { contract: { payment_state: payment } } : {}),
  }) as Detail;
for (const state of states) {
  it(`places ${state} without an invented payment state`, () => {
    const step = orderStep(detail(state));
    if (["rejected", "cancelled", "expired"].includes(state))
      expect(step).toBeNull();
    else if (state === "completed") expect(step).toBe(3);
    else expect(step).toBe(0);
  });
}
it("keeps unpaid agreement progress before paid work", () => {
  expect(orderStep(detail("awaiting_payment", "unpaid"))).toBe(1);
  expect(orderStep(detail("queued", "settled"))).toBe(2);
});
it("ends a failed shop delivery early", () => {
  expect(
    orderStep({
      order: { state: "in_progress", kind: "shop", shop_resolution: "failed" },
    } as Detail),
  ).toBeNull();
});
it("marks the current step in plain words", () => {
  const view = render(<OrderSteps current={2} />);
  expect(
    view.container.querySelector('[aria-current="step"]'),
  ).toHaveTextContent("Paid");
  expect(screen.getByRole("list", { name: "Order steps" })).toBeVisible();
});
