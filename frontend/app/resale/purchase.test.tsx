import "../../tests/dialog";
import {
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
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { AccountProduct } from "./market";
import type { PublicListing } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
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
      </Routes>
    </MemoryRouter>
  );
  const rendered = render(view());
  return () => {
    rendered.rerender(view());
  };
}
it("separates inspection from explicit purchase acceptance without creating an order", async () => {
  mount();
  expect(
    screen.queryByRole("button", { name: "Reserve and continue to payment" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Review purchase" }));
  expect(
    screen.getByRole("heading", { name: "Review your order" }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Review your order" }),
  ).toHaveFocus();
  const reserve = screen.getByRole("button", {
    name: "Reserve and continue to payment",
  });
  expect(reserve).toBeEnabled();
  fireEvent.click(reserve);
  const consent = screen.getByRole("checkbox");
  await waitFor(() => expect(consent).toHaveFocus());
  expect(consent).toHaveAccessibleDescription(
    "Accept the price and terms to reserve this account.",
  );
  expect(post).not.toHaveBeenCalled();
  expect(
    screen.queryByRole("button", { name: "Back to account listing" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close form" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { level: 1, name: listing.product.title }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Review purchase" })).toHaveFocus();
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
    if (!direct)
      fireEvent.click(screen.getByRole("button", { name: "Review purchase" }));
    const review = screen.getByRole("dialog", {
      name: "Review your order",
    });
    const fee = within(review).getByText(/includes USD 2.50 buyer commission/i);
    expect(fee).toBeVisible();
    const breakdown = within(review).getByLabelText("Account price breakdown");
    expect(breakdown).not.toBeVisible();
    fireEvent.click(fee);
    expect(breakdown).toBeVisible();
    expect(breakdown).toHaveTextContent("Account priceUSD 49.99");
    expect(breakdown).toHaveTextContent("Buyer commission (5%)USD 2.50");
    expect(breakdown).toHaveTextContent("Total to payUSD 52.49");
    expect(
      within(review).getByRole("button", {
        name: "Reserve and continue to payment",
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
  const fee = within(review).getByText(/includes USD 9.00 buyer commission/i);
  expect(fee).toBeVisible();
  fireEvent.click(fee);
  expect(
    within(review).getByLabelText("Account price breakdown"),
  ).toHaveTextContent("Buyer commission (5%)USD 9.00");
  expect(review.querySelector(".purchase-review-total")).toHaveTextContent(
    "189.00",
  );
});
it("keeps a historical purchase total without inventing a commission", () => {
  mount("?step=review");
  const review = screen.getByRole("dialog", {
    name: "Review your order",
  });
  expect(
    within(review).queryByLabelText("Account price breakdown"),
  ).not.toBeInTheDocument();
  expect(review.querySelector(".account-total > strong")).toHaveTextContent(
    "USD 50.00",
  );
  expect(within(review).getByText("50.00")).toBeVisible();
});
it("recovers a saved purchase after a lost response instead of creating a second reservation", async () => {
  let saved = false;
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path === "/auth/session"
        ? session
        : { order_id: saved ? "saved-order" : "" },
    ),
  );
  vi.mocked(post).mockImplementation(() => {
    saved = true;
    return Promise.reject(new Error("Lost response"));
  });
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Review purchase" }));
  fireEvent.click(
    screen.getByLabelText("I accept the price, buyer terms and site terms."),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Reserve and continue to payment" }),
  );
  const savedHeading = await screen.findByRole("heading", {
    name: "Your request was saved",
  });
  // The hidden form's portaled review must not stay on top of the recovery.
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  expect(savedHeading).toHaveFocus();
  expect(post).toHaveBeenCalledOnce();
  expect(vi.mocked(post).mock.calls[0]?.[1]).toEqual(
    expect.objectContaining({
      release_id: listing.release_id,
      currency: "USD",
      expected_amount: "5000",
      accept_terms: true,
      terms_version: "terms-v1",
    }),
  );
  fireEvent.click(screen.getByRole("link", { name: "View your saved order" }));
  await screen.findByRole("heading", { name: "Saved order" });
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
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
        loader: async ({ request }) => {
          if (new URL(request.url).searchParams.has("request")) {
            heldNavigation = true;
            await held;
          }
          return null;
        },
      },
      { path: "/orders/:id", element: <h1>Saved order</h1> },
    ],
    { initialEntries: ["/accounts/" + listing.id] },
  );
  vi.mocked(post).mockResolvedValue({ order: { id: "new-order" } });
  render(<RouterProvider router={router} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Review purchase" }),
  );
  fireEvent.click(
    await screen.findByLabelText(
      "I accept the price, buyer terms and site terms.",
    ),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Reserve and continue to payment" }),
  );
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
  expect(router.state.location.search).toBe("?section=payment");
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
      screen.queryByRole("button", { name: "Reserve and continue to payment" }),
    ).not.toBeInTheDocument();
    if (state === "loading")
      expect(screen.getByRole("status")).toHaveTextContent("Checking sign-in");
    else
      expect(
        screen.getByRole("button", { name: "Check sign-in again" }),
      ).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  },
);

it("shows the purchase action beside its total without requiring a read through all terms", () => {
  mount();
  const purchase = screen.getByRole("region", {
    name: "Purchase this account",
  });
  expect(purchase.querySelector(".account-total > strong")).toHaveTextContent(
    "USD 50.00",
  );
  expect(within(purchase).getByText("50.00")).toBeVisible();
  expect(within(purchase).getByText("Delivery in 1–24 hours")).toBeVisible();
  expect(within(purchase).getByText("After verified payment")).toBeVisible();
  expect(screen.getByText("Exact sale terms")).not.toBeVisible();
  expect(
    within(purchase).getByRole("button", {
      name: "Review purchase",
    }),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("does not allow an unavailable account to be reserved through a direct review link", () => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : { ...listing, state: "sold" },
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  mount("?step=review");
  expect(screen.getByRole("status")).toHaveTextContent("This account is sold");
  expect(
    screen.queryByRole("button", { name: /Reserve and continue/ }),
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
    screen.queryByRole("button", { name: /Reserve and continue/ }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it.each(["", "replacement"])(
  "binds consent to the current discount and blocks stale availability during refresh (%s)",
  (nextToken) => {
    let currentToken = "first";
    let loading = false;
    vi.mocked(useResource).mockImplementation((path) => ({
      data:
        path === "/auth/session"
          ? session
          : {
              ...listing,
              price: {
                currency: "USD",
                amount_minor: currentToken ? "4500" : "5000",
                original_minor: "5000",
                ...(currentToken && {
                  discount: {
                    token: currentToken,
                    percent_off: 10,
                    amount_off_minor: "500",
                  },
                }),
              },
            },
      error: null,
      loading: path !== "/auth/session" && loading,
      reload: vi.fn(),
    }));
    const update = mount("?step=review");
    const box = screen.getByRole("checkbox");
    const reserve = screen.getByRole("button", {
      name: "Reserve and continue to payment",
    });
    fireEvent.click(box);
    expect(reserve).toBeEnabled();
    loading = true;
    update();
    expect(reserve).toBeDisabled();
    currentToken = nextToken;
    loading = false;
    update();
    expect(box).not.toBeChecked();
    expect(reserve).toBeEnabled();
    fireEvent.click(reserve);
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(post).not.toHaveBeenCalled();
  },
);

it("says what happens next and keeps every account term closed in the review", () => {
  mount("?step=review");
  const dialog = screen.getByRole("dialog", {
    name: "Review your order",
  });
  expect(
    within(dialog).getByText(/PLAYORA wallet before the deadline/),
  ).toBeVisible();
  expect(
    within(dialog).getByText(/1–24 hours after verified payment/),
  ).toBeVisible();
  expect(
    within(dialog).getByText(/48 hours after you acknowledge delivery/),
  ).toBeVisible();
  expect(
    within(dialog).getByText(listing.product.description),
  ).not.toBeVisible();
  for (const text of ["Exact sale terms", "Secure transfer", "Dispute terms"])
    expect(
      within(dialog).getByText(text).closest("details"),
    ).not.toHaveAttribute("open");
  expect(
    within(dialog).getByRole("link", { name: /Site terms/ }),
  ).toHaveAttribute("target", "_blank");
});
