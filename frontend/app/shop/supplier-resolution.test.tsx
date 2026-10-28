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
      Select published delivery proof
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
it("keeps manual purchasing and completion unavailable until the server permits them", () => {
  mount({
    ...initial(),
    can_claim_manual: false,
    can_fail: false,
    blocked: "delivery_uncertain",
  });
  expect(screen.getByText(/Delivery must be checked/)).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
it("distinguishes an explicit failure decision from cancelling an uncertain delivery", () => {
  mount({
    ...initial(),
    can_claim_manual: false,
    blocked: "delivery_outcome_unconfirmed",
  });
  expect(screen.getByText(/Do not buy a replacement/)).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Take over delivery" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Mark order failed" }));
  expect(
    screen.getByText(
      /does not issue a refund or cancel a delivery already in progress/,
    ),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});
it.each(["customer", "booster"])(
  "does not expose staff actions to %s",
  (role) => {
    const { container } = mount(initial(), role);
    expect(container.textContent).toBe("");
    expect(post).not.toHaveBeenCalled();
  },
);
it("requires a reason and focuses its inline field before failing an order", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Mark order failed" }));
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
  expect(screen.getByText(/This does not issue a refund/)).toBeVisible();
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
  fireEvent.change(screen.getByLabelText("Delivery note"), {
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
  fireEvent.change(screen.getByLabelText("Delivery note"), {
    target: { value: "The full order is delivered; proof is attached." },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Select published delivery proof" }),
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
