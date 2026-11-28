import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { SellerRequestReview } from "./seller-requests";
import { requestID, sellerRequest } from "./test-data";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
});
function open(request = sellerRequest()) {
  vi.mocked(get).mockResolvedValue(request);
  const router = createMemoryRouter(
    [
      {
        path: "/admin/discounts/requests/:id",
        element: <SellerRequestReview />,
      },
    ],
    { initialEntries: [`/admin/discounts/requests/${requestID}`] },
  );
  render(<RouterProvider router={router} />);
}

it("shows exact now and if-approved figures and approves with recent verification", async () => {
  vi.mocked(post).mockResolvedValue(
    sellerRequest({ state: "approved", view: "live", version: 2 }),
  );
  open();
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Mythical Glory · 132 heroes",
    }),
  ).toBeVisible();
  expect(screen.getByText("Waiting for review")).toBeVisible();
  const figures = screen.getByRole("table");
  const buyer = within(figures).getByRole("row", { name: /Buyer pays/ });
  expect(buyer).toHaveTextContent("USD 210.00");
  expect(buyer).toHaveTextContent("USD 189.00");
  expect(buyer).toHaveTextContent("−USD 21.00");
  expect(figures).toHaveTextContent("162.000000");
  expect(figures).toHaveTextContent("PLAYORA commission");
  const customers = screen.getByRole("complementary", {
    name: "Buyer preview",
  });
  expect(customers).toHaveTextContent(/Discounted price,? USD 189\.00/);
  expect(customers).toHaveTextContent("Original price USD 210.00");
  expect(customers).toHaveTextContent("10% off");
  expect(screen.getByRole("link", { name: "Open listing" })).toHaveAttribute(
    "href",
    expect.stringContaining("/admin/accounts/"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Approve discount" }));
  expect(
    await screen.findByText("Discount approved. The listing price is updated."),
  ).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    `/admin/seller-discounts/${requestID}/approve`,
    { version: 1, note: "" },
    expect.anything(),
  );
  expect(
    screen.queryByRole("button", { name: "Approve discount" }),
  ).not.toBeInTheDocument();
});

it("requires a reason to reject and keeps Reject available while reserved", async () => {
  vi.mocked(post).mockResolvedValue(
    sellerRequest({
      state: "rejected",
      view: "rejected",
      decision_note: "Price is already low.",
    }),
  );
  open(sellerRequest({ view: "on_hold", reservation_state: "reserved" }));
  const approve = await screen.findByRole("button", {
    name: "Approve discount",
  });
  expect(approve).toBeDisabled();
  expect(approve.closest("[data-edit-entry]")).not.toBeNull();
  expect(screen.getByRole("note")).toHaveAttribute("data-phone-only");
  expect(approve).toHaveAccessibleDescription(
    "A buyer has reserved this account. Approval is available when the reservation ends; its review time is paused.",
  );
  const reject = screen.getByRole("button", { name: "Reject" });
  expect(reject.closest("[data-edit-entry]")).not.toBeNull();
  fireEvent.click(reject);
  const reason = screen.getByLabelText("Reason for the seller");
  expect(reason.closest("[data-edit-entry]")).not.toBeNull();
  expect(
    screen
      .getByRole("button", { name: "Reject request" })
      .closest("[data-edit-entry]"),
  ).not.toBeNull();
  expect(reason).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Reject request" }));
  expect(screen.getByText("Add a reason for the seller.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(reason, { target: { value: "  Price is already low.  " } });
  fireEvent.click(screen.getByRole("button", { name: "Reject request" }));
  const savedReason = await screen.findByText(
    "Reason for the seller: “Price is already low.”",
  );
  expect(savedReason).toBeVisible();
  expect(savedReason.closest("[data-edit-entry]")).toBeNull();
  expect(screen.queryByRole("note")).toBeNull();
  expect(post).toHaveBeenCalledWith(
    `/admin/seller-discounts/${requestID}/reject`,
    { version: 1, note: "Price is already low." },
    expect.anything(),
  );
});

it("explains a changed request and shows closed requests without actions", async () => {
  const conflict = new APIError("changed");
  conflict.status = 409;
  vi.mocked(post).mockRejectedValue(conflict);
  open();
  fireEvent.click(
    await screen.findByRole("button", { name: "Approve discount" }),
  );
  expect(
    await screen.findByText(
      "This request changed since you opened it. It may have been reserved, sold or withdrawn.",
    ),
  ).toBeVisible();
  vi.mocked(get).mockResolvedValue(
    sellerRequest({ state: "closed", view: "closed" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Reload request" }));
  expect(
    await screen.findByText("This request is closed. No action is needed."),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Reject" })).toBeNull();
});

it("separates original, current and proposed amounts on replacement requests", async () => {
  const original = sellerRequest();
  open(
    sellerRequest({
      figures: {
        ...original.figures,
        current: {
          ...original.figures.now,
          buyer_total_minor: "19950",
          base_minor: "19000",
          seller_fee_minor: "1900",
          net_minor: "17100",
          net_amount: "171.000000",
        },
      },
    }),
  );
  const table = await screen.findByRole("table");
  expect(
    within(table).getByRole("columnheader", { name: "Original agreement" }),
  ).toBeVisible();
  expect(
    within(table).getByRole("columnheader", { name: "Current" }),
  ).toBeVisible();
  expect(
    within(table).getByRole("row", { name: /Buyer pays/ }),
  ).toHaveTextContent("USD 210.00USD 199.50USD 189.00");
  expect(
    within(table).queryByRole("columnheader", { name: "Change from original" }),
  ).toBeNull();
  fireEvent.click(screen.getByText("Seller consent", { exact: true }));
  expect(screen.getByText(original.figures.consent_text)).toBeVisible();
  expect(screen.queryByText(/payout immediately/)).toBeNull();
});
