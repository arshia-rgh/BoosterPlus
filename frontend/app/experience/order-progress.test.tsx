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

it("names each step and its state for the order moment (I-5)", () => {
  render(<OrderSteps current={2} />);
  const items = screen.getAllByRole("listitem");
  expect(
    items.map(
      (item) => `${item.dataset.step ?? ""}=${item.dataset.state ?? ""}`,
    ),
  ).toEqual(["ordered=done", "paid=done", "in-progress=current", "done=todo"]);
  // Every step holds its own jade segment; a reached finished step holds a
  // still check, a current "In progress" doesn't, and a step not reached has
  // none.
  for (const item of items)
    expect(item.querySelector(".order-step-fill")).not.toBeNull();
  expect(
    items.map((item) => !!item.querySelector(".order-step-check")),
  ).toEqual([true, true, false, false]);
});

it("names a custom request's steps for the order moment", () => {
  render(<OrderSteps current={3} custom />);
  expect(
    screen.getAllByRole("listitem").map((item) => item.dataset.step),
  ).toEqual(["requested", "price-accepted", "paid", "done"]);
});

// Round 12 (L2): a completed boost read "Ordered ✓, Paid ✓, In progress,
// Done ✓". Every step before the current one is checked, and the checks
// never run ahead of the order's real state.
const checks = (step: number | null, custom = false) => {
  if (step === null) return null;
  const view = render(<OrderSteps current={step} custom={custom} />);
  const marks = Array.from(view.container.querySelectorAll("li")).map(
    (item) => !!item.querySelector(".order-step-check"),
  );
  view.unmount();
  return marks;
};
it.each([
  ["unpaid", detail("awaiting_payment", "unpaid"), [true, false, false, false]],
  ["paid", detail("queued", "settled"), [true, true, false, false]],
  ["in progress", detail("in_progress", "settled"), [true, true, false, false]],
  ["on hold", detail("on_hold", "settled"), [true, true, false, false]],
  ["done", detail("completed", "settled"), [true, true, true, true]],
  [
    "done, then refunded",
    detail("completed", "refunded"),
    [true, true, true, true],
  ],
  ["cancelled", detail("cancelled", "unpaid"), null],
  ["cancelled and refunded", detail("cancelled", "refunded"), null],
] as const)("checks a package's steps when %s", (_name, order, expected) => {
  expect(checks(orderStep(order))).toEqual(expected);
});
it.each([
  [
    "requested",
    detail("quoted", undefined, "custom"),
    [true, false, false, false],
  ],
  [
    "priced",
    detail("awaiting_payment", "unpaid", "custom"),
    [true, true, false, false],
  ],
  [
    "paid",
    detail("in_progress", "settled", "custom"),
    [true, true, true, false],
  ],
  ["done", detail("completed", "settled", "custom"), [true, true, true, true]],
  ["cancelled", detail("cancelled", "refunded", "custom"), null],
] as const)(
  "checks a custom request's steps when %s",
  (_name, order, expected) => {
    expect(checks(orderStep(order), true)).toEqual(expected);
  },
);
it("checks In progress once the work is finished, never while it runs", () => {
  const view = render(<OrderSteps current={3} />);
  const progress = view.container.querySelector<HTMLElement>(
    '[data-step="in-progress"]',
  );
  expect(progress?.dataset.state).toBe("done");
  expect(progress?.querySelector(".order-step-check")).not.toBeNull();
});
