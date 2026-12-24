import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import SellerDiscount from "./seller-discount";

const dialogMethods = ["showModal", "close"] as const;
const originalDialogMethods = dialogMethods.map(
  (name) =>
    [
      name,
      Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name),
    ] as const,
);
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
});
afterEach(() => {
  cleanup();
  for (const [name, descriptor] of originalDialogMethods) {
    if (descriptor)
      Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
});

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));

const figures = {
  percent: 10,
  percent_off: 10,
  now: {
    buyer_total_minor: "21000",
    base_minor: "20000",
    buyer_fee_minor: "1000",
    seller_fee_minor: "2000",
    net_minor: "18000",
    net_amount: "180.000000",
  },
  if_approved: {
    buyer_total_minor: "18900",
    base_minor: "18000",
    buyer_fee_minor: "900",
    seller_fee_minor: "1800",
    net_minor: "16200",
    net_amount: "162.000000",
  },
  currency: "usdtbsc",
  network: "bsc",
  asset_label: "USDT on BNB Smart Chain (BEP20)",
  consent_text:
    "I agree to sell this account for USD 180.00 (buyers pay USD 189.00) and receive USD 162.00 (162.000000 USDT on BNB Smart Chain (BEP20)) after commission if PLAYORA approves.",
  preview_hash: "hash",
};
const request = (view: string, extra: object = {}) => ({
  id: "00000000-0000-4000-8000-000000000009",
  version: 1,
  state: view === "live" ? "approved" : view === "on_hold" ? "pending" : view,
  view,
  percent: 10,
  reservation_state: "none",
  consented_at: "2026-10-23T10:00:00Z",
  created_at: "2026-10-23T10:00:00Z",
  decided_at: "2026-10-23T12:00:00Z",
  expires_at: "2026-10-26T10:00:00Z",
  figures: { ...figures, preview_hash: "" },
  ...extra,
});
let state: Record<string, unknown>;
const reload = vi.fn();
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  state = {
    eligible: true,
    listing_id: "listing",
    listing_state: "published",
    buyer_total_minor: "21000",
    base_minor: "20000",
    net_minor: "18000",
    net_amount: "180.000000",
    currency: "usdtbsc",
    network: "bsc",
    history: [],
  };
  vi.mocked(useResource).mockImplementation(() => ({
    data: state,
    error: null,
    loading: false,
    reload,
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

it("previews exact figures and sends only with consent to them", async () => {
  let finish!: (value: unknown) => void;
  vi.mocked(post).mockImplementation((path) =>
    path.endsWith("/preview")
      ? Promise.resolve(figures)
      : new Promise((resolve) => {
          finish = resolve;
        }),
  );
  render(<SellerDiscount id="submission" />);
  expect(screen.getByText("Buyer pays").nextSibling).toHaveTextContent(
    "USD 210.00",
  );
  fireEvent.click(screen.getByRole("button", { name: "Request a discount" }));
  expect(
    screen.getByRole("heading", { name: "Request a discount" }),
  ).toHaveFocus();
  const send = screen.getByRole("button", { name: "Send for approval" });
  // Pressed too early, it names the first missing answer.
  fireEvent.click(send);
  expect(screen.getByText("Enter a whole number from 1 to 50.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "10%" }));
  expect(screen.getByRole("button", { name: "10%" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  expect(post).toHaveBeenCalledWith(
    "/submissions/submission/discount/preview",
    { percent: 10 },
    expect.anything(),
  );
  expect(
    within(screen.getByRole("region", { name: "If approved" })).getByText(
      "You receive",
    ).nextSibling,
  ).toHaveTextContent("USD 162.00");
  expect(send).toBeEnabled();
  fireEvent.click(send);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(32);
  });
  const checkbox = screen.getByRole("checkbox", { name: figures.consent_text });
  expect(checkbox).toHaveAttribute("aria-invalid", "true");
  expect(checkbox).toHaveFocus();
  expect(post).toHaveBeenCalledTimes(1);
  fireEvent.click(checkbox);
  expect(send).toBeEnabled();
  // Changing the percentage withdraws consent to the old figures.
  fireEvent.change(
    screen.getByLabelText("Discount percentage", { selector: "input" }),
    {
      target: { value: "12" },
    },
  );
  expect(
    screen.getByRole("button", { name: "Send for approval" }),
  ).toBeDisabled();
  fireEvent.change(
    screen.getByLabelText("Discount percentage", { selector: "input" }),
    {
      target: { value: "10" },
    },
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  fireEvent.click(screen.getByRole("checkbox", { name: figures.consent_text }));
  fireEvent.click(screen.getByRole("button", { name: "Send for approval" }));
  expect(
    screen.getByLabelText("Discount percentage", { selector: "input" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "15%" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "On a date" })).toBeDisabled();
  expect(
    screen.getByRole("checkbox", { name: figures.consent_text }),
  ).toBeDisabled();
  await act(async () => {
    finish(request("pending"));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(post).toHaveBeenLastCalledWith(
    "/submissions/submission/discount",
    expect.objectContaining({
      percent: 10,
      preview_hash: "hash",
      consent: true,
    }),
    expect.anything(),
  );
  expect(reload).toHaveBeenCalled();
});

it("rejects out-of-range percentages without asking the server", async () => {
  render(<SellerDiscount id="submission" />);
  fireEvent.click(screen.getByRole("button", { name: "Request a discount" }));
  fireEvent.change(
    screen.getByLabelText("Discount percentage", { selector: "input" }),
    {
      target: { value: "60" },
    },
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  fireEvent.click(screen.getByRole("button", { name: "Send for approval" }));
  expect(screen.getByText("Enter a whole number from 1 to 50.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("asks for the end date before it sends a dated request", () => {
  render(<SellerDiscount id="submission" />);
  fireEvent.click(screen.getByRole("button", { name: "Request a discount" }));
  fireEvent.click(screen.getByRole("button", { name: "10%" }));
  fireEvent.click(screen.getByRole("button", { name: "On a date" }));
  fireEvent.click(screen.getByRole("button", { name: "Send for approval" }));
  expect(screen.getByText("Choose a date and time.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it.each([
  ["pending", "Waiting for review", "Withdraw request"],
  ["on_hold", "On hold", "Withdraw request"],
])(
  "shows the %s request and lets the seller withdraw it",
  (view, badge, action) => {
    state = { ...state, pending: request(view) };
    render(<SellerDiscount id="submission" />);
    expect(screen.getByText(badge)).toBeVisible();
    expect(screen.getByRole("button", { name: action })).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Request a discount" }),
    ).toBeNull();
  },
);

it("removes a live discount after confirming the restored price", async () => {
  state = { ...state, live: request("live") };
  vi.mocked(post).mockResolvedValue(request("removed"));
  render(<SellerDiscount id="submission" />);
  expect(screen.getByText("Live")).toBeVisible();
  expect(screen.getByText("10% off")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Remove discount" }));
  expect(
    screen.getByRole("alertdialog", { name: "Remove discount?" }),
  ).toHaveAttribute("data-money-dialog");
  expect(
    screen.getByRole("alertdialog", { name: "Remove discount?" }),
  ).toHaveTextContent(
    "Future buyers pay your original price of USD 210.00, and you receive USD 180.00 after a sale.",
  );
  await act(async () => {
    fireEvent.click(
      within(
        screen.getByRole("alertdialog", { name: "Remove discount?" }),
      ).getByRole("button", { name: "Remove discount" }),
    );
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(post).toHaveBeenCalledWith(
    "/seller-discounts/00000000-0000-4000-8000-000000000009/remove",
    { version: 1 },
    expect.anything(),
  );
});

it("allows removal while preserving the buyer's reserved price and payout", () => {
  state = { ...state, listing_state: "reserved", live: request("live") };
  render(<SellerDiscount id="submission" />);
  expect(
    screen.getByText(/The current reservation keeps its agreed price/),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Remove discount" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Remove discount" }));
  expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription(
    /^Future buyers pay .* The current reservation keeps its agreed price and payout\.$/,
  );
});

it.each([
  ["rejected", "Not approved", /^Price too low for this rank\.$/],
  ["expired", "Expired", /not approved within 72 hours of review time/],
  ["withdrawn", "Withdrawn", /You withdrew your 10% request/],
])("explains a %s request and offers a new one", (view, badge, copy) => {
  state = {
    ...state,
    history: [request(view, { decision_note: "Price too low for this rank." })],
  };
  render(<SellerDiscount id="submission" />);
  expect(screen.getByText(badge)).toBeVisible();
  expect(screen.getByText(copy)).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Request a new discount" }),
  ).toBeEnabled();
});

it("shows nothing for PLAYORA-owned or unlisted accounts", () => {
  state = { eligible: false, reason: "playora_owned", history: [] };
  const { container } = render(<SellerDiscount id="submission" />);
  expect(container).toBeEmptyDOMElement();
});

it("shows live and pending independently and keeps original figures explicit", () => {
  state = {
    ...state,
    buyer_total_minor: "18900",
    net_minor: "16200",
    live: request("live"),
    pending: request("pending", { id: "replacement" }),
  };
  render(<SellerDiscount id="submission" />);
  expect(screen.getByText("10% off").parentElement).toHaveTextContent("Live");
  expect(screen.getByText("10% off request").parentElement).toHaveTextContent(
    "Waiting for review",
  );
  expect(screen.getByText("Buyer pays").nextSibling).toHaveTextContent(
    "USD 189.00",
  );
  expect(screen.getByRole("button", { name: "Remove discount" })).toBeEnabled();
  expect(
    screen.getByRole("button", { name: "Withdraw request" }),
  ).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "Request a new discount" }),
  ).toBeNull();
});

it("lets a live seller request a replacement from the original agreed price", () => {
  state = { ...state, base_minor: "18000", live: request("live") };
  render(<SellerDiscount id="submission" />);
  fireEvent.click(
    screen.getByRole("button", { name: "Request a new discount" }),
  );
  expect(screen.getByText(/original agreed price of USD 200.00/)).toBeVisible();
  expect(screen.getByText(/live discount stays in place/)).toBeVisible();
});

it("preserves input and requires fresh consent after a failed preview retry", async () => {
  vi.mocked(post)
    .mockRejectedValueOnce(new Error("Price unavailable"))
    .mockResolvedValue(figures);
  render(<SellerDiscount id="submission" />);
  fireEvent.click(screen.getByRole("button", { name: "Request a discount" }));
  fireEvent.click(screen.getByRole("button", { name: "10%" }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  expect(
    screen.getByRole("button", { name: "Send for approval" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Retry price preview" }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
  expect(
    screen.getByLabelText("Discount percentage", { selector: "input" }),
  ).toHaveValue("10");
  expect(
    screen.getByRole("checkbox", { name: figures.consent_text }),
  ).not.toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Send for approval" }));
  expect(
    screen.getByRole("checkbox", { name: figures.consent_text }),
  ).toHaveAttribute("aria-invalid", "true");
  expect(post).toHaveBeenCalledTimes(2);
});

it("shows loading and retry when price details cannot be read", () => {
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: null,
    loading: true,
    reload,
  });
  const view = render(<SellerDiscount id="submission" />);
  expect(screen.getByRole("status")).toHaveTextContent(
    "Loading price details…",
  );
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: new Error("Unavailable"),
    loading: false,
    reload,
  });
  view.rerender(<SellerDiscount id="submission" />);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "We couldn’t load your price.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalled();
});

it("does not invent a sold amount from an unapproved request", () => {
  state = {
    ...state,
    history: [request("closed", { reservation_state: "sold" })],
  };
  render(<SellerDiscount id="submission" />);
  expect(
    screen.getByText(
      "This request is closed because the account sold or its listing changed.",
    ),
  ).toBeVisible();
  expect(screen.queryByText(/Sold at/)).toBeNull();
});
