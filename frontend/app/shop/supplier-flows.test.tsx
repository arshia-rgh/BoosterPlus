import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { SupplierPurchase } from "./supplier-purchase";
import {
  SupplierDelivery,
  safeRobloxURL,
  safeRedemptionURL,
  safeVerificationURL,
} from "./supplier-delivery";
import {
  customerSession,
  supplierDelivery,
  supplierProduct,
} from "../../tests/fixtures/supplier-shop/data";
import { anotherPersonSignedIn } from "../../tests/another-person";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
let product = supplierProduct("account"),
  delivery = supplierDelivery();
let session = customerSession;
let update = () => {};
const reload = vi.fn();
function mount(kind: "purchase" | "delivery" = "purchase", admin = false) {
  function View() {
    const [, force] = useState(0);
    update = () => {
      force((v) => v + 1);
    };
    return kind === "purchase" ? (
      <SupplierPurchase
        product={product}
        unavailable={false}
        crumbs={null}
        problem={null}
        startNew={() => {}}
      />
    ) : (
      <SupplierDelivery data={delivery} admin={admin} refresh={reload} />
    );
  }
  const router = createMemoryRouter(
    [
      { path: "/games/:slug/shop/:id", element: <View /> },
      { path: "/orders/:id/:section?", element: <h1>Payment destination</h1> },
      { path: "/terms", element: <h1>Terms destination</h1> },
    ],
    { initialEntries: ["/games/example/shop/synthetic-product"] },
  );
  return { ...render(<RouterProvider router={router} />), router };
}
const quote = () => ({
  id: "synthetic-quote",
  product_id: product.id,
  release_id: product.release_id,
  quantity: "0.5",
  amount_minor: "575",
  currency: "USD",
  expires_at: new Date(Date.now() + 60000).toISOString(),
  testing: true,
});
/** Options → Delivery (the canvas step order). */
function toDelivery() {
  const next = screen.queryByRole("button", { name: "Continue" });
  if (next) fireEvent.click(next);
}
async function review() {
  toDelivery();
  fireEvent.change(screen.getByLabelText("Player ID"), {
    target: { value: "private-player" },
  });
  fireEvent.change(screen.getByLabelText("Server"), {
    target: { value: "eu" },
  });
  fireEvent.change(screen.getByLabelText("Game password"), {
    target: { value: "private-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review order" }));
  await screen.findByRole("heading", { name: "Review your purchase" });
}
beforeEach(() => {
  product = supplierProduct("account");
  delivery = supplierDelivery();
  session = structuredClone(customerSession);
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/shop/supplier")
      ? {
          version: 1,
          state: "pending",
          connection: "nexus-sandbox",
          disposition: "unknown",
          attention: {
            needed: false,
            classification: "in_progress",
            explanation:
              "The supplier accepted the order and is processing it.",
            customer_status: "processing",
            create_claimed: true,
            outcome_known: true,
            duplicate_risk: false,
            updated_at: "2026-10-30T08:00:00Z",
          },
          error_code: "",
          issue: "",
          attempts: [],
          next_before: 0,
        }
      : session,
    error: null,
    loading: false,
    reload,
  }));
  vi.mocked(post).mockResolvedValue(quote());
  // A refused confirmation looks for a saved order first (#858): none here.
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path === "/auth/session" ? customerSession : { order_id: "" },
    ),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});
it("validates required inputs, retires corrected errors, and keeps private values out of the quote", async () => {
  mount();
  toDelivery();
  fireEvent.click(screen.getByRole("button", { name: "Review order" }));
  await waitFor(() => expect(screen.getByLabelText("Player ID")).toHaveFocus());
  await review();
  expect(post).toHaveBeenCalledTimes(1);
  expect(vi.mocked(post).mock.calls[0]?.[1]).toEqual({
    release_id: product.release_id,
    quantity: "0.5",
  });
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "Review your purchase" }),
    ).toHaveFocus(),
  );
  // One labelled row per field; the secret field never appears.
  expect(screen.getByRole("row", { name: /^Player ID/ })).toHaveTextContent(
    "••••er",
  );
  expect(screen.getByRole("row", { name: /^Server/ })).toHaveTextContent(
    "Europe",
  );
  const reviewCard = screen.getByRole("region", {
    name: "Review your purchase",
  });
  expect(reviewCard).not.toHaveTextContent(
    /Game password|private-player|private-password/,
  );
  expect(screen.queryByText("private-password")).not.toBeInTheDocument();
});
it("keeps Review order enabled and busy while the price check runs (§6.1)", async () => {
  vi.mocked(post).mockReturnValue(new Promise(() => {}));
  mount();
  toDelivery();
  fireEvent.change(screen.getByLabelText("Player ID"), {
    target: { value: "private-player" },
  });
  fireEvent.change(screen.getByLabelText("Server"), {
    target: { value: "eu" },
  });
  fireEvent.change(screen.getByLabelText("Game password"), {
    target: { value: "private-password" },
  });
  const button = screen.getByRole("button", { name: "Review order" });
  button.focus();
  fireEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute("aria-busy", "true"));
  expect(button).toBeEnabled();
  expect(button).toHaveFocus();
});
it("returns to Options when the reservation rejects the quantity", async () => {
  vi.mocked(post)
    .mockResolvedValueOnce(quote())
    .mockRejectedValueOnce(
      Object.assign(new APIError("Quantity changed."), {
        status: 422,
        issues: [{ path: "quantity", message: "Use a supported quantity." }],
      }),
    );
  mount();
  await review();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  expect(
    await screen.findByRole("heading", { name: "Choose your options" }),
  ).toBeVisible();
  expect(screen.getByLabelText(/^Quantity/)).toBeVisible();
});
it("names a conflicting reservation and asks for a fresh review with consent reset", async () => {
  vi.mocked(post)
    .mockResolvedValueOnce(quote())
    .mockRejectedValueOnce(
      Object.assign(new APIError("Quote changed upstream."), { status: 409 }),
    );
  mount();
  await review();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  const refusal = await screen.findByText(
    /We couldn’t confirm your order yet\./,
  );
  // Once no saved order was found, the reason has the focus (#858).
  await waitFor(() => {
    expect(refusal.parentElement).toHaveFocus();
  });
  expect(refusal).toBeVisible();
  expect(screen.queryByText("Quote changed upstream.")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Review your purchase" }),
  ).not.toBeInTheDocument();
  expect(post).toHaveBeenCalledTimes(2);
});
it("recovers uncertain reservation using its exact original request after quote expiry", async () => {
  vi.mocked(post)
    .mockResolvedValueOnce(quote())
    .mockRejectedValueOnce(new Error("Interrupted"))
    .mockResolvedValueOnce({ order_id: "saved" });
  const { router } = mount();
  await review();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: /Continue to payment/ }));
  await screen.findByRole("button", { name: "Check this order" });
  await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus());
  const original = vi.mocked(post).mock.calls[1]?.[1];
  expect(screen.getByLabelText("Player ID")).toBeDisabled();
  vi.useFakeTimers();
  await act(() => vi.advanceTimersByTimeAsync(65000));
  fireEvent.click(screen.getByRole("button", { name: "Check this order" }));
  await act(() => vi.advanceTimersByTimeAsync(0));
  vi.useRealTimers();
  await screen.findByText("Payment destination");
  expect(vi.mocked(post).mock.calls[2]?.[1]).toEqual(original);
  // 03 §3.1: the Payment path, with the focus state for its heading.
  expect(router.state.location.pathname).toMatch(/^\/orders\/[^/]+\/payment$/);
  expect(router.state.location.search).toBe("");
  expect(router.state.location.state).toEqual({ focusPayment: true });
});
it("invalidates a quote and protected draft when the published release changes", async () => {
  mount();
  await review();
  act(() => {
    product = { ...product, release_id: "new-release", version: 2 };
    update();
  });
  expect(
    screen.queryByRole("heading", { name: "Review your purchase" }),
  ).not.toBeInTheDocument();
  // A new release starts again at Options, with the private draft cleared.
  toDelivery();
  expect(screen.getByLabelText("Game password")).toHaveValue("");
});
it("clears private drafts and ignores a quote arriving after a session change", async () => {
  let resolve: (value: unknown) => void = () => {};
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  mount();
  toDelivery();
  fireEvent.change(screen.getByLabelText("Player ID"), {
    target: { value: "private-player" },
  });
  fireEvent.change(screen.getByLabelText("Server"), {
    target: { value: "eu" },
  });
  fireEvent.change(screen.getByLabelText("Game password"), {
    target: { value: "private-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review order" }));
  act(() => {
    window.dispatchEvent(
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "customer" },
      }),
    );
  });
  await act(() => {
    resolve(quote());
    return Promise.resolve();
  });
  expect(
    screen.queryByRole("heading", { name: "Review your purchase" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByDisplayValue("private-password"),
  ).not.toBeInTheDocument();
  // Back on Options, not stuck on a disabled Delivery step.
  expect(screen.queryByLabelText("Game password")).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Choose your options" }),
  ).toBeVisible();
});
it("clears revealed codes as soon as the order state changes", async () => {
  vi.mocked(post).mockResolvedValue({
    keys: [{ code: "private-delivery-code" }],
  });
  mount("delivery");
  fireEvent.click(screen.getByRole("button", { name: "Reveal my codes" }));
  await screen.findByText("private-delivery-code");
  act(() => {
    delivery = { ...supplierDelivery("held"), version: 2 };
    update();
  });
  expect(screen.queryByText("private-delivery-code")).not.toBeInTheDocument();
});
it("clears revealed codes when the parent order version changes without a supplier-state change", async () => {
  vi.mocked(post).mockResolvedValue({
    keys: [{ code: "private-delivery-code" }],
  });
  mount("delivery");
  fireEvent.click(screen.getByRole("button", { name: "Reveal my codes" }));
  await screen.findByText("private-delivery-code");
  act(() => {
    delivery = { ...delivery, order_version: 2, order_state: "on_hold" };
    update();
  });
  expect(screen.queryByText("private-delivery-code")).not.toBeInTheDocument();
});
it("expires private reveals one minute after revealing and clears stale response on blur", async () => {
  vi.useFakeTimers();
  vi.mocked(post).mockResolvedValue({
    keys: [{ code: "private-delivery-code" }],
  });
  mount("delivery");
  await act(() => vi.advanceTimersByTimeAsync(59000));
  await act(() => {
    fireEvent.click(screen.getByRole("button", { name: "Reveal my codes" }));
    return Promise.resolve();
  });
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(screen.getByText("private-delivery-code")).toBeVisible();
  await act(() => vi.advanceTimersByTimeAsync(58000));
  expect(screen.queryByText("private-delivery-code")).not.toBeInTheDocument();
  let resolve: (value: unknown) => void = () => {};
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Reveal my codes" }));
  act(() => {
    window.dispatchEvent(new Event("blur"));
  });
  await act(() => {
    resolve({ keys: [{ code: "late-code" }] });
    return Promise.resolve();
  });
  expect(screen.queryByText("late-code")).not.toBeInTheDocument();
});
it("keeps an uncertain supplier outcome read-only and does not expose customer secrets to admin", () => {
  delivery = supplierDelivery("unresolved");
  mount("delivery", true);
  expect(
    screen.getByRole("heading", { name: "Checking delivery status" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", {
      name: /Reveal|Check required action|Retry purchase/,
    }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Refresh delivery" }));
  expect(reload).toHaveBeenCalledOnce();
  expect(post).not.toHaveBeenCalled();
});
it("describes an uncertain customer delivery without internal sourcing or pricing", () => {
  delivery = supplierDelivery("unresolved");
  const { container } = mount("delivery");
  expect(
    screen.getByRole("heading", { name: "Delivery processing" }),
  ).toBeVisible();
  expect(
    screen.getByText(/You don’t need to pay or order again/),
  ).toBeVisible();
  expect(container.textContent).not.toMatch(
    /supplier|provider|nexus|vendoria|markup|15%|checking your delivery status/i,
  );
  expect(
    screen.queryByRole("button", { name: /Retry purchase/ }),
  ).not.toBeInTheDocument();
});
it("exposes verification errors with a useful retry and rejects foreign handoff URLs", async () => {
  delivery = supplierDelivery("pending", "account");
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Verify to continue"), { status: 403 }),
  );
  mount("delivery");
  fireEvent.click(
    screen.getByRole("button", { name: "Check required action" }),
  );
  await screen.findByRole("alert");
  expect(
    screen.getByRole("button", { name: "Check required action" }),
  ).toBeEnabled();
  // The API pins the supplier's host (#344); the customer build checks shape.
  expect(safeVerificationURL("https://verify.example.invalid/order")).toBe(
    true,
  );
  expect(safeVerificationURL("http://verify.example.invalid/order")).toBe(
    false,
  );
  expect(
    safeVerificationURL("https://user:secret@verify.example.invalid/order"),
  ).toBe(false);
  expect(safeVerificationURL("https://verify.example.invalid/order#x")).toBe(
    false,
  );
  expect(
    safeRobloxURL("https://www.roblox.com/users/123/profile?redirect=evil"),
  ).toBe(false);
  expect(safeRedemptionURL("javascript:alert(1)")).toBe(false);
  expect(safeRedemptionURL("https://user:secret@redeem.example.invalid")).toBe(
    false,
  );
  expect(safeRedemptionURL("https://redeem.example.invalid/code")).toBe(true);
});
it.each(["pending", "completed"])(
  "hides protected controls when %s needs support review",
  (state) => {
    delivery = supplierDelivery(state);
    if (!delivery.supplier) throw new Error("Missing fixture supplier");
    delivery.supplier.needs_review = true;
    delivery.supplier.codes_available = true;
    mount("delivery");
    expect(
      screen.queryByRole("button", {
        name: /Reveal my codes|Check required action/,
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Support is reviewing/)).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Delivery needs support review" }),
    ).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  },
);
it("keeps typed private details until an explicit navigation decision", async () => {
  const { router } = mount();
  toDelivery();
  fireEvent.change(screen.getByLabelText("Game password"), {
    target: { value: "private-password" },
  });
  await act(() => router.navigate("/terms"));
  expect(screen.getByRole("alert")).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Stay with purchase" }));
  expect(screen.getByLabelText("Game password")).toHaveValue(
    "private-password",
  );
  await act(() => router.navigate("/terms"));
  fireEvent.click(screen.getByRole("button", { name: "Leave this purchase" }));
  await screen.findByText("Terms destination");
  expect(
    screen.queryByDisplayValue("private-password"),
  ).not.toBeInTheDocument();
});
it("gives a manual copy fallback if the clipboard is unavailable", async () => {
  vi.mocked(post).mockResolvedValue({
    keys: [{ code: "private-delivery-code" }],
  });
  mount("delivery");
  fireEvent.click(screen.getByRole("button", { name: "Reveal my codes" }));
  await screen.findByText("private-delivery-code");
  fireEvent.click(screen.getByRole("button", { name: "Copy code 1" }));
  await screen.findByText(
    "Could not copy. Select the code and copy it manually.",
  );
});
it.each(["cancelled", "expired", "rejected", "on_hold"])(
  "blocks protected actions and payment for parent %s even with stale supplier flags",
  (orderState) => {
    delivery = { ...supplierDelivery("completed"), order_state: orderState };
    const view = mount("delivery");
    expect(
      screen.queryByRole("button", {
        name: /Reveal my codes|Check required action/,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name:
          orderState === "expired"
            ? "Order expired"
            : orderState === "rejected"
              ? "Order not accepted"
              : orderState === "cancelled"
                ? "Order cancelled"
                : "Delivery needs support review",
      }),
    ).toBeVisible();
    view.unmount();
    delivery = {
      ...supplierDelivery("awaiting_payment"),
      order_state: orderState,
    };
    mount("delivery");
    expect(
      screen.queryByRole("link", { name: "Continue to payment" }),
    ).not.toBeInTheDocument();
  },
);

it("shows the published price when supplier ordering is unavailable without requesting a quote", async () => {
  product.supplier_available = false;
  const { container } = mount();
  // The title keeps each "·" with the word before it (TitleText).
  await screen.findByRole("heading", {
    level: 1,
    name: product.definition.title,
  });
  expect(
    container.querySelector(".shop-pd-price .shop-published-price strong"),
  ).toHaveTextContent("USD 5.75");
  expect(post).not.toHaveBeenCalled();
});

it.each(["failed", "cancelled", "retryable", "held", "partial", "unresolved"])(
  "keeps an upstream %s outcome open without exposing provider details",
  (state) => {
    delivery = supplierDelivery(state);
    if (!delivery.supplier) throw new Error("Missing fixture supplier");
    delivery.supplier.failure_message = "REGION_RESTRICTED from Nexus";
    // The backend never marks supplier outcomes for customer review.
    delivery.supplier.needs_review = false;
    const { container } = mount("delivery");
    expect(
      screen.getByRole("heading", { name: "Delivery processing" }),
    ).toBeVisible();
    expect(screen.getByText(/your delivery is processing/)).toBeVisible();
    expect(container.textContent).not.toMatch(
      /REGION_RESTRICTED|Nexus|supplier/i,
    );
    expect(
      screen.queryByText("Delivery couldn’t be completed"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Continue to payment" }),
    ).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  },
);
it("shows a failed delivery only after an explicit staff decision", () => {
  delivery = supplierDelivery("held");
  if (!delivery.supplier) throw new Error("Missing fixture supplier");
  delivery.supplier.resolution = "failed";
  delivery.supplier.failure_message =
    "We could not deliver to the supplied game account. Please open Messages.";
  mount("delivery");
  expect(
    screen.getByRole("heading", { name: "Delivery couldn’t be completed" }),
  ).toBeVisible();
  expect(
    screen.getByText(/We could not deliver to the supplied game account/),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Check required action" }),
  ).not.toBeInTheDocument();
});
it("shows the same customer success after manual completion without operational proof", () => {
  delivery = supplierDelivery("completed", "id");
  if (!delivery.supplier) throw new Error("Missing fixture supplier");
  const automatic = mount("delivery");
  const automaticText = automatic.container.textContent;
  automatic.unmount();
  delivery.supplier.resolution = "completed";
  delivery.note = "Staff-only operational completion evidence.";
  delivery.proof_message_id = "internal-proof";
  const manual = mount("delivery");
  expect(screen.getByRole("heading", { name: "Delivered" })).toBeVisible();
  expect(manual.container.textContent).toBe(automaticText);
  expect(screen.queryByText(delivery.note)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "View delivery proof in Messages" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open messages" })).toHaveAttribute(
    "href",
    // 03 §3.1: the customer order section is a path (round 8, F8).
    "/orders/synthetic-order/messages",
  );
  expect(post).not.toHaveBeenCalled();
});
it("keeps manual completion proof navigation available to staff", () => {
  delivery = supplierDelivery("completed", "id");
  if (!delivery.supplier) throw new Error("Missing fixture supplier");
  delivery.supplier.resolution = "completed";
  delivery.proof_message_id = "internal-proof";
  mount("delivery", true);
  expect(screen.getByRole("heading", { name: "Delivered" })).toBeVisible();
  expect(
    screen.getByRole("link", { name: "View delivery proof in Messages" }),
  ).toHaveAttribute("href", "/admin/orders/synthetic-order?section=messages");
  expect(post).not.toHaveBeenCalled();
});
it("does not suggest a customer delivery action while staff are resolving the delay", () => {
  delivery = supplierDelivery("pending", "id");
  if (!delivery.supplier) throw new Error("Missing fixture supplier");
  delivery.supplier.delayed = true;
  mount("delivery");
  expect(
    screen.getByRole("heading", { name: "Delivery processing" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Check required action" }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

const voucherRestriction =
  "Redemption is blocked by the game on accounts registered in Russia, Singapore, Philippines, Brazil, Malaysia and Indonesia.";
it("shows the Global voucher restriction before quote and again before payment consent", async () => {
  product = supplierProduct("code");
  product.notices = [voucherRestriction];
  mount();
  toDelivery();
  expect(
    screen.getByRole("note", { name: "Account restrictions" }),
  ).toHaveTextContent(voucherRestriction);
  fireEvent.click(screen.getByRole("button", { name: "Review order" }));
  await screen.findByRole("heading", { name: "Review your purchase" });
  expect(
    within(
      screen.getByRole("region", { name: "Review your purchase" }),
    ).getByRole("note", { name: "Account restrictions" }),
  ).toHaveTextContent(voucherRestriction);
  const confirm = screen.getByRole("button", { name: "Continue to payment" });
  expect(confirm).toBeEnabled();
  // Without the tick it names the checkbox and sends nothing (§6.9).
  fireEvent.click(confirm);
  expect(await screen.findByText("Tick this box to continue.")).toBeVisible();
  expect(
    screen.getByRole("checkbox", {
      name: /^I confirm the delivery details, region, price and product terms/,
    }),
  ).toHaveAttribute("aria-invalid", "true");
  expect(
    screen.getByRole("region", {
      name: "Delivery, cancellation, refund and fee terms",
    }),
  ).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
});
it("keeps restrictions visible when buying is unavailable", () => {
  product = supplierProduct("code");
  product.notices = [voucherRestriction];
  product.supplier_available = false;
  mount();
  expect(
    screen.getByRole("note", { name: "Account restrictions" }),
  ).toHaveTextContent(voucherRestriction);
  // The delivery step can't be reached, so Options keeps them in view.
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});
it("does not invent restrictions for other or historical products", () => {
  product = supplierProduct("code");
  mount();
  expect(
    screen.queryByRole("note", { name: "Account restrictions" }),
  ).not.toBeInTheDocument();
});

it("surfaces published country exclusions even when the structured region is global", () => {
  product.definition.description =
    "Instant top-up. Not available for accounts in BR, ID.";
  mount();
  toDelivery();
  const summary = screen.getByText(/^Check your account region\./);
  expect(summary).toHaveTextContent(
    "Not available for accounts in United States (US), Brazil (BR), Indonesia (ID).",
  );
  expect(screen.getByText(product.definition.description)).toBeVisible();
});

it.each(["account", "code"] as const)(
  "reviews inline with payment as the only primary and a quiet Back (%s)",
  async (method) => {
    product = supplierProduct(method);
    mount();
    if (method === "code") {
      toDelivery();
      fireEvent.click(screen.getByRole("button", { name: "Review order" }));
      await screen.findByRole("heading", { name: "Review your purchase" });
    } else await review();
    const card = screen.getByRole("region", { name: "Review your purchase" });
    expect(
      card.querySelectorAll('button[data-variant="primary"]'),
    ).toHaveLength(0);
    expect(
      within(card).getByRole("button", { name: "Continue to payment" }),
    ).not.toHaveClass("secondary");
    const back = within(card).getByRole("button", { name: "Back" });
    expect(back).toHaveAttribute("data-variant", "quiet");
    fireEvent.click(back);
    expect(
      screen.queryByRole("heading", { name: "Review your purchase" }),
    ).toBeNull();
    expect(screen.getByRole("button", { name: "Review order" })).toBeVisible();
  },
);

it("states a failed price check beside Review order, not in the field summary", async () => {
  mount();
  toDelivery();
  vi.mocked(post).mockRejectedValueOnce(new Error("network"));
  fireEvent.change(screen.getByLabelText("Player ID"), {
    target: { value: "private-player" },
  });
  fireEvent.change(screen.getByLabelText("Server"), {
    target: { value: "eu" },
  });
  fireEvent.change(screen.getByLabelText("Game password"), {
    target: { value: "private-password" },
  });
  const action = screen.getByRole("button", { name: "Review order" });
  fireEvent.click(action);
  const failure = await screen.findByText(
    "We couldn’t check the price. Try again.",
  );
  const note = failure.closest("p");
  expect(note).toHaveAttribute("role", "alert");
  expect(note?.querySelector("svg.icon")).not.toBeNull();
  // Right after the action, never above the delivery details.
  expect(action.nextElementSibling).toBe(note);
  expect(document.querySelector(".catalog-issues")).toBeNull();
});
it("returns focus to the first field on Back, and to the options heading from Back to options (Y3)", async () => {
  mount();
  await review();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  // Back returns to edit: the step's first field takes focus.
  await waitFor(() => {
    expect(screen.getByLabelText("Player ID")).toHaveFocus();
  });
  expect(screen.getByLabelText("Player ID")).toHaveValue("private-player");
  fireEvent.click(screen.getByRole("button", { name: "Back to options" }));
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Choose your options" }),
    ).toHaveFocus();
  });
  expect(screen.getByLabelText(/^Quantity/)).toHaveValue("0.5");
});

it("does not reserve as someone who signed in in another tab, and says so (#862)", async () => {
  mount();
  await review();
  const writes = await anotherPersonSignedIn();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: /Continue to payment/ }));
  expect(
    await screen.findByText(
      "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.",
    ),
  ).toBeVisible();
  expect(writes).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});
