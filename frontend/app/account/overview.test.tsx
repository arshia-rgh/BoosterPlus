import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import {
  createMemoryRouter,
  MemoryRouter,
  Outlet,
  RouterProvider,
} from "react-router";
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
  // R-007: one placeholder while loading; the wallet panel waits for it.
  expect(screen.getByText("Loading your work…")).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Your wallet" })).toBeNull();
  await screen.findByRole("heading", { name: "Start with a game" });
  expect(screen.getByRole("heading", { name: "Your wallet" })).toBeVisible();
  // Without root navigation data the start panel falls back to the games.
  expect(screen.getByRole("link", { name: "Browse games" })).toHaveAttribute(
    "href",
    "/games",
  );
  expect(screen.getByRole("link", { name: "Message PLAYORA" })).toHaveAttribute(
    "href",
    "/support",
  );
  expect(
    screen.queryByText(/USD 0.00|paid successfully/i),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/↗/)).not.toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: /messages/i })).toBeNull();
  // Rail blocks without content are absent.
  expect(screen.queryByRole("heading", { name: "Next session" })).toBeNull();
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
  // R-075: the first upcoming session is the rail's "Next session".
  const session = screen.getByText("Proposed · awaiting confirmation");
  expect(session).toBeVisible();
  expect(
    screen.getByRole("complementary", { name: "Wallet and updates" }),
  ).toContainElement(session);
  expect(screen.getByRole("heading", { name: "Next session" })).toBeVisible();
  expect(screen.queryByText("Confirmed session")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "In progress" })).toBeVisible();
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
    screen.queryByRole("heading", { name: "Start with a game" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/private database/)).not.toBeInTheDocument();
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "Start with a game" });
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
  await screen.findByRole("heading", { name: "Start with a game" });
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
/** The wallet page's data: only its published settings matter here. */
function walletPage(minimum: string) {
  return {
    ...wallet,
    settings: {
      version: 1,
      rate_mode: "fixed",
      fee_mode: "customer",
      min_topup_minor: "1000",
      min_withdraw_minor: minimum,
    },
    routes: [],
    entries: [],
    withdrawals: [],
    topups: [],
  };
}
function stubFetch(overview: unknown, balance: unknown, minimum = "1000") {
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) =>
      Promise.resolve(
        balance === null && path.endsWith("/wallet/balance")
          ? new Response("{}", { status: 503 })
          : minimum === "" && path.endsWith("/wallet")
            ? new Response("{}", { status: 503 })
            : new Response(
                JSON.stringify(
                  path.endsWith("/me/overview")
                    ? overview
                    : path.endsWith("/wallet/balance")
                      ? balance
                      : path.endsWith("/wallet")
                        ? walletPage(minimum)
                        : { conversations: [], next: "" },
                ),
              ),
      ),
    ),
  );
}
function respond(overview: unknown, balance: unknown, minimum = "1000") {
  stubFetch(overview, balance, minimum);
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
  const active = await screen.findByRole("heading", { name: "In progress" });
  const card = screen.getByRole("heading", { name: "Your wallet" });
  expect(
    active.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByText("45% reported")).toBeVisible();
  expect(
    screen.getByRole("link", { name: /View order working .* 45% reported$/ }),
  ).toHaveAttribute("href", expect.stringContaining("/orders/working"));
});
it("hides empty held rows, keeps zero cash plain and always shows credit", async () => {
  respond(empty, {
    ...wallet,
    available_minor: "0",
    held_minor: "0",
    promo_available_minor: "0",
    eligible_promo_by_category: { shop: "0", accounts: "0", boosting: "0" },
  });
  const [figure, credit] = await screen.findAllByText("USD 0.00");
  expect(figure).toHaveClass("is-zero");
  expect(screen.queryByText(/held for withdrawals/)).not.toBeInTheDocument();
  // Customers always see their credit, including USD 0.00 (DESIGN §6.8),
  // but no category terms when there is nothing to spend.
  expect(screen.getByText("Spending credit")).toBeVisible();
  expect(credit).toHaveClass("is-zero");
  expect(screen.queryByText("Credit details")).not.toBeInTheDocument();
});
it("keeps the complete spending credit terms behind Credit details", async () => {
  respond(empty, wallet);
  await screen.findByText("Spending credit");
  const hold = screen.getByText("held for withdrawals");
  expect(hold).toHaveTextContent(/^USD 25\.00 held for withdrawals$/);
  expect(hold.querySelector(".money")).toHaveTextContent(/^USD 25\.00$/);
  expect(screen.getByText("Cannot be withdrawn")).toBeVisible();
  expect(screen.getByText(/has no expiry/)).not.toBeVisible();
  fireEvent.click(screen.getByText("Credit details"));
  const limits = screen.getAllByText("Up to", { selector: "dd" });
  expect(limits).toHaveLength(2);
  for (const limit of limits) {
    expect(limit).toHaveTextContent(/^Up to USD 20\.00$/);
    expect(limit.querySelector(".money")).toHaveTextContent(/^USD 20\.00$/);
  }
  expect(screen.getByText(/has no expiry/)).toBeVisible();
  expect(screen.getByText(/not separate balances/)).toBeVisible();
});
it("shows the payment review once and offers Withdraw only once the wallet is known", async () => {
  respond(empty, { ...wallet, frozen: true });
  // 04 §12.1: no Withdraw before cash and the minimum are known.
  expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
  await screen.findByText(
    "Spending and withdrawals are paused for a payment review.",
  );
  expect(
    await screen.findByRole("button", { name: "Withdraw" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "Top up" })).toBeEnabled();
  expect(
    screen.getByText("Withdrawals are paused for a payment review."),
  ).toBeVisible();
});
it("gives the wallet its own retry when only the balance fails", async () => {
  respond(empty, null);
  await screen.findByText("Balance unavailable");
  expect(screen.getByRole("button", { name: "Refresh balance" })).toBeVisible();
  // Without a balance there is nothing to withdraw (04 §12.1).
  expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
  expect(screen.getByRole("button", { name: "Top up" })).toBeEnabled();
});
it("offers Withdraw only while cash is above the published minimum (04 §12.1)", async () => {
  respond(empty, { ...wallet, available_minor: "1000" });
  expect(
    await screen.findByText(
      "You can withdraw once your cash is above USD 10.00.",
    ),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
  expect(screen.getByRole("button", { name: "Top up" })).toBeEnabled();
});
it("offers Withdraw above the minimum", async () => {
  respond(empty, wallet);
  expect(await screen.findByRole("button", { name: "Withdraw" })).toBeEnabled();
  expect(screen.queryByText(/You can withdraw once/)).toBeNull();
});
it("says so when the minimum withdrawal can't be checked", async () => {
  respond(empty, wallet, "");
  expect(
    await screen.findByText(/We couldn’t check the minimum withdrawal\./),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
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
  await screen.findByRole("heading", { name: "Start with a game" });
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

it("leads needs-you rows with the action and lists sales and help (04 §12.1)", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            path.endsWith("/me/overview")
              ? {
                  ...empty,
                  attention: [
                    {
                      ...order,
                      id: "4f2a9c1e-pay",
                      state: "awaiting_payment",
                      accepted_price: { currency: "USD", amount_minor: "2292" },
                    },
                  ],
                  messages: [
                    { id: "thread-1", subject: "Rank check", unread: 2 },
                  ],
                  active: [{ ...order, id: "working", state: "in_progress" }],
                }
              : path.includes("/submissions")
                ? {
                    items: [
                      {
                        id: "sale-1",
                        version: 1,
                        title: "Mythic account",
                        game: "Mobile Legends",
                        state: "submitted",
                        created_at: "2026-01-01T00:00:00Z",
                        updated_at: "2026-01-01T00:00:00Z",
                      },
                    ],
                    next: "",
                  }
                : wallet,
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
  const needs = await screen.findByRole("heading", { name: "Needs you" });
  // R-075: the row names the product (the kind until the catalog answers),
  // never the order's hex reference.
  const pay = screen.getByRole("link", {
    name: /Pay for Custom boost · USD 22\.92/,
  });
  expect(pay).toHaveTextContent("Pay");
  expect(pay.querySelector("strong")).not.toHaveTextContent("4f2a9c1e");
  // AB3 (D1): only the total in the row is money.
  expect(pay.querySelector("strong .money")).toHaveTextContent(/^USD 22\.92$/);
  expect(pay.querySelector("strong")).not.toHaveClass("money");
  // Messages live in the rail, not in "Needs you".
  const reply = screen.getByRole("link", {
    name: /Reply to PLAYORA · Rank check/,
  });
  expect(reply).toHaveAttribute("href", "/support/thread-1");
  const rail = screen.getByRole("complementary", {
    name: "Wallet and updates",
  });
  expect(rail).toContainElement(reply);
  expect(
    screen.getByRole("heading", { name: "Recent messages" }),
  ).toBeVisible();
  expect(needs.closest("section")).not.toContainElement(reply);
  const progress = screen.getByRole("heading", { name: "In progress" });
  expect(
    needs.compareDocumentPosition(progress) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByText("Work is in progress")).toBeVisible();
  const selling = await screen.findByRole("heading", { name: "Selling" });
  const walletHeading = screen.getByRole("heading", { name: "Your wallet" });
  expect(
    walletHeading.compareDocumentPosition(selling) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByRole("link", { name: /Mythic account/ })).toHaveAttribute(
    "href",
    "/sell/sale-1",
  );
});

it.each(SUPPORTED_LOCALES)(
  "renders the next session state in %s without changing its link",
  async (locale) => {
    const resources = await loadResources(locale, ["account"]);
    vi.stubGlobal(
      "fetch",
      vi.fn((path: string) =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              path.endsWith("/me/overview")
                ? {
                    ...empty,
                    upcoming: ["proposed", "confirmed"].map((state, index) => ({
                      id: `session-${String(index)}`,
                      order_id: order.id,
                      state,
                      starts_at: "2026-01-01T10:00:00Z",
                      ends_at: "2026-01-01T11:00:00Z",
                      timezone: "UTC",
                    })),
                  }
                : { conversations: [], next: "" },
            ),
          ),
        ),
      ),
    );
    render(
      <MemoryRouter>
        <I18nProvider locale={locale} resources={resources}>
          <AccountOverview />
        </I18nProvider>
      </MemoryRouter>,
    );
    // The locale is one of the fixed supported test cases.
    // eslint-disable-next-line security/detect-object-injection
    const proposed = {
      en: "Proposed · awaiting confirmation",
      ar: "مقترحة · بانتظار التأكيد",
      fr: "Proposée · en attente de confirmation",
      id: "Diusulkan · menunggu konfirmasi",
      ja: "提案済み · 確認待ち",
      "zh-Hans": "已提议 · 等待确认",
      ru: "Предложена · ожидает подтверждения",
    }[locale];
    // Only the next session shows; later ones live on each order.
    expect(await screen.findByText(proposed)).toBeVisible();
    expect(
      screen.getByText(proposed).closest("a")?.getAttribute("href"),
    ).toContain(`/orders/${order.id}/progress`);
  },
);

it("waits for the wallet balance before showing the page, so nothing is pushed down (round 14, S8)", async () => {
  let release: (value: Response) => void = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) =>
      path.endsWith("/wallet/balance")
        ? new Promise<Response>((resolve) => {
            release = resolve;
          })
        : Promise.resolve(
            new Response(
              JSON.stringify(
                path.endsWith("/me/overview")
                  ? { ...empty, attention: [order] }
                  : path.endsWith("/wallet")
                    ? walletPage("1000")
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
  // The work has answered, the balance hasn't: still the one placeholder.
  await waitFor(() => {
    expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(1);
  });
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.getByText("Loading your work…")).toBeVisible();
  expect(screen.queryByText("Review your quote")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Your wallet" })).toBeNull();
  release(new Response(JSON.stringify(wallet)));
  // Both answered: the work and the wallet arrive together, in full.
  await screen.findByText("Review your quote");
  expect(screen.getByRole("heading", { name: "Your wallet" })).toBeVisible();
  expect(screen.getByText("Spending credit")).toBeVisible();
});

// D13: the start panel is one landmark, and each game is a list named by
// its game, so two live games with one name never repeat a landmark.
it("keeps one start landmark when two live games share a name", async () => {
  stubFetch(empty, wallet);
  const game = (slug: string) => ({
    slug,
    name: "Dota 2",
    asset: "",
    live: true,
    services: ["boost" as const, "accounts" as const],
  });
  const router = createMemoryRouter(
    [
      {
        id: "root",
        path: "/",
        loader: () => ({ navigation: [game("dota-a"), game("dota-b")] }),
        HydrateFallback: () => null,
        children: [{ index: true, element: <AccountOverview /> }],
        element: <Outlet />,
      },
    ],
    { initialEntries: ["/"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { name: "Start with a game" });
  expect(screen.getAllByRole("navigation")).toHaveLength(1);
  const start = screen.getByRole("navigation", { name: "Start with a game" });
  const lists = within(start).getAllByRole("list", { name: "Dota 2" });
  expect(lists).toHaveLength(2);
  expect(
    within(lists[1] as HTMLElement).getByRole("link", { name: "Boosting" }),
  ).toHaveAttribute("href", "/games/dota-b/boosting");
});
