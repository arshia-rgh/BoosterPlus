import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import AccountOverview from "./overview";

const empty = {
  messages: [],
  more_messages: false,
  attention: [],
  active: [],
  upcoming: [],
  more_attention: false,
  more_active: false,
  more_upcoming: false,
};
const order = {
  id: "owned-order",
  version: 1,
  kind: "custom",
  state: "quoted",
  slug: "mlbb",
  service: "rank",
  package: "",
  variant: "",
  game_name: "Mobile Legends",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};
afterEach(() => vi.unstubAllGlobals());
it("shows a useful empty state without fictional wallet or success data", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            path.endsWith("/me/overview")
              ? empty
              : { conversations: [], next: "" },
          ),
        ),
      ),
    ),
  );
  render(
    <MemoryRouter>
      <AccountOverview />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { name: "Your wallet" })).toBeVisible();
  expect(screen.getByText("Loading your work…")).toBeVisible();
  await screen.findByRole("heading", { name: "No active orders" });
  expect(screen.getByRole("link", { name: "Browse games" })).toHaveAttribute(
    "href",
    "/games",
  );
  expect(
    screen.queryByText(/USD 0.00|paid successfully/i),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/↗/)).not.toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: /messages/i })).toBeNull();
});
it("distinguishes quote review, active work and proposed sessions", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            path.endsWith("/me/overview")
              ? {
                  ...empty,
                  attention: [order],
                  active: [{ ...order, id: "other", state: "submitted" }],
                  upcoming: [
                    {
                      id: "session",
                      order_id: order.id,
                      state: "proposed",
                      starts_at: "2026-01-01T10:00:00Z",
                      ends_at: "2026-01-01T11:00:00Z",
                      timezone: "UTC",
                    },
                  ],
                }
              : { conversations: [], next: "" },
          ),
        ),
      ),
    ),
  );
  render(
    <MemoryRouter>
      <AccountOverview />
    </MemoryRouter>,
  );
  const action = await screen.findByText("Review your quote");
  expect(action.tagName).toBe("STRONG");
  const status = screen.getByText("Waiting for our review");
  expect(status.closest("strong")).toBeNull();
  expect(screen.getByText("Proposed · awaiting confirmation")).toBeVisible();
  expect(screen.queryByText("Confirmed session")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Active orders" })).toBeVisible();
});
it("does not turn unavailable work into an empty account and supports retry", async () => {
  let fail = true;
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) =>
      path.endsWith("/me/overview") && fail
        ? Promise.reject(new Error("private database detail"))
        : Promise.resolve(
            new Response(
              JSON.stringify(
                path.endsWith("/me/overview")
                  ? empty
                  : { conversations: [], next: "" },
              ),
            ),
          ),
    ),
  );
  render(
    <MemoryRouter>
      <AccountOverview />
    </MemoryRouter>,
  );
  await screen.findByRole("heading", {
    name: "Your orders and messages didn’t load",
  });
  expect(
    screen.queryByRole("heading", { name: "No active orders" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/private database/)).not.toBeInTheDocument();
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "No active orders" });
});
it("discards an old account's delayed result after identity remount", async () => {
  let finish: ((value: Response) => void) | undefined;
  let first = true;
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) => {
      if (path.endsWith("/me/overview") && first) {
        first = false;
        return new Promise<Response>((resolve) => {
          finish = resolve;
        });
      }
      return Promise.resolve(
        new Response(
          JSON.stringify(
            path.endsWith("/me/overview")
              ? empty
              : { conversations: [], next: "" },
          ),
        ),
      );
    }),
  );
  const view = render(
    <MemoryRouter>
      <AccountOverview key="first" />
    </MemoryRouter>,
  );
  view.rerender(
    <MemoryRouter>
      <AccountOverview key="second" />
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { name: "No active orders" });
  finish?.(
    new Response(
      JSON.stringify({
        ...empty,
        attention: [{ ...order, game_name: "Private previous account" }],
      }),
    ),
  );
  await waitFor(() =>
    expect(
      screen.queryByText("Private previous account"),
    ).not.toBeInTheDocument(),
  );
});
const wallet = {
  available_minor: "12850",
  held_minor: "2500",
  frozen: false,
  promo_available_minor: "2000",
  pending_earnings_minor: "0",
  version: 1,
  eligible_promo_by_category: { shop: "2000", accounts: "0", boosting: "2000" },
};
function respond(overview: unknown, balance: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) =>
      Promise.resolve(
        balance === null && path.endsWith("/wallet/balance")
          ? new Response("{}", { status: 503 })
          : new Response(
              JSON.stringify(
                path.endsWith("/me/overview")
                  ? overview
                  : path.endsWith("/wallet/balance")
                    ? balance
                    : { conversations: [], next: "" },
              ),
            ),
      ),
    ),
  );
  render(
    <MemoryRouter>
      <AccountOverview />
    </MemoryRouter>,
  );
}
it("keeps the work before the wallet and shows reported progress", async () => {
  respond(
    {
      ...empty,
      active: [{ ...order, id: "working", state: "in_progress" }],
      progress: [
        {
          order_id: "working",
          reported_percent: 45,
          updated_at: "2026-01-01T00:00:00Z",
        },
      ],
    },
    wallet,
  );
  const active = await screen.findByRole("heading", { name: "Active orders" });
  const card = screen.getByRole("heading", { name: "Your wallet" });
  expect(
    active.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByText("45% reported")).toBeVisible();
  expect(
    screen.getByRole("link", { name: /View order working .* 45% reported$/ }),
  ).toHaveAttribute("href", expect.stringContaining("/orders/working"));
});
it("hides empty money rows and keeps zero cash plain", async () => {
  respond(empty, {
    ...wallet,
    available_minor: "0",
    held_minor: "0",
    promo_available_minor: "0",
    eligible_promo_by_category: { shop: "0", accounts: "0", boosting: "0" },
  });
  const figure = await screen.findByText("USD 0.00");
  expect(figure).toHaveClass("is-zero");
  expect(screen.queryByText(/held for withdrawals/)).not.toBeInTheDocument();
  expect(screen.queryByText("Spending credit")).not.toBeInTheDocument();
});
it("keeps the complete spending credit terms behind Credit details", async () => {
  respond(empty, wallet);
  await screen.findByText("Spending credit");
  expect(screen.getByText("USD 25.00 held for withdrawals")).toBeVisible();
  expect(screen.getByText("Cannot be withdrawn")).toBeVisible();
  expect(screen.getByText(/has no expiry/)).not.toBeVisible();
  fireEvent.click(screen.getByText("Credit details"));
  expect(
    screen.getAllByText("Up to USD 20.00", { selector: "dd" }),
  ).toHaveLength(2);
  expect(screen.getByText(/has no expiry/)).toBeVisible();
  expect(screen.getByText(/not separate balances/)).toBeVisible();
});
it("shows the payment review once and disables Withdraw until the wallet is known", async () => {
  respond(empty, { ...wallet, frozen: true });
  expect(screen.getByRole("button", { name: "Withdraw" })).toBeDisabled();
  await screen.findByText(
    "Spending and withdrawals are paused for a payment review.",
  );
  expect(screen.getByRole("button", { name: "Withdraw" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Top up" })).toBeEnabled();
  expect(
    screen.getByText("Withdrawals are paused for a payment review."),
  ).toBeVisible();
});
it("gives the wallet its own retry when only the balance fails", async () => {
  respond(empty, null);
  await screen.findByText("Balance unavailable");
  expect(screen.getByRole("button", { name: "Refresh balance" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Withdraw" })).toBeDisabled();
});
it("shows a retry in progress on the same focused button and ignores more clicks", async () => {
  let attempts = 0;
  let answer: (value: Response) => void = () => undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) => {
      if (!path.endsWith("/me/overview"))
        return Promise.resolve(
          new Response(JSON.stringify({ conversations: [], next: "" })),
        );
      attempts += 1;
      if (attempts === 1)
        return Promise.resolve(new Response("{}", { status: 503 }));
      return new Promise<Response>((resolve) => {
        answer = resolve;
      });
    }),
  );
  render(
    <MemoryRouter>
      <AccountOverview />
    </MemoryRouter>,
  );
  const retry = await screen.findByRole("button", { name: "Try again" });
  retry.focus();
  fireEvent.click(retry);
  const busy = await screen.findByRole("button", { name: "Trying again…" });
  expect(busy).toBe(retry);
  expect(busy).toHaveAttribute("aria-disabled", "true");
  expect(busy).not.toBeDisabled();
  expect(busy).toHaveFocus();
  fireEvent.click(busy);
  expect(attempts).toBe(2);
  // The failure stays until the answer arrives, then the label returns.
  expect(
    screen.getByRole("heading", {
      name: "Your orders and messages didn’t load",
    }),
  ).toBeVisible();
  answer(new Response("{}", { status: 503 }));
  const again = await screen.findByRole("button", { name: "Try again" });
  expect(again).toBe(retry);
  expect(again).not.toHaveAttribute("aria-disabled");
  expect(again).toHaveFocus();
});
it("shows a balance refresh in progress and ignores more clicks", async () => {
  let attempts = 0;
  let answer: (value: Response) => void = () => undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) => {
      if (path.endsWith("/me/overview"))
        return Promise.resolve(new Response(JSON.stringify(empty)));
      if (!path.endsWith("/wallet/balance"))
        return Promise.resolve(
          new Response(JSON.stringify({ conversations: [], next: "" })),
        );
      attempts += 1;
      if (attempts === 1)
        return Promise.resolve(new Response("{}", { status: 503 }));
      return new Promise<Response>((resolve) => {
        answer = resolve;
      });
    }),
  );
  render(
    <MemoryRouter>
      <AccountOverview />
    </MemoryRouter>,
  );
  const refresh = await screen.findByRole("button", {
    name: "Refresh balance",
  });
  fireEvent.click(refresh);
  const busy = await screen.findByRole("button", {
    name: "Refreshing balance…",
  });
  expect(busy).toHaveAttribute("aria-disabled", "true");
  const sent = attempts;
  fireEvent.click(busy);
  expect(attempts).toBe(sent);
  answer(new Response("{}", { status: 503 }));
  await screen.findByRole("button", { name: "Refresh balance" });
});
it("refreshes the work when the page regains focus", async () => {
  respond(empty, wallet);
  await screen.findByRole("heading", { name: "No active orders" });
  const reads = () =>
    vi
      .mocked(fetch)
      .mock.calls.filter(([path]) => (path as string).endsWith("/me/overview"))
      .length;
  const before = reads();
  fireEvent(window, new Event("focus"));
  await waitFor(() => {
    expect(reads()).toBe(before + 1);
  });
});
