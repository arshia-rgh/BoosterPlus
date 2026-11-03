import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SupplierFeedback, type SupplierNotice } from "./supplier-delivery";
import { SupplierAttention } from "./supplier-attention";
import { post } from "../identity/api";
import { stateLabel } from "../orders/model";
import { useResource } from "../orders/resource";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
const reload = vi.fn(),
  refresh = vi.fn();
const initial = () => ({
  version: 4,
  state: "failed",
  connection: "nexus-production",
  disposition: "retry_balance",
  error_code: "NOT_ENOUGH_SHOP_BALANCE",
  issue: "",
  next_before: 0,
  attention: {
    needed: true,
    classification: "insufficient_balance",
    explanation:
      "The supplier refused the purchase because the supplier account balance was too low. It will not be sent again, even after funding.",
    customer_status: "processing",
    create_claimed: true,
    create_claimed_at: "2026-10-30T08:00:00Z",
    outcome_known: true,
    duplicate_risk: false,
    error_code: "NOT_ENOUGH_SHOP_BALANCE",
    http_status: 400,
    updated_at: "2026-10-30T08:01:00Z",
  },
  attempts: [
    {
      id: "attempt-one",
      number: 1,
      state: "rejected",
      provider_id: undefined,
      error_code: "NOT_ENOUGH_SHOP_BALANCE",
      http_status: 400,
      disposition: "retry_balance",
      has_details: true,
      created_at: "2026-10-30T08:00:00Z",
      updated_at: "2026-10-30T08:01:00Z",
    },
  ],
});
let data = initial();
function mount() {
  function View() {
    const [notice, setNotice] = useState<SupplierNotice>(null);
    return (
      <>
        <SupplierFeedback notice={notice} ready />
        <SupplierAttention
          orderID="order-one"
          onNotice={(text) => {
            setNotice(text ? { text } : null);
          }}
          refresh={refresh}
        />
      </>
    );
  }
  return render(<View />);
}
beforeEach(() => {
  data = initial();
  vi.mocked(useResource).mockImplementation(() => ({
    data,
    error: null,
    loading: false,
    reload,
  }));
  vi.mocked(post).mockResolvedValue({ accepted: true });
});
afterEach(() => {
  vi.resetAllMocks();
});
it("explains a funding refusal without any retry or purchase control", () => {
  mount();
  expect(
    screen.getByRole("heading", {
      name: "Needs attention · Supplier balance was too low",
    }),
  ).toBeVisible();
  expect(screen.getByText(/It will not be sent again/)).toBeVisible();
  expect(screen.getByText("Processing")).toBeVisible();
  expect(screen.getByText(/^Used once/)).toBeVisible();
  expect(screen.getByText("Known")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: /retry|buy|purchase again/i }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/Duplicate delivery risk/)).not.toBeInTheDocument();
});
it("warns about duplicate delivery when the outcome is unknown", () => {
  data.attention = {
    ...data.attention,
    classification: "outcome_uncertain",
    explanation:
      "A purchase request was sent but its result is unknown; the supplier may still deliver.",
    outcome_known: false,
    duplicate_risk: true,
  };
  data.state = "unresolved";
  mount();
  expect(screen.getByRole("note")).toHaveTextContent(
    "Duplicate delivery risk.",
  );
  expect(screen.getByText("Unknown · may still be delivered")).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Check supplier status" }),
  );
  expect(post).toHaveBeenCalledWith(
    "/admin/orders/order-one/shop/supplier/check",
    {},
    expect.anything(),
    "admin",
    expect.any(Function),
  );
});
it("hides the attention summary when nothing needs staff", () => {
  data.attention = {
    ...data.attention,
    needed: false,
    classification: "in_progress",
  };
  data.state = "pending";
  mount();
  expect(screen.queryByText(/Needs attention/)).not.toBeInTheDocument();
});
it("reveals escaped private diagnostic text and hides on blur", async () => {
  vi.mocked(post).mockResolvedValue({
    attempt_id: "attempt-one",
    responses: [
      {
        errorCode: "NOT_ENOUGH_SHOP_BALANCE",
        errorMessage: "<img src=x onerror=alert(1)>",
      },
    ],
    unavailable: false,
  });
  const { container } = mount();
  fireEvent.click(screen.getByText("Supplier diagnostics and history"));
  fireEvent.click(
    screen.getByRole("button", { name: "Show supplier response" }),
  );
  await screen.findByText(/<img src=x/);
  expect(container.querySelector("img")).toBeNull();
  act(() => {
    window.dispatchEvent(new Event("blur"));
  });
  expect(screen.queryByText(/<img src=x/)).not.toBeInTheDocument();
});
it("keeps sourcing terminology out of customer history headings", () => {
  expect(stateLabel("supplier_delivery_delayed")).toBe("Delivery processing");
  expect(stateLabel("supplier_delivery_started")).toBe("Delivery started");
  expect(stateLabel("supplier_delivery_review")).toBe("Delivery processing");
});

it("keeps selected procurement evidence available when no attention is needed", () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      ...initial(),
      state: "completed",
      attention: {
        ...initial().attention,
        needed: false,
        explanation: "Delivery recorded.",
        customer_status: "completed",
      },
      procurement: {
        stage: "selected",
        offer_id: "saved-offer",
        ceiling_usd: "2.00",
        actual_usd: "1.90",
        variance_usd: "-0.10",
      },
    },
    error: null,
    loading: false,
    reload,
  });
  mount();
  fireEvent.click(screen.getByText("Supplier evidence and references"));
  const source = screen.getByRole("region", { name: "Purchase source" });
  expect(source).toHaveTextContent("saved-offer");
  expect(source).toHaveTextContent("USD 1.90");
  expect(source).toHaveTextContent("USD 0.10 below saved ceiling");
});
