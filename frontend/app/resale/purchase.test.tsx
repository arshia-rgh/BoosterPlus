import "../../tests/dialog";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  MemoryRouter,
  Routes,
  Route,
  RouterProvider,
  createMemoryRouter,
} from "react-router";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { notifySession } from "../identity/portal";
import { useResource } from "../orders/resource";
import { AccountProduct } from "./account-product";
import type { PublicListing } from "./model";
/** The in-page step primary; the phone action bar repeats it (§7.5). */
const panelContinue = () =>
  within(
    screen.getByRole("region", { name: "Purchase this account" }),
  ).getByRole("button", { name: "Continue" });
import { anotherPersonSignedIn } from "../../tests/another-person";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
  reachable: () => Promise.resolve(true),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../orders/favorites", () => ({ FavoriteButton: () => null }));
vi.mock("../availability/accounts", () => ({ default: () => null }));
const listing: PublicListing = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  release_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  game: "Game",
  slug: "game",
  state: "published",
  images: [],
  product: {
    title: "Reviewed account",
    description: "Published attributes only",
    region: "Europe",
    rank: "Advanced",
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: "5000",
    sale_terms: "Exact sale terms",
    transfer_requirements: "Secure transfer",
    dispute_terms: "Dispute terms",
    acknowledgement_terms: "Confirm receipt",
    dispute_hours: 48,
    delivery_min_hours: 1,
    delivery_max_hours: 24,
  },
};
const session = {
  user: { id: "buyer" },
  mfa_required: false,
  terms_version: "terms-v1",
};
beforeEach(() => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : listing,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(path === "/auth/session" ? session : { order_id: "" }),
  );
});
afterEach(() => vi.clearAllMocks());
function mount(search = "") {
  const view = () => (
    <MemoryRouter initialEntries={["/accounts/" + listing.id + search]}>
      <Routes>
        <Route path="/accounts/:id" element={<AccountProduct />} />
        <Route path="/orders/:id" element={<h1>Saved order</h1>} />
        <Route path="/orders/:id/:section" element={<h1>Saved order</h1>} />
      </Routes>
    </MemoryRouter>
  );
  const rendered = render(view());
  return () => {
    rendered.rerender(view());
  };
}
/** Browsers drop the focus of a button that turns disabled; jsdom doesn't. */
function dropFocus() {
  const other = document.body.appendChild(document.createElement("input"));
  other.focus();
  other.remove();
}
it("focuses recovery after a refused reading and the purchase once it works", () => {
  const reload = vi.fn();
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  let loading = false;
  let failure: Error | null = Object.assign(new APIError("Unavailable"), {
    status: 403,
  });
  vi.mocked(useResource).mockImplementation((path) =>
    path === "/auth/session"
      ? { data: session, loading: false, error: null, reload }
      : { data: failure ? null : listing, loading, error: failure, reload },
  );
  const rerender = mount();
  expect(screen.queryByText(listing.product.title)).toBeNull();
  expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
  const retry = screen.getByRole("button", { name: "Try again" });
  retry.focus();
  fireEvent.click(retry);
  loading = true;
  rerender();
  dropFocus();
  loading = false;
  rerender();
  expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus();
  expect(scroll).toHaveBeenCalledWith({ block: "center" });
  fireEvent.click(retry);
  loading = true;
  rerender();
  dropFocus();
  loading = false;
  failure = null;
  rerender();
  expect(
    screen.getByRole("heading", { name: "Purchase this account" }),
  ).toHaveFocus();
  expect(reload).toHaveBeenCalledTimes(2);
  expect(post).not.toHaveBeenCalled();
});

it("shows nothing of an account that is gone, only the way back", () => {
  let failure: Error | null = null;
  vi.mocked(useResource).mockImplementation((path) =>
    path === "/auth/session"
      ? { data: session, loading: false, error: null, reload: vi.fn() }
      : { data: listing, loading: false, error: failure, reload: vi.fn() },
  );
  const view = () => (
    <MemoryRouter initialEntries={["/" + listing.id]}>
      <Routes>
        <Route path="/:id" element={<AccountProduct gameSlug="game" />} />
      </Routes>
    </MemoryRouter>
  );
  const { rerender } = render(view());
  expect(
    screen.getByRole("heading", { name: listing.product.title }),
  ).toBeVisible();
  failure = Object.assign(new APIError("Unavailable"), { status: 404 });
  rerender(view());
  expect(
    screen.getByRole("heading", { name: "This option is unavailable" }),
  ).toBeVisible();
  expect(screen.queryByText(listing.product.title)).toBeNull();
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(
    screen.getByRole("link", { name: "Back to game services" }),
  ).toHaveAttribute("href", `/games/${listing.slug}`);
});

it("reads the account again when the person comes back to the page", async () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
  const reload = vi.fn();
  vi.mocked(useResource).mockImplementation((path) =>
    path === "/auth/session"
      ? { data: session, loading: false, error: null, reload: vi.fn() }
      : { data: listing, loading: false, error: null, reload },
  );
  mount();
  expect(screen.queryByRole("button", { name: /Refresh/ })).toBeNull();
  now.mockReturnValue(1_031_000);
  fireEvent(window, new Event("focus"));
  await waitFor(() => {
    expect(reload).toHaveBeenCalledTimes(1);
  });
  now.mockRestore();
});

it("keeps the page but not the purchase when reading it again fails", () => {
  let failure: Error | null = null;
  const reload = vi.fn();
  vi.mocked(useResource).mockImplementation((path) =>
    path === "/auth/session"
      ? { data: session, loading: false, error: null, reload }
      : { data: listing, loading: false, error: failure, reload },
  );
  const rerender = mount();
  failure = Object.assign(new APIError("Unavailable"), { status: 503 });
  rerender();
  expect(
    screen.getByRole("heading", { name: listing.product.title }),
  ).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "The account didn’t load.",
  );
  expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalledOnce();
  failure = null;
  rerender();
  expect(panelContinue()).toBeVisible();
});

it("offers retry without taking focus on an initial listing error", () => {
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: new Error("Unavailable"),
    loading: false,
    reload: vi.fn(),
  });
  mount("?step=review");
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  expect(document.body).toHaveFocus();
  expect(
    screen.queryByRole("button", { name: "Continue to payment" }),
  ).toBeNull();
});

it("separates inspection from explicit purchase acceptance without creating an order", async () => {
  mount();
  expect(
    screen.queryByRole("button", { name: "Continue to payment" }),
  ).not.toBeInTheDocument();
  fireEvent.click(panelContinue());
  expect(
    screen.getByRole("heading", { name: "Reserve this exact account" }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Reserve this exact account" }),
  ).toHaveFocus();
  const reserve = screen.getByRole("button", {
    name: "Continue to payment",
  });
  expect(reserve).toBeEnabled();
  fireEvent.click(reserve);
  const consent = screen.getByRole("checkbox");
  await waitFor(() => expect(consent).toHaveFocus());
  expect(consent).toHaveAccessibleDescription("Tick this box to continue.");
  expect(post).not.toHaveBeenCalled();
  expect(
    screen.queryByRole("button", { name: "Back to account listing" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close form" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { level: 1, name: listing.product.title }),
  ).toBeVisible();
  expect(panelContinue()).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
});
it.each([false, true])(
  "discloses the complete buyer price before consent (direct=%s)",
  (direct) => {
    const priced = structuredClone(listing);
    priced.product.amount_minor = "5249";
    priced.product.commission = {
      version: "account_commission_v1",
      base_minor: "4999",
      fee_minor: "250",
      total_minor: "5249",
    };
    vi.mocked(useResource).mockImplementation((path) => ({
      data: path === "/auth/session" ? session : priced,
      error: null,
      loading: false,
      reload: vi.fn(),
    }));
    mount(direct ? "?step=review" : "");
    if (!direct) fireEvent.click(panelContinue());
    const review = screen.getByRole("dialog", {
      name: "Reserve this exact account",
    });
    // The breakdown is part of what is accepted, so it is shown, not hidden.
    const breakdown = within(review).getByLabelText("Account price breakdown");
    expect(breakdown).toBeVisible();
    expect(breakdown.closest(".disclosure")).toBeNull();
    expect(breakdown).toHaveTextContent("Account priceUSD 49.99");
    expect(breakdown).toHaveTextContent("Buyer commission (5%)USD 2.50");
    expect(breakdown).toHaveTextContent("Total priceUSD 52.49");
    expect(
      within(review).getByRole("button", {
        name: "Continue to payment",
      }),
    ).toBeEnabled();
    expect(post).not.toHaveBeenCalled();
  },
);
it("states the fee on the discounted price in the receipt and its breakdown", () => {
  const priced = structuredClone(listing);
  priced.product.amount_minor = "21000";
  priced.product.commission = {
    version: "account_commission_v1",
    base_minor: "20000",
    fee_minor: "1000",
    total_minor: "21000",
  };
  priced.price = {
    currency: "USD",
    amount_minor: "18900",
    original_minor: "21000",
    discount: { percent_off: 10, amount_off_minor: "2100", token: "sale" },
  };
  priced.price_breakdown = {
    base_minor: "20000",
    fee_minor: "1000",
    discount_minor: "2000",
    discounted_base_minor: "18000",
    discounted_fee_minor: "900",
    saving_minor: "2100",
    total_minor: "18900",
    original_total_minor: "21000",
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : priced,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  mount("?step=review");
  const review = screen.getByRole("dialog");
  const breakdown = within(review).getByLabelText("Account price breakdown");
  expect(breakdown).toBeVisible();
  expect(breakdown).toHaveTextContent("Buyer commission (5%)USD 9.00");
  expect(breakdown).toHaveTextContent("Total priceUSD 189.00");
});
it("keeps a historical purchase total without inventing a commission", () => {
  mount("?step=review");
  const review = screen.getByRole("dialog", {
    name: "Reserve this exact account",
  });
  expect(review).toHaveTextContent("Total priceUSD 50.00");
  expect(review).not.toHaveTextContent(/commission/i);
});
it("opens the order it finds when a lost reservation is sent again", async () => {
  vi.mocked(post)
    .mockRejectedValueOnce(new Error("Lost response"))
    .mockResolvedValueOnce({ order: { id: "saved-order" } });
  mount("?step=review");
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Retry reservation" }),
  );
  await screen.findByRole("heading", { name: "Saved order" });
  const [first, second] = vi.mocked(post).mock.calls;
  expect(first?.[1]).toEqual(
    expect.objectContaining({
      release_id: listing.release_id,
      currency: "USD",
      expected_amount: "5000",
      accept_terms: true,
      terms_version: "terms-v1",
    }),
  );
  // The same reference and content: the server answers with the first order.
  expect(second).toEqual(first);
});

const reference = "8a4859fc-9e07-4466-b3c5-18bae279e35e";
it("shows a saved order in place of the form after a reload", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path === "/auth/session" ? session : { order_id: "saved-order" },
    ),
  );
  mount("?step=review&request=" + reference);
  const heading = await screen.findByRole("heading", {
    name: "Your request was saved",
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(heading).toHaveFocus();
  expect(
    screen.queryByRole("button", { name: "Continue" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "View your saved order" }),
  ).toHaveAttribute("href", "/orders/saved-order");
  fireEvent.click(
    screen.getByRole("button", { name: "Start a separate new request" }),
  );
  await waitFor(() => {
    expect(panelContinue()).toBeVisible();
  });
  expect(screen.queryByText("Your request was saved")).toBeNull();
  expect(post).not.toHaveBeenCalled();
});

it("closes the review and speaks of the account when no saved order is found", async () => {
  mount("?step=review&request=" + reference);
  expect(
    await screen.findByText(/Otherwise, review the account again below/),
  ).toBeVisible();
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Resume your request" }),
    ).toHaveFocus();
  });
  // The form is under the card, and opens the review again.
  fireEvent.click(panelContinue());
  expect(screen.getByRole("dialog")).toBeVisible();
});

it("commits the request reference to the address before submitting", async () => {
  let commit = () => {};
  const held = new Promise<void>((resolve) => {
    commit = resolve;
  });
  let heldNavigation = false;
  const router = createMemoryRouter(
    [
      {
        path: "/accounts/:id",
        element: <AccountProduct />,
        shouldRevalidate: () => true,
        loader: async ({ request }) => {
          if (new URL(request.url).searchParams.has("request")) {
            heldNavigation = true;
            await held;
          }
          return null;
        },
      },
      { path: "/orders/:id", element: <h1>Saved order</h1> },
      { path: "/orders/:id/:section", element: <h1>Saved order</h1> },
    ],
    { initialEntries: ["/accounts/" + listing.id] },
  );
  vi.mocked(post).mockResolvedValue({ order: { id: "new-order" } });
  render(<RouterProvider router={router} />);
  await screen.findByRole("region", { name: "Purchase this account" });
  fireEvent.click(panelContinue());
  fireEvent.click(
    await screen.findByLabelText(
      "I accept the price, buyer terms and site terms.",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await waitFor(() => {
    expect(heldNavigation).toBe(true);
  });
  expect(router.state.location.search).not.toContain("request=");
  expect(get).not.toHaveBeenCalledWith(
    expect.stringContaining("/me/order-requests/"),
    expect.anything(),
    "customer",
  );
  expect(post).not.toHaveBeenCalled();
  commit();
  await screen.findByRole("heading", { name: "Saved order" });
  expect(post).toHaveBeenCalledOnce();
  const reference = (
    vi.mocked(post).mock.calls[0]?.[1] as { request_key: string }
  ).request_key;
  expect(reference).toMatch(/^[0-9a-f-]{36}$/);
  // The Payment section is a path (03 §3.1).
  expect(router.state.location.pathname).toMatch(/\/payment$/);
  expect(router.state.location.state).toEqual({ focusPayment: true });
});

it.each(["loading", "failed"])(
  "does not flash sign-in or reservation actions while session is %s",
  (state) => {
    vi.mocked(useResource).mockImplementation((path) => ({
      data: path === "/auth/session" ? null : listing,
      error:
        path === "/auth/session" && state === "failed"
          ? new Error("Offline")
          : null,
      loading: path === "/auth/session" && state === "loading",
      reload: vi.fn(),
    }));
    mount("?step=review");
    expect(
      screen.queryByRole("link", { name: "Sign in to reserve this account" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Continue to payment" }),
    ).not.toBeInTheDocument();
    if (state === "loading")
      expect(
        screen.getByText(/^Checking sign-in/).closest("[role=status]"),
      ).not.toBeNull();
    else
      expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  },
);

it("shows the purchase action beside its total without requiring a read through all terms", () => {
  mount();
  const purchase = screen.getByRole("region", {
    name: "Purchase this account",
  });
  expect(
    within(purchase).getByText("Total price").nextSibling,
  ).toHaveTextContent("USD 50.00");
  expect(
    within(purchase).getByText(
      "Delivery in 1–24 hours. Nothing is reserved or charged yet.",
    ),
  ).toBeVisible();
  expect(screen.getByText("Exact sale terms")).not.toBeVisible();
  expect(
    within(purchase).getByRole("button", {
      name: "Continue",
    }),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("does not allow an unavailable account to be reserved through a direct review link", () => {
  const sold = { ...listing, state: "sold" };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : sold,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  mount("?step=review");
  expect(screen.getByText("This account has been sold.")).toBeVisible();
  expect(screen.getByText("Sold")).toHaveClass("status-pill");
  expect(
    screen.getByRole("link", { name: "See other accounts" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Ask about this account" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Continue to payment/ }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it("preserves sign-in return to the same exact account review", () => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? { ...session, user: null } : listing,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  mount("?step=review");
  expect(
    screen.getByRole("link", { name: "Sign in to reserve this account" }),
  ).toHaveAttribute(
    "href",
    `/login?returnTo=${encodeURIComponent(`/accounts/${listing.id}?step=review`)}`,
  );
  expect(
    screen.queryByRole("button", { name: /Continue to payment/ }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it.each(["", "replacement"])(
  "binds consent to the current discount and blocks stale availability during refresh (%s)",
  (nextToken) => {
    let currentToken = "first";
    let loading = false;
    const priced = (token: string) => ({
      ...listing,
      price: {
        currency: "USD",
        amount_minor: token ? "4500" : "5000",
        original_minor: "5000",
        ...(token && {
          discount: { token, percent_off: 10, amount_off_minor: "500" },
        }),
      },
    });
    let current = priced(currentToken);
    vi.mocked(useResource).mockImplementation((path) => ({
      data: path === "/auth/session" ? session : current,
      error: null,
      loading: path !== "/auth/session" && loading,
      reload: vi.fn(),
    }));
    const update = mount("?step=review");
    const box = screen.getByRole("checkbox");
    const reserve = screen.getByRole("button", {
      name: "Continue to payment",
    });
    fireEvent.click(box);
    expect(reserve).toBeEnabled();
    loading = true;
    update();
    expect(reserve).toBeDisabled();
    currentToken = nextToken;
    current = priced(currentToken);
    loading = false;
    update();
    expect(box).not.toBeChecked();
    expect(reserve).toBeEnabled();
    fireEvent.click(reserve);
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(post).not.toHaveBeenCalled();
  },
);

it("says what happens next and shows every accepted account term in the consent box", () => {
  mount("?step=review");
  const dialog = screen.getByRole("dialog", {
    name: "Reserve this exact account",
  });
  expect(
    within(dialog).getByText(
      "After payment you get the account details in your order, then an inspection window of 48 hours.",
    ),
  ).toBeVisible();
  // Accepted terms are never in a disclosure (DESIGN §6.9).
  const box = within(dialog).getByRole("region", {
    name: "Buyer terms",
  });
  for (const text of [
    "Exact sale terms",
    "Secure transfer",
    "Dispute terms",
    "Confirm receipt",
    /inspection period does not end your protected/,
  ]) {
    expect(within(box).getByText(text)).toBeVisible();
    expect(within(box).getByText(text).closest(".disclosure")).toBeNull();
  }
  const site = within(dialog).getByRole("link", {
    name: "site terms",
  });
  expect(site).toHaveAttribute("target", "_blank");
  expect(site).toHaveAttribute("href", "/terms?version=terms-v1");
});
it("steps back from the review to the buy card, which has no fixed phone bar", () => {
  mount();
  expect(document.querySelector(".mobile-action-bar")).toBeNull();
  fireEvent.click(panelContinue());
  const dialog = screen.getByRole("dialog");
  // No step bar (owner, card #562): the footer has the one way back.
  expect(within(dialog).queryByRole("list", { name: /steps/i })).toBeNull();
  expect(within(dialog).queryByRole("button", { name: /go back/ })).toBeNull();
  fireEvent.click(within(dialog).getByRole("button", { name: "Back" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(panelContinue()).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
});

it("never says a reservation failed when its answer was lost, also the second time (#916)", async () => {
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("That didn't go through. Try again."), {
      status: 503,
    }),
  );
  mount("?step=review");
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  const unknown = /We don’t know yet whether your reservation went through/;
  for (const sends of [1, 2]) {
    const retry = await screen.findByRole("button", {
      name: "Retry reservation",
    });
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(sends);
      expect(retry).not.toHaveAttribute("aria-busy");
    });
    expect(screen.getByText(unknown)).toBeVisible();
    expect(screen.queryByText(/didn.t go through/)).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeDisabled();
    expect(
      screen.getByRole("link", { name: "Check my orders" }),
    ).toHaveAttribute("href", "/orders");
    if (sends === 1) fireEvent.click(retry);
  }
  const keys = vi
    .mocked(post)
    .mock.calls.map(
      ([, body]) => (body as { request_key: string }).request_key,
    );
  expect(keys[0]).toBe(keys[1]);
});

it("does not call the order failed when the check for it fails after a reload (#916)", async () => {
  vi.mocked(get).mockImplementation((path) =>
    path === "/auth/session"
      ? Promise.resolve(session)
      : Promise.reject(
          Object.assign(new APIError("That didn’t go through."), {
            status: 503,
          }),
        ),
  );
  mount("?request=" + reference);
  expect(
    await screen.findByText(
      "We couldn’t check whether your request was saved. Check again before you order.",
    ),
  ).toBeVisible();
  expect(screen.queryByText(/didn.t go through/)).not.toBeInTheDocument();
});

it.each<[string, { release_id?: string; amount?: string; state?: string }]>([
  ["its price changed", { release_id: "new-release", amount: "6000" }],
  ["the account became reserved", { state: "reserved" }],
])(
  "keeps the unknown result and the same request on the page when %s (#916)",
  async (_, change) => {
    let current = listing;
    vi.mocked(useResource).mockImplementation((path) => ({
      data: path === "/auth/session" ? session : current,
      error: null,
      loading: false,
      reload: vi.fn(),
    }));
    vi.mocked(post).mockRejectedValue(new Error("Lost response"));
    const rerender = mount("?step=review");
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to payment" }),
    );
    await screen.findByRole("button", { name: "Retry reservation" });
    current = {
      ...listing,
      state: change.state ?? listing.state,
      release_id: change.release_id ?? listing.release_id,
      product: {
        ...listing.product,
        amount_minor: change.amount ?? listing.product.amount_minor,
      },
    };
    rerender();
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    const panel = screen.getByRole("region", { name: "Purchase this account" });
    expect(within(panel).getByRole("alert")).toHaveTextContent(
      /We don’t know yet whether your reservation went through/,
    );
    expect(within(panel).queryByText(/is reserved/)).toBeNull();
    fireEvent.click(
      within(panel).getByRole("button", { name: "Retry reservation" }),
    );
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(2);
    });
    const [first, second] = vi.mocked(post).mock.calls;
    expect(second).toEqual(first);
  },
);

// 409: the price or terms changed. 404: someone else has just reserved it.
it.each([409, 404])(
  "stops when the account isn't as reviewed (%i): says so, unticks the consent and reads it again",
  async (status) => {
    const reload = vi.fn();
    vi.mocked(useResource).mockImplementation((path) => ({
      data: path === "/auth/session" ? session : listing,
      error: null,
      loading: false,
      reload,
    }));
    vi.mocked(post).mockRejectedValue(
      Object.assign(new APIError("Conflict"), { status }),
    );
    mount("?step=review");
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to payment" }),
    );
    await waitFor(() => {
      expect(
        screen.getByText(/couldn’t reserve this account with the details/),
      ).toBeVisible();
      // The review is hidden for a moment while it looks for a saved request.
      expect(screen.getByRole("dialog")).toBeVisible();
      expect(screen.getByRole("checkbox")).not.toBeChecked();
      // Not at the title, away from what the page has just said.
      expect(
        screen.getByRole("button", { name: "Continue to payment" }),
      ).toHaveFocus();
    });
    expect(reload).toHaveBeenCalled();
  },
);

it("gives the button its focus back once a slow second read has unlocked it", async () => {
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  let finish = () => {};
  vi.mocked(useResource).mockImplementation(function useSlowRead(path) {
    const [loading, setLoading] = useState(false);
    if (path === "/auth/session")
      return { data: session, error: null, loading: false, reload: vi.fn() };
    finish = () => {
      setLoading(false);
    };
    return {
      data: listing,
      error: null,
      loading,
      reload: () => {
        setLoading(true);
      },
    };
  });
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Conflict"), { status: 409 }),
  );
  mount("?step=review");
  fireEvent.click(await screen.findByRole("checkbox"));
  const send = () =>
    screen.getByRole("button", { name: "Continue to payment" });
  send().focus();
  fireEvent.click(send());
  // The window is back after its look for a saved request, still reading.
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Reserve this exact account" }),
    ).toHaveFocus();
  });
  expect(send()).toBeDisabled();
  // Long enough for the first try, on a button that is still locked.
  await act(() => new Promise((done) => setTimeout(done, 100)));
  expect(send()).not.toHaveFocus();
  // A later reading must not move the page under someone who reads on.
  scroll.mockClear();
  act(() => {
    finish();
  });
  await waitFor(() => {
    expect(send()).toHaveFocus();
  });
  expect(scroll).not.toHaveBeenCalled();
});

it("takes the focus to the sold sentence when the account was sold during the review", async () => {
  let current = listing;
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : current,
    error: null,
    loading: false,
    reload: () => {
      if (path !== "/auth/session") current = { ...listing, state: "sold" };
    },
  }));
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Conflict"), { status: 409 }),
  );
  const rerender = mount("?step=review");
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await waitFor(() => {
    expect(current.state).toBe("sold");
  });
  rerender();
  await waitFor(() => {
    expect(screen.getByText("This account has been sold.")).toHaveFocus();
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("says why a refused reservation was refused, and lets the buyer go on", async () => {
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Too many attempts."), { status: 429 }),
  );
  mount("?step=review");
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  // The review is hidden for a moment while it looks for a saved request.
  await waitFor(() => {
    expect(screen.getByRole("alert")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Continue to payment" }),
    ).toBeEnabled();
  });
  expect(screen.queryByText(/We don’t know yet/)).not.toBeInTheDocument();
});

it("does not reserve as someone who signed in in another tab, and says so (#862)", async () => {
  const writes = await anotherPersonSignedIn();
  mount("?step=review");
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  // The form is hidden for a moment while it looks for a saved request.
  await waitFor(() => {
    expect(
      screen.getByText(
        "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.",
      ),
    ).toBeVisible();
  });
  expect(writes).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it("offers an alert on a reserved account only", () => {
  mount();
  expect(screen.queryByRole("button", { name: "Get alerts" })).toBeNull();
  cleanup();
  const reserved = { ...listing, state: "reserved" };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : reserved,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  mount();
  expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Get alerts" }));
  expect(
    within(
      screen.getByRole("dialog", { name: "Account availability alerts" }),
    ).getByText(/if this account comes back for sale/),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("doesn’t say that another buyer holds an account the person may have reserved (#929)", async () => {
  const reserved = { ...listing, state: "reserved" };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : reserved,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  mount("?request=" + reference);
  expect(
    await screen.findByRole("heading", { name: "Resume your request" }),
  ).toBeVisible();
  expect(
    screen.getByText(
      "This account is reserved right now. It returns to the list if it isn’t paid for.",
    ),
  ).toBeVisible();
});

it("a question being written doesn't block the page while it looks for a saved request (#981)", async () => {
  mount("?request=" + reference);
  fireEvent.click(
    await screen.findByRole("button", { name: "Ask about this account" }),
  );
  const message = await screen.findByRole("textbox");
  fireEvent.change(message, { target: { value: "Is the email included?" } });
  const question = message.closest("dialog");
  expect(question).toHaveAttribute("open");
  vi.mocked(get).mockImplementation((path) =>
    path === "/auth/session"
      ? Promise.resolve(session)
      : Promise.reject(Object.assign(new APIError("down"), { status: 503 })),
  );
  act(() => {
    notifySession("customer");
  });
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "We couldn’t check whether your request was saved",
  );
  // Hidden but modal, it would make "Check saved request" unusable.
  expect(question).not.toHaveAttribute("open");
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(path === "/auth/session" ? session : { order_id: "" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Check saved request" }));
  await waitFor(() => {
    expect(question).toHaveAttribute("open");
  });
  expect(message).toHaveValue("Is the email included?");
});
