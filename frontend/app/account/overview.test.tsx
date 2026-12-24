import { reconnectedEvent } from "../identity/portal";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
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
const wallet = {
  available_minor: "12850",
  held_minor: "2500",
  frozen: false,
  promo_available_minor: "2000",
  pending_earnings_minor: "0",
  version: 1,
  eligible_promo_by_category: { shop: "2000", accounts: "0", boosting: "2000" },
};
function stubFetch(overview: unknown, balance: unknown) {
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
                    : { items: [], next: "" },
              ),
            ),
      ),
    ),
  );
}
function respond(overview: unknown, balance: unknown) {
  stubFetch(overview, balance);
  render(
    <MemoryRouter>
      <AccountOverview />
    </MemoryRouter>,
  );
}

const unfunded = {
  ...wallet,
  available_minor: "0",
  held_minor: "0",
  promo_available_minor: "0",
};
it("shows a useful empty state without fictional wallet or success data", async () => {
  respond(empty, unfunded);
  // §8.5: placeholders at their final size until the reads answer.
  expect(screen.getByText("Loading your work…")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Wallet" })).toBeNull();
  await screen.findByRole("heading", { name: "Start with a game" });
  expect(screen.getByRole("link", { name: "Browse games" })).toHaveAttribute(
    "href",
    "/games",
  );
  expect(screen.queryByRole("heading", { name: "Wallet" })).toBeNull();
  expect(screen.queryByText(/paid successfully/i)).not.toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Next session" })).toBeNull();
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
                  : path.endsWith("/wallet/balance")
                    ? wallet
                    : { items: [], next: "" },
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
  await screen.findByText("Your orders and messages didn’t load");
  expect(
    screen.queryByRole("heading", { name: "Start with a game" }),
  ).not.toBeInTheDocument();
  // The balance still shows, without a second retry beside the page's own.
  expect(
    await screen.findByRole("heading", { name: "Wallet" }),
  ).toBeInTheDocument();
  expect(screen.getByText("USD 128.50")).toBeVisible();
  expect(screen.queryByText(/private database/)).not.toBeInTheDocument();
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "Start with a game" });
});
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
  const card = screen.getByRole("heading", { name: "Wallet" });
  expect(
    active.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByText("45% reported")).toBeVisible();
  expect(screen.getByText("45% reported").closest("a")).toHaveAttribute(
    "href",
    expect.stringContaining("/orders/working"),
  );
  expect(
    screen.getByText(/Work is in progress/, { selector: "small" }),
  ).toBeVisible();
});
it("shows cash in champagne, spending credit and the amount held (board Wallet card)", async () => {
  respond({ ...empty, active: [{ ...order, state: "submitted" }] }, wallet);
  const heading = await screen.findByRole("heading", { name: "Wallet" });
  const card = heading.closest("section") as HTMLElement;
  expect(card).toHaveTextContent("Available cash");
  expect(card.querySelector(".ov-wallet-cash .money")).toHaveTextContent(
    /^USD 128\.50$/,
  );
  expect(card).toHaveTextContent(/Spending credit\s*USD 20\.00/);
  expect(card).toHaveTextContent(/Held for withdrawals\s*USD 25\.00/);
  expect(screen.getByRole("link", { name: "Open wallet" })).toHaveAttribute(
    "href",
    "/account/wallet",
  );
  expect(screen.getByRole("link", { name: "Top up" })).toHaveAttribute(
    "href",
    "/account/wallet?action=topup",
  );
  // Customers never see booster pay state.
  expect(screen.queryByText(/earnings|payout/i)).not.toBeInTheDocument();
});
it("names a wallet on hold once, with a way to reach support", async () => {
  respond(
    { ...empty, active: [{ ...order, state: "submitted" }] },
    { ...wallet, frozen: true },
  );
  expect(await screen.findByText("Wallet on hold")).toBeVisible();
  expect(
    screen.getAllByText(
      "Spending and withdrawals are paused for a payment review.",
    ),
  ).toHaveLength(1);
  const note = screen.getByText("Wallet on hold").closest(".ui-note");
  expect(note?.querySelector("a")).toHaveAttribute("href", "/support");
});
it("gives the wallet its own retry when only the balance fails", async () => {
  respond({ ...empty, active: [{ ...order, state: "submitted" }] }, null);
  await screen.findByText("Balance unavailable");
  expect(screen.getByRole("button", { name: "Refresh balance" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Top up" })).toBeVisible();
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
              : path.includes("/submissions")
                ? { items: [], next: "" }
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
    screen.getByText("Your orders and messages didn’t load"),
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
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ...empty,
              active: [{ ...order, state: "submitted" }],
            }),
          ),
        );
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
  // And at once when the server answers again (#907).
  fireEvent(window, new Event(reconnectedEvent));
  await waitFor(() => {
    expect(reads()).toBe(before + 2);
  });
});
it("keeps the work on a return without a connection (#907)", async () => {
  respond(empty, wallet);
  await screen.findByRole("heading", { name: "Start with a game" });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
  );
  fireEvent(window, new Event("focus"));
  await waitFor(() => {
    expect(fetch).toHaveBeenCalled();
  });
  await act(() => new Promise((done) => setTimeout(done, 20)));
  expect(
    vi
      .mocked(fetch)
      .mock.calls.filter(([path]) => (path as string).endsWith("/me/overview")),
  ).toHaveLength(0);
  expect(
    screen.getByRole("heading", { name: "Start with a game" }),
  ).toBeVisible();
});

it("leads needs-you rows with the action and lists messages and sales (board)", async () => {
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
                    order,
                    {
                      ...order,
                      id: "9b1c2d3e-info",
                      state: "needs_information",
                    },
                  ],
                  messages: [
                    {
                      id: "thread-1",
                      subject: "Rank check",
                      unread: 2,
                      updated_at: "2026-01-01T00:00:00Z",
                    },
                  ],
                  active: [{ ...order, id: "working", state: "in_progress" }],
                }
              : path.includes("/submissions")
                ? {
                    items: [
                      ["sale-1", "submitted"],
                      ["sale-2", "needs_information"],
                      ["sale-3", "approved_pending_terms"],
                    ].map(([id, state]) => ({
                      id,
                      version: 1,
                      title: `Mythic account ${String(id)}`,
                      game: "Mobile Legends",
                      slug: "mobile-legends",
                      state,
                      created_at: "2026-01-01T00:00:00Z",
                      updated_at: "2026-01-01T00:00:00Z",
                    })),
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
  const card = needs.closest("section") as HTMLElement;
  expect(card.querySelector(".ui-count-badge")).toHaveTextContent("3");
  const pay = screen.getByText("Pay for Custom boost").closest("a");
  // The row names the product and the short order reference.
  expect(pay).toHaveTextContent(/Order\s*4f2a9c1e/);
  expect(pay?.querySelector(".list-pill")).toHaveTextContent("Pay");
  expect(pay?.querySelector(".list-pill")).toHaveAttribute("data-tone", "done");
  const quote = screen.getByText("Review quote").closest("a");
  expect(quote?.querySelector(".list-pill")).toHaveAttribute(
    "data-tone",
    "working",
  );
  const info = screen.getByText("Add information").closest("a");
  expect(info?.querySelector(".list-pill")).toHaveTextContent("Details");
  expect(info?.querySelector(".list-pill")).toHaveAttribute(
    "data-tone",
    "action",
  );
  // Messages sit in the work column, after the work. Card #1045: the subject
  // is isolated, so an English subject never pulls the date apart in Arabic.
  const reply = screen
    .getByText("Rank check", { selector: "small > bdi" })
    .closest("a");
  expect(reply).toHaveAttribute("href", "/support/thread-1");
  expect(reply).toHaveTextContent("PLAYORA support");
  expect(reply).toHaveTextContent("2 unread");
  expect(card).not.toContainElement(reply);
  const selling = await screen.findByRole("heading", { name: "Selling" });
  const rail = screen.getByRole("complementary", {
    name: "Wallet and updates",
  });
  expect(rail).toContainElement(selling);
  const sale = screen.getByText("Mythic account sale-1").closest("a");
  expect(sale).toHaveAttribute("href", "/sell/sale-1");
  expect(sale).toHaveTextContent("In review");
  expect(
    screen.getByText("Mythic account sale-2").closest("a"),
  ).toHaveTextContent("Changes requested");
  expect(
    screen.getByText("Mythic account sale-3").closest("a"),
  ).toHaveTextContent("Review your proposal");
  expect(screen.getByRole("link", { name: /Message PLAYORA/ })).toHaveAttribute(
    "href",
    "/support",
  );
});

it.each(SUPPORTED_LOCALES)(
  "renders the next session state in %s without changing its link",
  async (locale) => {
    const resources = await loadResources(locale, ["account"]);
    stubFetch(
      {
        ...empty,
        upcoming: ["proposed", "confirmed"].map((state, index) => ({
          id: `session-${String(index)}`,
          order_id: order.id,
          state,
          starts_at: "2026-01-01T10:00:00Z",
          ends_at: "2026-01-01T11:00:00Z",
          timezone: "UTC",
        })),
      },
      wallet,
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
      en: "Proposed",
      ar: "مقترحة",
      fr: "Proposée",
      id: "Diusulkan",
      ja: "提案中",
      "zh-Hans": "已提议",
      ru: "Предложена",
    }[locale];
    // Only the next session shows; later ones live on each order.
    expect(await screen.findByText(proposed)).toBeVisible();
    const sessions = document.querySelectorAll(".ov-session");
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.getAttribute("href")).toContain(
      `/orders/${order.id}/progress`,
    );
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
                  : { items: [], next: "" },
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
  await waitFor(() => {
    expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(1);
  });
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.getByText("Loading your work…")).toBeInTheDocument();
  expect(screen.queryByText("Review quote")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Wallet" })).toBeNull();
  release(new Response(JSON.stringify(wallet)));
  await screen.findByText("Review quote");
  expect(screen.getByRole("heading", { name: "Wallet" })).toBeVisible();
  expect(screen.getByText("Spending credit")).toBeVisible();
});
it("keeps a funded wallet beside the empty state (money is never hidden)", async () => {
  respond(empty, wallet);
  await screen.findByRole("heading", { name: "Start with a game" });
  expect(screen.getByRole("heading", { name: "Wallet" })).toBeInTheDocument();
  expect(screen.getByText("USD 128.50")).toBeVisible();
});
it("never calls a failed sales read an empty account", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) =>
      Promise.resolve(
        path.includes("/submissions")
          ? new Response("{}", { status: 503 })
          : new Response(
              JSON.stringify(path.endsWith("/me/overview") ? empty : unfunded),
            ),
      ),
    ),
  );
  render(
    <MemoryRouter>
      <AccountOverview />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/Your sales didn’t load/)).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Start with a game" }),
  ).toBeNull();
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
});
it("shows the work without waiting for the sales read", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string) =>
      path.includes("/submissions")
        ? new Promise<Response>(() => undefined)
        : Promise.resolve(
            new Response(
              JSON.stringify(
                path.endsWith("/me/overview")
                  ? {
                      ...empty,
                      attention: [{ ...order, state: "awaiting_payment" }],
                      more_attention: true,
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
  // At most 5 come back: the plain count, never "1+" (DESIGN §6.8).
  expect(needs.parentElement).toHaveTextContent(/^Needs you1$/);
  expect(screen.getByRole("link", { name: "View all orders" })).toBeVisible();
});
it("leads a shop order with its delivery decision", async () => {
  respond(
    {
      ...empty,
      attention: [
        {
          ...order,
          kind: "shop",
          state: "needs_information",
          shop_resolution: "failed",
        },
      ],
    },
    wallet,
  );
  expect(
    await screen.findByText("Review the delivery decision and contact support"),
  ).toBeVisible();
  expect(screen.getByText("Open order")).toBeVisible();
});
