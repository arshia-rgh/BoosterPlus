import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuthorizedIdentity } from "../identity/frame";
import { APIError, post, type Session } from "../identity/api";
import { fixtureSession } from "../../tests/fixtures/seller-offer/data";
import { SupplierResolution, resolutionSchema } from "./supplier-resolution";
import type { z } from "../validation";
import "../../tests/dialog";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("./delivery-evidence", () => ({
  EvidenceChoice: ({ choose }: { choose: (id: string) => void }) => (
    <button
      type="button"
      onClick={() => {
        choose("proof-for-this-order");
      }}
    >
      Select internal delivery proof
    </button>
  ),
}));
const refresh = vi.fn(),
  notice = vi.fn();
const initial = (): z.infer<typeof resolutionSchema> => ({
  state: "",
  version: 0,
  order_version: 6,
  can_claim_manual: true,
  can_complete: false,
  can_fail: true,
  blocked: "",
  proof_message_id: "",
  note: "",
  customer_message: "",
  uncertain_outcome: false,
  wallet_refund: {
    user_id: "customer-one",
    remaining_minor: "1234",
    remaining_cash_minor: "734",
    remaining_promo_minor: "500",
    credited_minor: "0",
    review_token: "current-source-review",
  },
});
function mount(value = initial(), role = "administrator") {
  const session = {
    ...fixtureSession,
    portal: "admin",
    mfa_required: false,
    user: { ...fixtureSession.user, role },
  } as Session;
  return render(
    <MemoryRouter>
      <AuthorizedIdentity value={{ session, refresh: async () => {} }}>
        <SupplierResolution
          orderID="order-one"
          version={4}
          value={value}
          disabled={false}
          refresh={refresh}
          notice={notice}
        />
      </AuthorizedIdentity>
    </MemoryRouter>,
  );
}
beforeEach(() => {
  vi.mocked(post).mockResolvedValue({ accepted: true });
});
afterEach(() => vi.clearAllMocks());
it("offers no actions when the server permits none", () => {
  mount({
    ...initial(),
    can_claim_manual: false,
    can_fail: false,
    blocked: "checking",
  });
  expect(screen.getByText(/A supplier status check is running/)).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
it("requires acknowledging duplicate risk before failing an uncertain order", async () => {
  mount({
    ...initial(),
    can_claim_manual: false,
    uncertain_outcome: true,
  });
  expect(
    screen.queryByRole("button", { name: "Take over delivery" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Mark order failed" }));
  expect(
    screen.getByLabelText(/Refund the remaining paid amount/),
  ).not.toBeChecked();
  fireEvent.change(screen.getByLabelText("Reason shown to the customer"), {
    target: {
      value: "We couldn’t deliver this item. Open Messages for options.",
    },
  });
  fireEvent.change(screen.getByLabelText("Internal note (staff only)"), {
    target: { value: "Supplier timed out; outcome still unknown." },
  });
  fireEvent.click(
    screen.getByLabelText(
      "I checked that the customer-facing update explains why this action issues no wallet refund",
    ),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm: mark order failed" }),
  );
  await waitFor(() =>
    expect(
      screen.getByLabelText(
        "I understand some or all of this order may still reach the customer",
      ),
    ).toHaveFocus(),
  );
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByLabelText(
      "I understand some or all of this order may still reach the customer",
    ),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm: mark order failed" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({
      action: "fail",
      customer_message:
        "We couldn’t deliver this item. Open Messages for options.",
      note: "Supplier timed out; outcome still unknown.",
      accept_uncertain: true,
      refund: false,
      confirm_delivered: false,
    }),
    expect.anything(),
    "admin",
    expect.any(Function),
  );
});
it.each(["customer", "booster"])(
  "does not expose staff actions to %s",
  (role) => {
    const { container } = mount(initial(), role);
    expect(container.textContent).toBe("");
    expect(post).not.toHaveBeenCalled();
  },
);
it("requires a customer reason and focuses its inline field before failing an order", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Mark order failed" }));
  fireEvent.change(screen.getByLabelText("Internal note (staff only)"), {
    target: { value: "Staff-only context for this failure." },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm: mark order failed" }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Reason shown to the customer")).toHaveFocus(),
  );
  expect(screen.getByLabelText("Reason shown to the customer")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(post).not.toHaveBeenCalled();
  expect(
    screen.getByLabelText(/Refund the remaining paid amount/),
  ).not.toBeChecked();
});
it("takes over once with exact versions and leaves the payment unchanged", async () => {
  let complete: (value: { accepted: true }) => void = () => {};
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Take over delivery" }));
  expect(
    screen.queryByLabelText("Reason shown to the customer"),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Internal note (staff only)"), {
    target: { value: "Our team will arrange this delivery manually." },
  });
  const confirm = screen.getByRole("button", {
    name: "Confirm: take over delivery",
  });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith(
    "/admin/orders/order-one/shop/supplier/resolve",
    expect.objectContaining({
      version: 4,
      order_version: 6,
      action: "claim_manual",
      customer_message: "",
      proof_message_id: "",
    }),
    expect.anything(),
    "admin",
    expect.any(Function),
  );
  expect(vi.mocked(post).mock.calls[0]?.[1]).toHaveProperty(
    "request_id",
    expect.stringMatching(/^[0-9a-f-]{36}$/),
  );
  await act(async () => {
    complete({ accepted: true });
    await Promise.resolve();
  });
  expect(refresh).toHaveBeenCalledOnce();
  expect(notice).toHaveBeenCalledWith(
    "Delivery is now managed by staff. Automated purchasing is stopped for this order.",
  );
});
it("records completion with the selected order proof", async () => {
  mount({
    ...initial(),
    state: "processing",
    version: 1,
    can_claim_manual: false,
    can_complete: true,
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Record completed delivery" }),
  );
  fireEvent.change(screen.getByLabelText("Internal note (staff only)"), {
    target: { value: "The full order is delivered; proof is attached." },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Select internal delivery proof" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm: record completed delivery" }),
  );
  await waitFor(() =>
    expect(
      screen.getByLabelText("I confirmed the customer received the full order"),
    ).toHaveFocus(),
  );
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByLabelText("I confirmed the customer received the full order"),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm: record completed delivery" }),
  );
  await waitFor(() => {
    expect(refresh).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({
      action: "complete",
      confirm_delivered: true,
      proof_message_id: "proof-for-this-order",
    }),
    expect.anything(),
    "admin",
    expect.any(Function),
  );
});
it("locks an uncertain update instead of encouraging another action", async () => {
  vi.mocked(post).mockRejectedValue(new Error("Connection lost"));
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Mark order failed" }));
  fireEvent.change(screen.getByLabelText("Reason shown to the customer"), {
    target: { value: "The account is not eligible for this product." },
  });
  fireEvent.change(screen.getByLabelText("Internal note (staff only)"), {
    target: { value: "Region rejected by the supplier." },
  });
  fireEvent.click(
    screen.getByLabelText(
      "I checked that the customer-facing update explains why this action issues no wallet refund",
    ),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm: mark order failed" }),
  );
  await screen.findByText(/Couldn’t confirm the update/);
  expect(
    screen.getByRole("button", { name: "Confirm: mark order failed" }),
  ).toBeDisabled();
  expect(post).toHaveBeenCalledOnce();
});
it("preserves the reason after cancelled staff verification", async () => {
  const error = new APIError("Verification cancelled. No update was sent.");
  error.code = "verification_cancelled";
  vi.mocked(post).mockRejectedValue(error);
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Mark order failed" }));
  fireEvent.change(screen.getByLabelText("Reason shown to the customer"), {
    target: { value: "The account is not eligible for this product." },
  });
  fireEvent.change(screen.getByLabelText("Internal note (staff only)"), {
    target: { value: "Region rejected by the supplier." },
  });
  fireEvent.click(
    screen.getByLabelText(
      "I checked that the customer-facing update explains why this action issues no wallet refund",
    ),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm: mark order failed" }),
  );
  await screen.findByText(error.message);
  expect(screen.getByLabelText("Reason shown to the customer")).toHaveValue(
    "The account is not eligible for this product.",
  );
  expect(
    screen.getByRole("button", { name: "Confirm: mark order failed" }),
  ).toBeEnabled();
});
it("shows staff the internal note and exactly what the customer sees", () => {
  mount({
    ...initial(),
    state: "failed",
    version: 2,
    can_claim_manual: false,
    can_fail: false,
    blocked: "already_resolved",
    note: "Supplier refused REGION_RESTRICTED.",
    customer_message: "This item can’t be delivered to your account’s region.",
  });
  expect(
    screen.getByText(/Supplier refused REGION_RESTRICTED/),
  ).not.toBeVisible();
  fireEvent.click(screen.getByText("Internal decision note"));
  expect(screen.getByText(/Supplier refused REGION_RESTRICTED/)).toBeVisible();
  expect(
    screen.getByText(/This item can’t be delivered to your account’s region/),
  ).toBeVisible();
});

it("requires and renews the no-refund explanation review when the public reason changes", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Mark order failed" }));
  expect(
    screen.getByRole("checkbox", { name: /Refund the remaining paid amount/ }),
  ).not.toBeChecked();
  expect(
    screen.getByText(
      /If you select the refund, it will restore USD 7.34 cash and USD 5.00 spending credit/,
    ),
  ).toBeVisible();
  const reason = screen.getByLabelText("Reason shown to the customer");
  fireEvent.change(reason, {
    target: {
      value:
        "The item could not be delivered. The refund decision is still under review.",
    },
  });
  fireEvent.change(screen.getByLabelText("Internal note (staff only)"), {
    target: { value: "Recorded evidence requires an additional review." },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm: mark order failed" }),
  );
  const check = screen.getByLabelText(
    "I checked that the customer-facing update explains why this action issues no wallet refund",
  );
  await waitFor(() => expect(check).toHaveFocus());
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(check);
  fireEvent.change(reason, {
    target: { value: "Changed customer-facing explanation of this decision." },
  });
  expect(check).not.toBeChecked();
  fireEvent.click(check);
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm: mark order failed" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
});

it("opens takeover as a focused review, preserves its note on close and exposes no completion without eligibility", () => {
  mount();
  const trigger = screen.getByRole("button", { name: "Take over delivery" });
  trigger.focus();
  fireEvent.click(trigger);
  expect(
    screen.getByRole("dialog", { name: "Take over delivery" }),
  ).toBeVisible();
  expect(
    screen.getByText(
      /No new supplier order is submitted and the customer is not charged again/,
    ),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Record completed delivery" }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Internal note (staff only)"), {
    target: { value: "Keep this takeover draft for review." },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Close Take over delivery" }),
  );
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  expect(screen.getByLabelText("Internal note (staff only)")).toHaveValue(
    "Keep this takeover draft for review.",
  );
  expect(post).not.toHaveBeenCalled();
});
