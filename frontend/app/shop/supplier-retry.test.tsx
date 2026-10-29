import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SupplierFeedback, type SupplierNotice } from "./supplier-delivery";
import { SupplierRetry } from "./supplier-retry";
import { APIError, post } from "../identity/api";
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
  state: "retryable",
  connection: "nexus-production",
  can_retry: true,
  retry_blocked: "",
  disposition: "retry_balance",
  error_code: "NOT_ENOUGH_SHOP_BALANCE",
  issue: "",
  next_before: 0,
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
      created_at: "2026-10-25T08:00:00Z",
      updated_at: "2026-10-25T08:01:00Z",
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
        <SupplierRetry
          orderID="order-one"
          title="86 Diamonds"
          quantity="1"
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
  vi.useRealTimers();
});
it("confirms a paid retry, prevents duplicate clicks and preserves feedback", async () => {
  let finish: (value: { accepted: true }) => void = () => {};
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Retry after funding" }));
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "Retry delivery?" }),
    ).toHaveFocus(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm retry" }));
  expect(
    screen.getByRole("button", { name: "Requesting retry…" }),
  ).toBeDisabled();
  expect(post).toHaveBeenCalledTimes(1);
  const request = vi.mocked(post).mock.calls[0]?.[1] as {
    version: number;
    request_id: string;
  };
  expect(request.version).toBe(4);
  expect(request.request_id).toMatch(/^[0-9a-f-]{36}$/);
  await act(async () => {
    finish({ accepted: true });
    await Promise.resolve();
  });
  expect(
    await screen.findByText(
      "Retry request recorded. Check the latest delivery status.",
    ),
  ).toBeInTheDocument();
  expect(refresh).toHaveBeenCalledTimes(1);
});
it("cancel restores focus without submitting", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Retry after funding" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Retry after funding" }),
    ).toHaveFocus(),
  );
  expect(post).not.toHaveBeenCalled();
});
it.each(["failed", "unresolved", "partial", "completed"])(
  "never offers retry for %s without server eligibility",
  (state) => {
    data.state = state;
    data.can_retry = false;
    data.disposition = "unknown";
    mount();
    expect(
      screen.queryByRole("button", {
        name: /Retry delivery|Retry after funding/,
      }),
    ).not.toBeInTheDocument();
  },
);
it("keeps an uncertain retry locked until refreshed", async () => {
  vi.mocked(post).mockRejectedValue(new Error("Connection lost"));
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Retry after funding" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm retry" }));
  await screen.findByText(
    "Couldn’t confirm the retry. Refresh delivery to check its status.",
  );
  expect(
    screen.getByRole("button", { name: "Retry after funding" }),
  ).toBeDisabled();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  await waitFor(() =>
    expect(screen.getByRole("alert").parentElement).toHaveFocus(),
  );
  expect(post).toHaveBeenCalledTimes(1);
});
it("shows a confirmed low balance without presenting another customer payment", async () => {
  const error = new APIError("Nexus balance is still too low.");
  error.code = "supplier_balance_low";
  error.status = 409;
  vi.mocked(post).mockRejectedValue(error);
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Retry after funding" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm retry" }));
  await screen.findByText("Nexus balance is still too low.");
  expect(screen.queryByText("Go to payment")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Retry after funding" }),
  ).toBeEnabled();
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
    screen.getByRole("button", { name: "Show response for attempt 1" }),
  );
  await screen.findByText(/<img src=x/);
  expect(container.querySelector("img")).toBeNull();
  act(() => {
    window.dispatchEvent(new Event("blur"));
  });
  expect(screen.queryByText(/<img src=x/)).not.toBeInTheDocument();
});

it("keeps sourcing terminology out of customer history headings", () => {
  expect(stateLabel("supplier_delivery_delayed")).toBe("Delivery delayed");
  expect(stateLabel("supplier_delivery_started")).toBe("Delivery started");
  expect(stateLabel("supplier_delivery_review")).toBe("Delivery needs review");
});

it("cancelled verification keeps the retry available without an uncertain purchase warning", async () => {
  const error = new APIError(
    "Verification was cancelled. Your action was not submitted; your changes are still here.",
  );
  error.code = "verification_cancelled";
  vi.mocked(post).mockRejectedValue(error);
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Retry after funding" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm retry" }));
  await screen.findByText(error.message);
  expect(
    screen.getByRole("button", { name: "Retry after funding" }),
  ).toBeEnabled();
  expect(
    screen.queryByText(
      "Couldn’t confirm the retry. Refresh delivery to check its status.",
    ),
  ).not.toBeInTheDocument();
});

it("explains stopped native recovery without offering a blocked status check", () => {
  data = {
    ...initial(),
    state: "unresolved",
    connection: "fazercards-production",
    can_retry: false,
    disposition: "unknown",
    error_code: "",
    issue: "recovery_review",
  };
  mount();
  expect(screen.getByText("Automatic recovery stopped")).toBeVisible();
  expect(screen.getByText(/Review the saved supplier responses/)).toBeVisible();
  expect(screen.getByText(/Do not place a replacement purchase/)).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Check delivery status" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText(/previous attempt is being checked/),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Refresh delivery controls" }),
  ).toBeVisible();
  fireEvent.click(screen.getByText("Supplier diagnostics and history"));
  expect(
    screen.getByRole("button", { name: "Show response for attempt 1" }),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});
