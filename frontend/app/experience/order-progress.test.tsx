import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { OrderSteps, orderStep } from "./order-progress";
import { states, type Detail } from "../orders/model";
// These are the only fields read by the presentation component.
const detail = (
  state: Detail["order"]["state"],
  payment?: string,
  kind: Detail["order"]["kind"] = "package",
) =>
  ({
    order: { state, kind },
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
it("keeps a package on Ordered until it is paid, then follows the work", () => {
  expect(orderStep(detail("awaiting_payment", "unpaid"))).toBe(0);
  expect(orderStep(detail("queued", "settled"))).toBe(1);
  expect(orderStep(detail("in_progress", "settled"))).toBe(2);
  expect(orderStep(detail("on_hold", "settled"))).toBe(2);
});
it("gives a custom request an accepted-price step before payment", () => {
  expect(orderStep(detail("quoted", undefined, "custom"))).toBe(0);
  expect(orderStep(detail("awaiting_payment", "unpaid", "custom"))).toBe(1);
  expect(orderStep(detail("queued", "settled", "custom"))).toBe(2);
  expect(orderStep(detail("in_progress", "settled", "custom"))).toBe(2);
  expect(orderStep(detail("completed", "settled", "custom"))).toBe(3);
});
it("ends a failed shop delivery early", () => {
  expect(
    orderStep({
      order: { state: "in_progress", kind: "shop", shop_resolution: "failed" },
    } as Detail),
  ).toBeNull();
});
it("marks the current step in plain words", () => {
  const view = render(<OrderSteps current={1} />);
  expect(
    view.container.querySelector('[aria-current="step"]'),
  ).toHaveTextContent("Paid");
  expect(screen.getByRole("list", { name: "Order steps" })).toHaveTextContent(
    "OrderedPaidIn progressDone",
  );
});
it("names a custom request's steps, with no agreement to review", () => {
  render(<OrderSteps current={1} custom />);
  const list = screen.getByRole("list", { name: "Order steps" });
  expect(list).toHaveTextContent("RequestedPrice acceptedPaidDone");
  expect(list).not.toHaveTextContent(/agreement/i);
  expect(list.querySelector('[aria-current="step"]')).toHaveTextContent(
    "Price accepted",
  );
});

it("retains the current progress step when its language changes", async () => {
  const resources = await loadResources("ar", ["experience"]);
  const view = (locale: "en" | "ar") => (
    <I18nProvider locale={locale} resources={resources}>
      <OrderSteps current={2} />
    </I18nProvider>
  );
  const { container, rerender } = render(view("en"));
  const step = container.querySelector('[aria-current="step"]');
  rerender(view("ar"));
  expect(container.querySelector('[aria-current="step"]')).toBe(step);
  expect(step).not.toHaveTextContent("In progress");
});
