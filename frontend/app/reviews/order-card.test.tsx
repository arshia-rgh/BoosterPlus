import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import OrderReviewCard from "./order-card";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
const form = vi.hoisted(() => ({ loads: 0 }));
vi.mock("./form", () => {
  form.loads++;
  return {};
});

function show(state: string, value: object, hash = "") {
  vi.mocked(useResource).mockReturnValue({
    data: { order_id: "order", policy: {}, review: null, ...value },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={[`/orders/order/help${hash}`]}>
      <OrderReviewCard orderID="order" state={state} anchored />
    </MemoryRouter>,
  );
}

it("opens the first review only from a completed order that can be reviewed", () => {
  show("completed", { eligible: true });
  expect(screen.getByRole("link", { name: "Write a review" })).toHaveAttribute(
    "href",
    "/reviews/new?order=order",
  );
});
it("says when a review is possible, without a link, before completion", () => {
  show("in_progress", { eligible: false });
  expect(
    screen.getByText(
      "You can write a review once this order is paid and complete.",
    ),
  ).toBeVisible();
  expect(screen.queryByRole("link")).toBeNull();
});
it("promises nothing where the product or the game takes no reviews", () => {
  show("in_progress", { eligible: false, policy: null });
  expect(screen.queryByRole("heading")).toBeNull();
});
it.each(["completed", "cancelled", "rejected", "expired"])(
  "invites nobody to review a %s order that takes no review",
  (state) => {
    show(state, { eligible: false });
    expect(screen.queryByRole("heading")).toBeNull();
  },
);
it.each([
  ["completed", true, "pending", "In review"],
  ["completed", true, "hidden", "Changes requested"],
  ["completed", false, "rejected", "Not published"],
  // Staff can cancel a finished order; its review may still be public.
  ["cancelled", false, "published", "Published"],
])(
  "opens the review a %s order has (editable: %s, %s) as %s",
  (state, eligible, review, label) => {
    show(state, {
      eligible,
      review: {
        review: {
          id: "review",
          state: review,
          rating: 4,
          created_at: "2026-11-01T12:00:00Z",
        },
      },
    });
    const card = screen.getByRole("region", { name: "Your purchase review" });
    expect(card).toHaveAttribute("id", "purchase-review");
    expect(card).toHaveTextContent(label);
    expect(card).toHaveTextContent("4 out of 5");
    expect(card).toHaveTextContent(/Sent .*Nov/);
    expect(screen.getByRole("link", { name: "Open review" })).toHaveAttribute(
      "href",
      "/reviews/review",
    );
  },
);

it("takes the focus only when the address names it", () => {
  show("completed", { eligible: true });
  expect(document.body).toHaveFocus();
  cleanup();
  show("completed", { eligible: true }, "#purchase-review");
  expect(
    screen.getByRole("region", { name: "Review this purchase" }),
  ).toHaveFocus();
});

it("reads again when the order on screen is completed", () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: { order_id: "order", policy: {}, review: null, eligible: false },
    loading: false,
    error: null,
    reload,
  });
  const at = (state: string) => (
    <MemoryRouter>
      <OrderReviewCard orderID="order" state={state} anchored />
    </MemoryRouter>
  );
  const { rerender } = render(at("in_progress"));
  rerender(at("in_progress"));
  expect(reload).not.toHaveBeenCalled();
  rerender(at("completed"));
  expect(reload).toHaveBeenCalledOnce();
});

it("names its order to the review page and starts loading its form", async () => {
  const Arrived = () => <output>{JSON.stringify(useLocation().state)}</output>;
  vi.mocked(useResource).mockReturnValue({
    data: {
      order_id: "order",
      policy: {},
      eligible: true,
      review: {
        review: {
          id: "review",
          state: "pending",
          rating: 4,
          created_at: "2026-11-01T12:00:00Z",
        },
      },
    },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <OrderReviewCard orderID="order" state="completed" anchored />
      <Arrived />
    </MemoryRouter>,
  );
  // A load that began with the page would only count once it settles.
  await act(() => vi.dynamicImportSettled());
  expect(form.loads).toBe(0);
  fireEvent.click(screen.getByRole("link", { name: "Open review" }));
  expect(screen.getByRole("status")).toHaveTextContent(
    '{"reviewOrder":"order"}',
  );
  await waitFor(() => {
    expect(form.loads).toBe(1);
  });
});
