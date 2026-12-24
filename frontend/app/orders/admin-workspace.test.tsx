import { movesMoney } from "../../tests/another-person";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, get } from "../identity/api";
import { emptyConfiguration } from "../catalog/model";
import { detailSchema, type Detail } from "./model";
import { reconnectedEvent } from "../identity/portal";
import { setConnection } from "../ui/connection-notice-store";
import { PageDocumentTitle, PageTitleProvider } from "../ui/page-header";
import AdminOrderWorkspace from "./admin-workspace";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
vi.mock("./quote-editor", () => ({
  default: () => (
    <label>
      Quote draft
      <textarea />
    </label>
  ),
}));
vi.mock("../support/order-messages", async () => {
  const { useState } = await import("react");
  const { useRecordDraft } = await import("../ui/record-drafts");
  return {
    // Like the real composer, it tells the record about an unsent message.
    default: function OrderMessages() {
      const [text, setText] = useState("");
      useRecordDraft(!!text);
      return (
        <label>
          Admin message draft
          <textarea
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
        </label>
      );
    },
  };
});
vi.mock("../fulfillment/panel", () => ({
  default: ({ visible }: { visible: boolean }) => (
    <>
      <label>
        Assignment draft
        <textarea />
      </label>
      {visible && <p>Synthetic protected access</p>}
    </>
  ),
}));
afterEach(() => vi.clearAllMocks());
const detail = detailSchema.parse({
  order: {
    id: "order",
    version: 2,
    kind: "custom",
    state: "submitted",
    slug: "game",
    service: "boost",
    package: "",
    variant: "",
    game_name: "Game",
    created_at: "2026-09-27T00:00:00Z",
    updated_at: "2026-09-27T00:00:00Z",
  },
  offer: {
    id: "release",
    game_id: "game",
    slug: "game",
    version: 1,
    paused: false,
    created_at: "2026-09-27T00:00:00Z",
    configuration: emptyConfiguration("Game"),
  },
  answers: {},
  coupon_code: "",
  estimate: {
    release_id: "release",
    version: 1,
    evaluator: "manual-review-v1",
    expires_at: "2099-01-01T00:00:00Z",
    outcome: "manual_review",
    currency: "",
    amount_minor: "0",
    answers: {},
    lines: [],
    issues: [],
  },
});

it("shows the saved customer estimate in Overview and beside a newer accepted quote", async () => {
  const saved = detailSchema.parse({
    ...detail,
    estimate: {
      ...detail.estimate,
      outcome: "estimated",
      currency: "USD",
      amount_minor: "4999",
      expires_at: "2026-01-01T00:00:00Z",
      lines: [
        { key: "base", label: "Original rank climb", amount_minor: "4999" },
      ],
    },
    contract: {
      id: "contract",
      payment_state: "unpaid",
      data: {
        quote_id: "quote",
        revision: 2,
        currency: "USD",
        subtotal_minor: "5500",
        amount_minor: "5500",
        lines: [],
        scope: "Agreed scope",
        reason: "Reviewed",
        delivery_min_hours: 1,
        delivery_max_hours: 24,
        expires_at: "2099-01-01T00:00:00Z",
        terms_version: "terms-v1",
      },
    },
  });
  vi.mocked(get).mockResolvedValue(saved);
  mount("overview");
  const original = await screen.findByRole("region", {
    name: "Customer’s original estimate",
  });
  expect(original).toHaveTextContent("USD 49.99");
  expect(original).toHaveTextContent("provisional estimate");
  fireEvent.click(within(original).getByText("View original price breakdown"));
  expect(within(original).getByText("Original rank climb")).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Quote & agreement" }));
  expect(
    screen.getByRole("region", { name: "Customer’s original estimate" }),
  ).toHaveTextContent("USD 49.99");
  expect(
    screen.getByRole("region", { name: "Accepted agreement" }),
  ).toHaveTextContent("USD 55.00");
});

it("labels a manually reviewed custom order without inventing a numeric estimate", async () => {
  vi.mocked(get).mockResolvedValue(detail);
  mount("overview");
  expect(
    await screen.findByRole("region", { name: "Customer’s original estimate" }),
  ).toHaveTextContent("No numeric estimate was provided");
  expect(screen.queryByText("USD 0.00")).toBeNull();
});

function mount(
  query = "quote",
  state: unknown = { orderListSearch: "state=submitted&search=game" },
) {
  const router = createMemoryRouter(
    [{ path: "/admin/orders/:id", element: <AdminOrderWorkspace /> }],
    {
      initialEntries: [
        {
          pathname: "/admin/orders/order",
          search: `?section=${query}`,
          state,
        },
      ],
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it.each([
  ["custom", "payment", true],
  ["custom", "fulfillment", false],
  ["shop", "fulfillment", true],
  ["account", "fulfillment", false],
  ["custom", "quote", false],
])(
  "marks the money sections of a %s order: %s (#862)",
  async (kind, section, money) => {
    vi.mocked(get).mockResolvedValue(
      detailSchema.parse({ ...detail, order: { ...detail.order, kind } }),
    );
    const router = mount(section);
    await screen.findByRole("heading", { name: "Order order" });
    await waitFor(() => {
      expect(movesMoney()).toBe(money);
    });
    // The section stays mounted once visited, but the page no longer shows it.
    await act(() => router.navigate("/admin/orders/order?section=quote"));
    await waitFor(() => {
      expect(movesMoney()).toBe(false);
    });
  },
);

it("keeps admin record identity, queue context and ordinary drafts across local sections", async () => {
  vi.mocked(get).mockResolvedValue(detail);
  mount();
  fireEvent.change(await screen.findByLabelText("Quote draft"), {
    target: { value: "Reviewed scope draft" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Messages & proof" }));
  fireEvent.change(screen.getByLabelText("Admin message draft"), {
    target: { value: "Private staff reply" },
  });
  expect(screen.getByRole("heading", { name: "Order order" })).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Quote & agreement" }));
  expect(screen.getByLabelText("Quote draft")).toHaveValue(
    "Reviewed scope draft",
  );
  fireEvent.click(screen.getByRole("link", { name: "Messages & proof" }));
  expect(screen.getByLabelText("Admin message draft")).toHaveValue(
    "Private staff reply",
  );
  // R-092: opened from the order list, the record has no "← Orders" of its
  // own; the shell breadcrumb's Orders link keeps the list's filters.
  expect(screen.queryByRole("link", { name: "← Orders" })).toBeNull();
});
it("keeps a back link when the record was opened from somewhere else (R-092)", async () => {
  vi.mocked(get).mockResolvedValue(detail);
  mount("quote", { financeSearch: "view=payments" });
  await screen.findByLabelText("Quote draft");
  expect(screen.getByRole("link", { name: "Finance" })).toHaveAttribute(
    "href",
    expect.stringContaining("/admin/finance") as string,
  );
});
it("keeps the way back, and its question about unsent work, while the details are hidden (#919)", async () => {
  vi.mocked(get).mockResolvedValue(detail);
  // jsdom has no modal dialog.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
    close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
  mount("messages", { financeSearch: "view=payments" });
  fireEvent.change(await screen.findByLabelText("Admin message draft"), {
    target: { value: "Unsent" },
  });
  const failure = new APIError("Unavailable");
  failure.status = 503;
  vi.mocked(get).mockRejectedValue(failure);
  fireEvent.click(screen.getByRole("button", { name: "Refresh order" }));
  await screen.findByRole("button", { name: "Try again" });
  fireEvent.click(screen.getByRole("link", { name: "Finance" }));
  expect(
    await screen.findByRole("heading", {
      name: "Leave without saving these changes?",
    }),
  ).toBeVisible();
});
it("takes the product's name out of the browser tab while the details are hidden (#919)", async () => {
  vi.mocked(get).mockResolvedValue(
    detailSchema.parse({
      ...detail,
      order: { ...detail.order, title: "Private product" },
    }),
  );
  const router = createMemoryRouter(
    [{ path: "/admin/orders/:id", element: <AdminOrderWorkspace /> }],
    { initialEntries: ["/admin/orders/order"] },
  );
  render(
    <PageTitleProvider>
      <PageDocumentTitle fallback="Order" />
      <RouterProvider router={router} />
    </PageTitleProvider>,
  );
  await waitFor(() => {
    expect(document.title).toContain("Private product");
  });
  const failure = new APIError("Unavailable");
  failure.status = 503;
  vi.mocked(get).mockRejectedValue(failure);
  fireEvent.click(screen.getByRole("button", { name: "Refresh order" }));
  await screen.findByRole("button", { name: "Try again" });
  expect(document.title).not.toContain("Private product");
});
it("hides recoverable drafts, restores them after success and clears on forbidden response", async () => {
  let status = 200;
  vi.mocked(get).mockImplementation(() => {
    if (status === 200) return Promise.resolve(detail);
    const error = new APIError("Unavailable");
    error.status = status;
    return Promise.reject(error);
  });
  mount();
  fireEvent.change(await screen.findByLabelText("Quote draft"), {
    target: { value: "Retain locally" },
  });
  status = 503;
  fireEvent.click(screen.getByRole("button", { name: "Refresh order" }));
  const retry = await screen.findByRole("button", { name: "Try again" });
  // The title and one notice with one small button (#919).
  expect(retry).toHaveAttribute("data-variant", "secondary");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Order order",
  );
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Order details are hidden while the connection is unavailable. Ordinary unsent drafts stay in memory.",
  );
  expect(screen.queryByRole("button", { name: "Refresh order" })).toBeNull();
  // The pressed Refresh went with the record: focus moves to the notice.
  expect(screen.getByRole("alert")).toHaveFocus();
  expect(screen.getByLabelText("Quote draft")).not.toBeVisible();
  status = 200;
  fireEvent.click(retry);
  await waitFor(() =>
    expect(screen.getByLabelText("Quote draft")).toBeVisible(),
  );
  expect(screen.getByLabelText("Quote draft")).toHaveValue("Retain locally");
  status = 403;
  fireEvent.click(screen.getByRole("button", { name: "Refresh order" }));
  await screen.findByRole("region", { name: "Admin order access removed" });
  expect(screen.queryByLabelText("Quote draft")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Admin sign-in" })).toHaveAttribute(
    "href",
    "/admin/login?returnTo=%2Fadmin%2Forders%2Forder%3Fsection%3Dquote",
  );
});

it.each(["recent_auth_required", "mfa_required"])(
  "recovers %s in admin security with fresh authority and no retained drafts",
  async (verification) => {
    let resolve: (value: Detail) => void = () => {};
    let reads = 0;
    vi.mocked(get).mockImplementation(() =>
      ++reads === 1
        ? Promise.resolve(detail)
        : new Promise((done) => {
            resolve = done;
          }),
    );
    mount("quote&ignored=private");
    fireEvent.change(await screen.findByLabelText("Quote draft"), {
      target: { value: "Clear this draft on access change" },
    });
    fireEvent(
      window,
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "customer", verification },
      }),
    );
    expect(screen.getByLabelText("Quote draft")).toBeVisible();
    fireEvent(
      window,
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "admin", verification },
      }),
    );
    expect(screen.queryByLabelText("Quote draft")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Verify to continue" }),
    ).toHaveFocus();
    if (verification === "recent_auth_required")
      expect(
        screen.getByRole("button", { name: "Verify to continue here" }),
      ).toBeVisible();
    else
      expect(
        screen.getByRole("link", {
          name: "Finish signing in to this workspace",
        }),
      ).toHaveAttribute("href", "/admin/login");
    fireEvent.click(
      screen.getByRole("button", { name: "Check admin order access" }),
    );
    expect(screen.queryByLabelText("Quote draft")).not.toBeInTheDocument();
    await act(async () => {
      resolve(detail);
      await Promise.resolve();
    });
    expect(await screen.findByLabelText("Quote draft")).toHaveValue("");
  },
);
it("waits for fresh authority after an admin session event instead of remounting cached private drafts", async () => {
  let resolve: (value: Detail) => void = () => {};
  let reads = 0;
  vi.mocked(get).mockImplementation(() =>
    ++reads === 1
      ? Promise.resolve(detail)
      : new Promise((done) => {
          resolve = done;
        }),
  );
  mount();
  await screen.findByLabelText("Quote draft");
  fireEvent(
    window,
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "admin" },
    }),
  );
  expect(screen.queryByLabelText("Quote draft")).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Check admin order access" }),
  );
  expect(screen.queryByLabelText("Quote draft")).not.toBeInTheDocument();
  await act(async () => {
    resolve(detail);
    await Promise.resolve();
  });
  expect(await screen.findByLabelText("Quote draft")).toHaveValue("");
});
const paid = detailSchema.parse({
  ...detail,
  order: { ...detail.order, state: "in_progress" },
  contract: {
    id: "contract",
    payment_state: "settled",
    data: {
      quote_id: "",
      revision: 1,
      currency: "USD",
      subtotal_minor: "2000",
      amount_minor: "2000",
      lines: [],
      scope: "Approved scope",
      reason: "Approved",
      delivery_min_hours: 1,
      delivery_max_hours: 24,
      expires_at: "2099-01-01T00:00:00Z",
      terms_version: "terms-v1",
    },
  },
});
it("unmounts protected access when hidden while keeping the ordinary assignment draft", async () => {
  vi.mocked(get).mockImplementation((path) => {
    if (path.includes("/events")) return Promise.resolve({ events: [] });
    if (path.includes("/fulfillment/"))
      return Promise.reject(
        Object.assign(new APIError("Unavailable"), {
          status: 404,
          code: "not_found",
        }),
      );
    return Promise.resolve(paid);
  });
  mount("fulfillment");
  // K4 (round 11): a paid boost's record waits behind one skeleton for its
  // first work read, so wait for it to settle before using its tabs.
  const overview = await screen.findByRole("link", { name: "Overview" });
  await screen.findByText("Synthetic protected access");
  fireEvent.change(screen.getByLabelText("Assignment draft"), {
    target: { value: "Private assignment draft" },
  });
  fireEvent.click(overview);
  expect(
    screen.queryByText("Synthetic protected access"),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "Work" }));
  expect(screen.getByLabelText("Assignment draft")).toHaveValue(
    "Private assignment draft",
  );
  expect(screen.getByText("Synthetic protected access")).toBeVisible();
});

it("retains intake media directory filters through local order sections", async () => {
  vi.mocked(get).mockResolvedValue(detail);
  mount("request", { mediaSearch: "state=ready&after=cursor&unknown=discard" });
  const back = await screen.findByRole("link", { name: "Media" });
  expect(back).toHaveAttribute("href", "/admin/media?state=ready&after=cursor");
  fireEvent.click(screen.getByRole("link", { name: "Messages & proof" }));
  expect(screen.getByRole("link", { name: "Media" })).toHaveAttribute(
    "href",
    "/admin/media?state=ready&after=cursor",
  );
});

it("names the admin record by its product title, with the reference kept nearby (round 11, K3)", async () => {
  const titled = detailSchema.parse({
    ...detail,
    order: { ...detail.order, title: "Mythic to Honor · 25-star climb" },
  });
  vi.mocked(get).mockResolvedValue(titled);
  mount();
  await screen.findByLabelText("Quote draft");
  // Round 12 (L4): the visible product title is the page's single h1.
  const heading = screen.getByRole("heading", {
    level: 1,
    name: /Mythic to Honor/,
  });
  expect(heading).toBeVisible();
  expect(heading).toHaveClass("record-title");
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.queryByRole("heading", { name: "Order order" })).toBeNull();
  // The reference stays in the record's status line.
  expect(document.querySelector(".record-status")).toHaveTextContent("order");
});

it("names what was bought in the Service row (round 13, M5)", async () => {
  vi.mocked(get).mockResolvedValue(
    detailSchema.parse({
      ...detail,
      order: { ...detail.order, title: "Mythic to Honor · 25-star climb" },
    }),
  );
  mount("overview");
  await waitFor(() => {
    expect(service()).toHaveTextContent("Mythic to Honor · 25-star climb");
  });
});

const service = () =>
  [...document.querySelectorAll(".order-fact-grid dt")].find(
    (term) => term.textContent === "Service",
  )?.nextElementSibling ?? null;

it("keeps the catalog service as the Service row when the order has no title (round 13, M5)", async () => {
  vi.mocked(get).mockResolvedValue(detail);
  mount("overview");
  await waitFor(() => {
    expect(service()).not.toBeNull();
  });
  expect(service()?.textContent).not.toBe("");
  expect(service()).not.toHaveTextContent("Mythic to Honor");
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

it("waits for Activity and quote history before revealing a directly opened Activity section", async () => {
  const events = deferred<{ events: never[] }>();
  const quotes = deferred<{ quotes: never[] }>();
  vi.mocked(get).mockImplementation((path) => {
    if (path.includes("/events?")) return events.promise;
    if (path.includes("/quotes?")) return quotes.promise;
    return Promise.resolve(detail);
  });
  mount("history");
  expect(await screen.findByText("Loading order…")).toBeVisible();
  await act(async () => {
    events.resolve({ events: [] });
    await events.promise;
  });
  expect(screen.queryByRole("heading", { name: "Order timeline" })).toBeNull();
  await act(async () => {
    quotes.reject(new Error("History unavailable"));
    await quotes.promise.catch(() => {});
  });
  expect(
    await screen.findByRole("button", { name: "Retry quote history" }),
  ).toBeVisible();
  expect(screen.getByRole("heading", { name: "Order timeline" })).toBeVisible();
});

it("waits for the checklist reads started by the case list before showing Payment & cases", async () => {
  const cases = deferred<{ cases: never[] }>();
  const earnings = deferred<{ earnings: never[] }>();
  vi.mocked(get).mockImplementation((path) => {
    if (path.includes("/events?")) return Promise.resolve({ events: [] });
    if (path.includes("/fulfillment/"))
      return Promise.reject(
        Object.assign(new APIError("No work"), { status: 404 }),
      );
    if (path.endsWith("/cases")) return cases.promise;
    if (path.includes("/booster-earnings?")) return earnings.promise;
    if (path.endsWith("/refunds")) return Promise.resolve({ transfers: [] });
    if (path.endsWith("/payments"))
      return Promise.reject(new Error("Payment unavailable"));
    return Promise.resolve(paid);
  });
  mount("payment");
  expect(await screen.findByText("Loading order…")).toBeVisible();
  await act(async () => {
    cases.resolve({ cases: [] });
    await cases.promise;
  });
  expect(screen.queryByRole("heading", { name: "Payment & cases" })).toBeNull();
  await act(async () => {
    earnings.resolve({ earnings: [] });
    await earnings.promise;
  });
  expect(
    await screen.findByRole("heading", { name: "Payment & cases" }),
  ).toBeVisible();
  expect(screen.getByText("No case on this order.")).toBeVisible();
});

it("links the order's customer to their profile (#527)", async () => {
  vi.mocked(get).mockResolvedValue({
    ...detail,
    customer: { id: "cust-1", name: "Pat Buyer" },
  });
  mount();
  expect(
    await screen.findByRole("link", { name: "Pat Buyer" }),
  ).toHaveAttribute("href", "/admin/customers/cust-1");
});

it("leaves the lost connection to the page's notice and reads again once it is back (#907)", async () => {
  let down = false;
  vi.mocked(get).mockImplementation(() =>
    down
      ? Promise.reject(new TypeError("Failed to fetch"))
      : Promise.resolve(detail),
  );
  mount();
  await screen.findByLabelText("Quote draft");
  down = true;
  fireEvent(document, new Event("visibilitychange"));
  const quiet = () => screen.queryByText(/couldn't refresh this order/);
  await waitFor(() => {
    expect(quiet()).toBeVisible();
  });
  const lost = {
    phase: "lost" as const,
    trying: false,
    tries: 0,
    closesAt: null,
    entry: false,
    retry: vi.fn(),
    dismiss: vi.fn(),
  };
  act(() => {
    setConnection(lost);
  });
  expect(quiet()).toBeNull();
  expect(screen.getByLabelText("Quote draft")).toBeVisible();
  act(() => {
    setConnection({ ...lost, phase: "back" });
  });
  // Still failing after that: the page says so itself again.
  expect(quiet()).toBeVisible();
  down = false;
  fireEvent(window, new Event(reconnectedEvent));
  await waitFor(() => {
    expect(quiet()).toBeNull();
  });
  act(() => {
    setConnection(null);
  });
});
