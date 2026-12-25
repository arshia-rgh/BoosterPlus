import { expect, test, type Page } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import base from "../fixtures/wallet222/base.json" with { type: "json" };
import {
  session,
  person,
  proPerson,
  balance,
  grant,
  entry,
  activity,
  wallet,
  topup,
  partialPayment,
  withdrawal,
  earnings,
  accepted,
  transfer,
  refundQuote,
  ids,
  date,
} from "../fixtures/wallet222/data";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // Own dependency cache per spec and worker: a shared optimizer would
    // reload other specs' pages mid-test.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-wallet222-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/wallet222", import.meta.url)),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    server: {
      host: "127.0.0.1",
      port: 0,
      fs: { allow: [fileURLToPath(new URL("../../../", import.meta.url))] },
    },
    logLevel: "error",
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string")
    throw new Error("Missing isolated fixture address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});
async function fixture(
  page: Page,
  portal: "customer" | "booster" | "admin",
  ready = false,
) {
  const requests: { path: string; body: unknown }[] = [];
  const unexpected: string[] = [];
  const walletFilters: {
    path: string;
    personPortal: string | null;
    reservedPortal: boolean;
  }[] = [];
  const value = ready
    ? {
        ...earnings,
        agreement: accepted,
        accepted_agreement: accepted,
        agreements: [accepted],
        agreements_next: 0,
        work_approved: true,
        release_eligible: true,
        release_blocks: [],
      }
    : earnings;
  const policy = {
    id: "wallet-policy",
    data: {
      method: "wallet",
      label: "Wallet purchase terms",
      text: "Reviewed synthetic terms. Your reviewed order total is paid from eligible credit and cash.",
      currencies: [],
      routes: [],
      fee_mode: "",
      rate_mode: "",
      window_minutes: 0,
      remedies: null,
    },
  };
  const proWallet = {
    ...wallet,
    available_minor: "4500",
    held_minor: "0",
    promo_available_minor: "0",
    eligible_promo_by_category: { shop: "0", accounts: "0", boosting: "0" },
    pending_earnings_minor: "2500",
    funding_available: false,
    funding_policy: null,
    grants: [],
    topups: [],
    withdrawals: [
      {
        ...withdrawal,
        user_id: ids.booster,
        state: "completed",
        transaction_hash: "0x" + "cd".repeat(32),
        sent_at: date,
        reason: "Sent as requested.",
      },
    ],
  };
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      p = u.pathname.replace("/api/v1", "");
    const send = (json: unknown, status = 200) =>
      route.fulfill({ json, status });
    if (
      req.method() === "GET" &&
      ["/admin/finance/withdrawals", "/admin/finance/wallet-activity"].includes(
        p,
      )
    ) {
      walletFilters.push({
        path: p,
        personPortal: u.searchParams.get("person_portal"),
        reservedPortal: u.searchParams.has("portal"),
      });
      if (u.searchParams.has("portal") || !u.searchParams.has("person_portal"))
        return send(
          {
            error: {
              code: "portal_invalid",
              message: "Reserved authentication query used as a person filter",
            },
          },
          400,
        );
    }
    if (req.method() !== "GET") {
      requests.push({ path: p, body: req.postDataJSON() as unknown });
      if (p.endsWith("/accept"))
        return send({
          ...value,
          version: value.version + 1,
          agreement: {
            ...value.agreement,
            state: "accepted",
            accepted_at: date,
          },
          accepted_agreement: {
            ...value.agreement,
            state: "accepted",
            accepted_at: date,
          },
        });
      return send(
        {
          error: {
            code: "synthetic_write_not_enabled",
            message: "This isolated preview does not move funds.",
          },
        },
        409,
      );
    }
    if (p.endsWith("/session")) return send(session(portal));
    if (p === "/wallet" || p === "/booster/wallet")
      return send(p.startsWith("/booster") ? proWallet : wallet);
    if (p === "/wallet/balance" || p === "/booster/wallet/balance")
      return send(
        p.startsWith("/booster")
          ? proWallet
          : new URL(page.url()).searchParams.get("scene") ===
              "checkout-insufficient"
            ? { ...balance, available_minor: "200" }
            : balance,
      );
    if (p.endsWith("/grants/" + ids.grant)) return send(grant);
    if (p.endsWith("/grants/22200000-0000-4000-8000-000000000099"))
      return send(
        { error: { code: "not_found", message: "Receipt unavailable" } },
        404,
      );
    if (p.endsWith("/activity/" + ids.entry))
      return send({
        ...entry,
        sources: [
          {
            grant_id: ids.grant,
            amount_minor: "500",
            categories: ["shop", "accounts"],
            customer_message: grant.customer_message,
            href: "/account/wallet?grant=" + ids.grant,
          },
        ],
      });
    if (p === "/booster/wallet/activity")
      return send({
        entries: [
          {
            ...entry,
            id: "booster-release",
            kind: "booster_earnings",
            amount_minor: "4500",
            cash_delta: "4500",
            promo_delta: "0",
            held_delta: "0",
            balance_after: {
              cash_minor: "4500",
              promo_minor: "0",
              held_minor: "0",
            },
            source: {
              kind: "booster_earnings",
              id: ids.earning,
              title: "Ranked wins · accepted assignment share",
              href: "/booster/earnings/" + ids.earning,
            },
            description: "Staff released the accepted work earnings",
          },
          {
            ...entry,
            id: "booster-withdrawn",
            kind: "withdrawal_completed",
            amount_minor: "-1500",
            cash_delta: "0",
            promo_delta: "0",
            held_delta: "-1500",
            balance_after: {
              cash_minor: "0",
              promo_minor: "0",
              held_minor: "0",
            },
            source: {
              kind: "withdrawal",
              id: ids.withdrawal,
              title: "USDT withdrawal · BNB Smart Chain",
              href: "/booster/wallet?withdrawal=" + ids.withdrawal,
            },
            description:
              "Manual withdrawal completed with recorded transfer proof",
          },
        ],
        next: "",
      });
    if (p.endsWith("/activity")) {
      if (
        p === "/wallet/activity" ||
        new URL(page.url()).searchParams.has("grant")
      )
        await new Promise((resolve) => setTimeout(resolve, 650));
      return send(
        u.searchParams.get("after")
          ? {
              entries: [
                {
                  ...entry,
                  id: "old",
                  kind: "grant",
                  amount_minor: "2500",
                  cash_delta: "0",
                  promo_delta: "2500",
                  held_delta: "0",
                  description: "Original restricted spending credit",
                  source: {
                    kind: "grant",
                    id: ids.grant,
                    title: "Spending credit grant",
                    href: "/account/wallet?grant=" + ids.grant,
                  },
                  balance_after: null,
                },
              ],
              next: "",
            }
          : p.startsWith("/admin/")
            ? {
                ...activity,
                entries: activity.entries.map((row) => ({
                  ...row,
                  source: {
                    ...row.source,
                    href: "/admin/orders/synthetic-order",
                  },
                })),
              }
            : activity,
      );
    }
    if (p === "/admin/finance/wallets/" + ids.customer)
      return send({
        person,
        balance,
        grants: wallet.grants,
        activity,
        withdrawals: [withdrawal],
      });
    if (p === "/admin/finance/deposits")
      return send({
        topups: [
          { ...topup, person },
          {
            ...topup,
            id: "review-topup",
            person,
            state: "review",
            payments: [partialPayment],
          },
        ].filter((item) => {
          const one = new URL(route.request().url()).searchParams.get("topup");
          return !one || item.id === one;
        }),
        next: "",
      });
    if (p === "/admin/finance/wallet-activity") {
      // Two entries that spent restricted credit list their original sources
      // inline, so a repeated sources landmark would show (round 29).
      const spent = {
        grant_id: ids.grant,
        amount_minor: "500",
        categories: ["shop", "accounts"],
        customer_message: grant.customer_message,
        href: "/admin/finance/wallets/" + ids.customer + "?grant=" + ids.grant,
      };
      return send({
        entries: [
          {
            ...entry,
            person,
            source: { ...entry.source, href: "/admin/orders/synthetic-order" },
            sources: [spent],
          },
          {
            ...entry,
            id: "second-credit-purchase",
            person,
            source: { ...entry.source, href: "/admin/orders/synthetic-order" },
            sources: [spent],
          },
          {
            ...entry,
            id: "staff-grant",
            person: {
              ...person,
              id: "22200000-0000-4000-8000-000000000007",
              display_name: "Jo · Customer",
              email: "jo@example.invalid",
            },
            kind: "grant",
            amount_minor: "500",
            cash_delta: "0",
            promo_delta: "500",
            held_delta: "0",
            balance_after: {
              cash_minor: "0",
              promo_minor: "500",
              held_minor: "0",
            },
            source: {
              kind: "grant",
              id: ids.grant,
              title: "Spending credit · Shop and Accounts",
              href:
                "/admin/finance/wallets/22200000-0000-4000-8000-000000000007?grant=" +
                ids.grant,
            },
            description: "Owner-approved restricted spending credit",
            actor_id: "synthetic-owner",
            reason: "Owner-reviewed goodwill credit",
          },
        ],
        next: "",
      });
    }
    if (p === "/admin/finance/withdrawals")
      return send({
        withdrawals: [
          u.searchParams.get("person_portal") === "booster"
            ? { ...withdrawal, user_id: ids.booster, person: proPerson }
            : { ...withdrawal, person },
        ],
        next: "",
      });
    if (p === "/admin/finance/wallet-topups") return send({ topups: [] });
    if (p.endsWith("/booster-earnings") || p === "/booster/earnings")
      return send({
        earnings: u.searchParams.get("order_id")
          ? [
              value,
              {
                ...value,
                id: "22200000-0000-4000-8000-000000000015",
                current: false,
                agreement: { ...accepted, net_minor: "2000" },
                accepted_agreement: { ...accepted, net_minor: "2000" },
                agreements: [],
                agreements_next: 0,
                released: {
                  net_minor: "2000",
                  released_at: date,
                  reason: "Reviewed completed work share",
                },
                release_eligible: false,
                release_blocks: [],
              },
            ]
          : [value],
        next: "",
        ...(u.searchParams.get("order_id")
          ? {
              totals: {
                order_id: "synthetic-order",
                assignments: 2,
                agreed_minor: "4500",
                released_minor: "2000",
                pending_minor: "2500",
              },
            }
          : {}),
      });
    if (p.endsWith("/" + ids.earning)) return send(value);
    if (p.endsWith("/" + ids.earning + "/agreements"))
      return send({ agreements: [accepted], next: 0 });
    if (p === "/admin/users")
      return send({
        users: [
          session(
            u.searchParams.get("portal_filter") === "booster"
              ? "booster"
              : u.searchParams.get("portal_filter") === "admin"
                ? "admin"
                : "customer",
          ).user,
        ],
        next: "",
      });
    // The staff overview also lists the oldest submitted orders (#573);
    // without this the overview shows an alert and the journey stops (#570).
    if (p === "/admin/orders" && req.method() === "GET")
      return send({ orders: [], next: "" });
    if (p === "/admin/operations")
      return send({
        observed_at: "2026-11-03T14:00:00Z",
        withdrawals: [
          ...(["customer", "booster"] as const).flatMap((identity) =>
            (["pending", "processing"] as const).map((state) => ({
              portal: identity,
              state,
              count: state === "pending" ? 2 : 1,
              amount_minor: state === "pending" ? "3000" : "1500",
              oldest_at: date,
              href: `/admin/finance?view=withdrawals&portal=${identity}&state=${state}`,
            })),
          ),
        ],
        cards: [],
        requests: [],
        sessions: [],
        jobs: [],
        oldest_runnable_at: null,
      });
    if (p === "/admin/finance/policy")
      return send({
        version: 1,
        draft: policy.data,
        published: policy,
        configured: true,
        enabled: true,
        outgoing_enabled: false,
      });
    if (p === "/admin/cases") return send({ cases: [], next: "" });
    if (p === "/admin/refunds/synthetic-refund/wallet-review")
      return send({
        transfer_id: transfer.id,
        version: transfer.version,
        beneficiary: { id: ids.customer, display_name: person.display_name },
        amount_minor: "1234",
        cash_minor: "734",
        promo_minor: "500",
        review_token: "refund-token",
        eligible: true,
        blocked_reason: "",
      });
    if (p === "/admin/orders/synthetic-order/wallet-refund")
      return send({
        order_id: "synthetic-order",
        order_version: 3,
        delivery_version: 2,
        active_case_id: "",
        eligible: true,
        blocked_reason: "",
        quote: refundQuote,
      });
    if (p === "/admin/finance/seller-settlements/synthetic-refund")
      return send({
        required: true,
        decision_id: "",
        decision: "",
        original_minor: "9000",
        payable_minor: "9000",
        decided_at: null,
        beneficiary: { id: ids.customer, display_name: person.display_name },
        transfer_id: transfer.id,
        seller_offer_id: "offer",
        transfer_version: 3,
        refunded_minor: "1234",
        review_token: "seller-token",
        may_decide: true,
        history: [],
      });
    if (p === "/orders/synthetic-order/payments")
      return send({ enabled: true, policy, attempts: [], receipts: [] });
    if (p === "/orders/synthetic-order/wallet-funding")
      return send({
        shortfall_minor:
          new URL(page.url()).searchParams.get("scene") ===
          "checkout-insufficient"
            ? "534"
            : "0",
        frozen: false,
        contract_id: "contract",
        policy_id: policy.id,
        category: "shop",
        total_minor: "1234",
        cash_minor: "734",
        promo_minor: "500",
        eligible_promo_minor: "500",
        wallet_version: 3,
        funding_token: "funding-token",
        expires_at: "2099-01-01T00:00:00Z",
        sufficient:
          new URL(page.url()).searchParams.get("scene") !==
          "checkout-insufficient",
      });
    const data = new Map(Object.entries(base)).get(p);
    if (data) return send(data);
    unexpected.push(p);
    return send({ error: { code: "fixture_missing", message: p } }, 404);
  });
  return { requests, unexpected, walletFilters };
}
/**
 * J2 / R-088: below 768 the admin is for reading. A decision's entry point is
 * not shown; the "Editing needs a larger screen." note card is.
 */
async function phoneDecisionsHidden(page: Page, names: (string | RegExp)[]) {
  await expect(
    page.getByRole("note").filter({
      hasText: "Editing needs a larger screen.",
    }),
  ).toBeVisible();
  for (const name of names)
    await expect(
      page.getByRole("button", { name, exact: typeof name === "string" }),
    ).toBeHidden();
}
/** DESIGN §6.9: an unticked press answers at the box, takes focus there and sends nothing. */
async function untickedPress(
  page: Page,
  button: string,
  reasons: string | RegExp,
) {
  for (const reason of await page.getByLabel(reasons).all())
    await reason.fill("Synthetic reviewed reason for this decision.");
  await page.getByRole("button", { name: button, exact: true }).click();
  const box = page.getByRole("checkbox");
  await expect(box).toBeFocused();
  await expect(box).toHaveAccessibleDescription("Tick this box to continue.");
  await expect(page.getByText("Tick this box to continue.")).toHaveCount(1);
}
/** Every amount reads "USD 12.34" on one line. */
async function wholeAmounts(page: Page) {
  const amounts = await page
    .locator(".money:visible")
    .evaluateAll((all) =>
      all.map((el) => [el.textContent, el.getClientRects().length] as const),
    );
  expect(amounts.length).toBeGreaterThan(0);
  for (const [text, lines] of amounts) {
    expect(text).toMatch(/^USD\u00a0[\d,]+\.\d{2}$/);
    expect(lines).toBe(1);
  }
}
async function capture(page: Page, name: string) {
  await expect(page.getByRole("alert")).toHaveCount(0);
  // Dialogs and disclosures fade in (DESIGN §10); axe must read settled
  // colours, not a half-faded frame. Only short running entry motions.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => {
      const end = Number(a.effect?.getComputedTiming().endTime ?? 0);
      return a.playState !== "running" || !(end <= 1000);
    }),
  );
  const violations = (
    await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze()
  ).violations;
  expect(violations).toEqual([]);
  // Two best-practice rules outside the WCAG tags above (round 29: the credit
  // summary heading on /account/wallet, the credit sources landmark on
  // wallet activity).
  expect(
    (
      await new AxeBuilder({ page })
        .withRules(["heading-order", "landmark-unique"])
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBeTruthy();
  if (process.env.WALLET222_CAPTURES)
    await page.screenshot({
      path: path.join(process.env.WALLET222_CAPTURES, name + ".png"),
      fullPage: true,
    });
}
for (const width of [390, 1440]) {
  test(`staff selected grant stays visible after delayed history ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "admin");
    await page.goto(
      origin + "/admin/finance/wallets/" + ids.customer + "?grant=" + ids.grant,
    );
    await expect(
      page.getByText("USD 0.00 remaining of USD 25.00"),
    ).toBeVisible();
    const heading = page.getByRole("heading", {
      name: "Spending credit receipt",
    });
    if (process.env.WALLET222_CAPTURES)
      await page.screenshot({
        path: path.join(
          process.env.WALLET222_CAPTURES,
          `staff-grant-viewport-${String(width)}.png`,
        ),
      });
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    await capture(page, `staff-selected-grant-${String(width)}`);
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
  });
  test(`customer cash, credit, spent grant and complete history ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "customer");
    await page.goto(origin + "/account/wallet?grant=" + ids.grant);
    await expect(
      page.getByText("USD 0.00 remaining of USD 25.00"),
    ).toBeVisible();
    if (process.env.WALLET222_CAPTURES)
      await page.screenshot({
        path: path.join(
          process.env.WALLET222_CAPTURES,
          `grant-viewport-${String(width)}.png`,
        ),
      });
    await expect(
      page.getByRole("heading", { name: "Spending credit receipt" }),
    ).toBeFocused();
    await expect(
      page.getByRole("heading", { name: "Spending credit receipt" }),
    ).toBeInViewport();
    const clearance = await page
      .getByRole("dialog", { name: "Spending credit receipt" })
      .evaluate(async (node) => {
        // Dialogs enter with a short rise (DESIGN §10); measure the settled
        // sheet, which is full height below 480 px.
        await Promise.all(node.getAnimations().map((a) => a.finished));
        const rect = node.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight + 1;
      });
    expect(clearance).toBe(true);
    await capture(page, `customer-wallet-grant-${String(width)}`);
    await page
      .getByRole("button", { name: "Close Spending credit receipt" })
      .click();
    await expect(
      page.getByRole("button", {
        name: /Wallet, cash USD 80.00, spending credit USD 5.00/,
      }),
    ).toBeVisible();
    // The wallet itself, with its spending credit (card #569, Wallet board).
    await expect(
      page
        .getByRole("region", { name: "Your wallet balance" })
        .getByText("USD 5.00", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Your spending credit" }),
    ).toBeVisible();
    await capture(page, `customer-wallet-credit-${String(width)}`);
    // Recent balance activity is an open table; each row links its receipt.
    await page
      .getByRole("region", { name: "Recent balance activity" })
      .getByRole("link", { name: /MLBB/ })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: "Original spending credit sources" }),
    ).toBeVisible();
    await capture(page, `customer-original-credit-receipt-${String(width)}`);
    if (process.env.WALLET222_CAPTURES)
      await page.screenshot({
        path: path.join(
          process.env.WALLET222_CAPTURES,
          `receipt-viewport-${String(width)}.png`,
        ),
      });
    await page.getByRole("button", { name: "Close Wallet receipt" }).click();
    await page.getByRole("button", { name: "Older activity" }).click();
    await expect(
      page
        .getByRole("region", { name: "Recent balance activity" })
        .getByRole("link", { name: "Spending credit grant", exact: true }),
    ).toBeVisible();
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
  });
  test(`separate booster wallet and accepted versus proposed pay ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "booster");
    await page.goto(origin + "/booster/wallet");
    // R-096: the agreed pay awaiting release is its own figure.
    await expect(
      page
        .getByText("Awaiting release", { exact: true })
        .locator("xpath=..")
        .getByText("USD 25.00"),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Top up" })).toHaveCount(0);
    await capture(page, `booster-wallet-${String(width)}`);
    await page.getByRole("button", { name: "Withdraw", exact: true }).click();
    await page.getByLabel("Amount to withdraw (USD)").fill("15");
    // Card #569 (ProWallet board): Amount, Address, Review steps.
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page
      .getByLabel("BNB Smart Chain receiving address")
      .fill("0x" + "ab".repeat(20));
    await page.getByRole("button", { name: "Review your withdrawal" }).click();
    await expect(
      page.getByRole("heading", { name: "Review your withdrawal" }),
    ).toBeFocused();
    await capture(page, `booster-withdrawal-review-${String(width)}`);
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Withdraw", exact: true }),
    ).toBeFocused();
    await page.goto(origin + "/booster/earnings/" + ids.earning);
    await expect(
      page.getByText("Accept USD 10.00, or decline to keep USD 25.00."),
    ).toBeVisible();
    // Card #569 (ProAgreement board): the new offer sits under the terms,
    // and History is an open card.
    await expect(
      page.getByText("New offer · USD 10.00", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Load older agreements" }).click();
    await expect(
      page.getByText("Revision 1 · USD 25.00 net · accepted"),
    ).toBeVisible();
    await capture(page, `booster-amendment-history-${String(width)}`);
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
  });
  test(`Finance task navigation, queues, directory and person wallet ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "admin");
    for (const [url, heading, name] of [
      // The overview's h1 is "Overview" (card #573).
      ["/admin", "Overview", "admin-overview"],
      ["/admin/finance/deposits", "Wallet deposits", "deposits"],
      ["/admin/finance/wallet-activity", "Wallet activity", "finance-history"],
      [
        "/admin/finance/withdrawals?portal=booster",
        "Manual withdrawals",
        "booster-withdrawals",
      ],
      ["/admin/customers", "Customers", "customers"],
      ["/admin/team/boosters", "Booster directory", "team"],
      [
        "/admin/finance/wallets/" + ids.customer,
        // #570: the Wallet board titles the card "<name> · Customer wallet".
        "Aria · Customer · Customer wallet",
        "person-wallet",
      ],
    ] as const) {
      await page.goto(origin + url);
      await expect(
        page.getByRole("heading", { name: heading, exact: true }).last(),
      ).toBeVisible();
      // R-015 (round 31): the page title is not repeated as a panel h2.
      if (name === "finance-history")
        await expect(
          page.getByRole("heading", { name: heading, exact: true }),
        ).toHaveCount(1);
      const grants = name === "person-wallet" && width >= 768;
      if (name === "person-wallet" && !grants)
        await phoneDecisionsHidden(page, ["Grant spending credit"]);
      if (grants)
        await page
          .getByRole("button", { name: "Grant spending credit", exact: true })
          .click();
      await capture(page, `${name}-${String(width)}`);
      if (name === "deposits") {
        // Card #17: the payment opens below the list with the focus in it.
        await page.getByRole("button", { name: "Review payment" }).click();
        const review = page.getByRole("region", { name: "Payment to review" });
        await expect(review).toBeFocused();
        await capture(page, `deposit-payment-${String(width)}`);
        await review
          .getByRole("button", { name: "Credit USD 12.40 as cash" })
          .click();
        await page
          .getByRole("dialog", { name: /^Credit USD 12\.40 to/ })
          .getByRole("button", { name: "Credit USD 12.40" })
          .click();
        await expect(
          page.getByText("Write at least 10 characters."),
        ).toBeVisible();
        await capture(page, `deposit-credit-${String(width)}`);
        await page.getByRole("button", { name: "Back", exact: true }).click();
      }
      if (grants)
        await page
          .getByRole("button", { name: "Close Grant spending credit" })
          .click();
    }
    if (width === 390) {
      // DESIGN §7.3: below 1024 the staff menu is a modal sheet behind
      // "Open navigation" (aria-expanded). Escape closes it and returns
      // focus to the button.
      const menu = page.getByRole("button", {
        name: "Open navigation",
        exact: true,
      });
      await menu.click();
      const sheet = page
        .getByRole("dialog", { name: "Admin navigation" })
        .getByRole("navigation", { name: "Admin navigation", exact: true });
      await expect(menu).toHaveAttribute("aria-expanded", "true");
      await expect(sheet).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(sheet).not.toBeVisible();
      await expect(menu).toHaveAttribute("aria-expanded", "false");
      await expect(menu).toBeFocused();
    }
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
    expect(state.walletFilters).toContainEqual({
      path: "/admin/finance/withdrawals",
      personPortal: "booster",
      reservedPortal: false,
    });
    expect(state.walletFilters).toContainEqual({
      path: "/admin/finance/wallet-activity",
      personPortal: "",
      reservedPortal: false,
    });
  });
  test(`reviewed refund, later credit and seller settlement ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "admin");
    await page.goto(origin + "/admin/review?scene=refund");
    await expect(
      page.getByText(
        /Cash restored: USD\s7.34 · Spending credit restored: USD\s5.00/,
      ),
    ).toBeVisible();
    await wholeAmounts(page);
    await capture(page, `refund-source-review-${String(width)}`);
    await untickedPress(page, "Credit customer wallet", "Approval reason");
    if (width >= 768) {
      await page.goto(origin + "/admin/review?scene=refund-dialog");
      await expect(
        page.getByText(
          "Spending credit keeps its original category restrictions and cannot be withdrawn.",
          { exact: true },
        ),
      ).toBeVisible();
      await page.getByRole("button", { name: "Review wallet refund" }).click();
      await expect(
        page.getByRole("dialog", { name: "Approve wallet refund" }),
      ).toBeVisible();
      await untickedPress(page, "Credit customer wallet", "Approval reason");
    }
    await page.goto(origin + "/admin/review?scene=later-refund");
    if (width < 768)
      await phoneDecisionsHidden(page, ["Review remaining USD 12.34"]);
    else {
      await page
        .getByRole("button", { name: "Review remaining USD 12.34" })
        .click();
      await expect(
        page.getByRole("button", { name: "Confirm wallet refund" }),
      ).toBeDisabled();
    }
    await capture(page, `later-shop-refund-${String(width)}`);
    // Opening the settlement review is reading, so it stays available on a
    // phone; there the note stands in place of the form (R-088).
    await page.goto(origin + "/admin/review?scene=settlement");
    await page
      .getByRole("button", { name: "Review seller settlement" })
      .click();
    await expect(
      page.getByText(/Confirmed buyer wallet refunds/),
    ).toBeVisible();
    await wholeAmounts(page);
    await capture(page, `seller-settlement-${String(width)}`);
    if (width < 768)
      await phoneDecisionsHidden(page, ["Record settlement decision"]);
    else
      await untickedPress(
        page,
        "Record settlement decision",
        /\(staff only\)$/,
      );
    await page.goto(origin + "/admin/review?scene=seller-credit");
    await expect(page.getByRole("heading", { level: 3 })).toHaveText(
      /USD\u00a012\.34/,
    );
    await wholeAmounts(page);
    await capture(page, `seller-credit-${String(width)}`);
    if (width < 768) await phoneDecisionsHidden(page, ["Credit seller wallet"]);
    else await untickedPress(page, "Credit seller wallet", "Approval reason");
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
  });
  test(`staff earnings release is a separate reviewed decision ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "admin", true);
    await page.goto(origin + "/admin/finance/booster-earnings/" + ids.earning);
    if (width < 768) {
      await phoneDecisionsHidden(page, [/^Pay USD 25\.00$/]);
      expect(state.requests).toEqual([]);
      expect(state.unexpected).toEqual([]);
      return;
    }
    await page.getByRole("button", { name: /^Pay USD 25\.00$/ }).click();
    const release = page.getByRole("dialog", { name: /^Pay .* USD 25\.00\?$/ });
    await expect(release.getByLabel("Staff note")).toBeVisible();
    // The capture checks the clean dialog; the error below is deliberate.
    await capture(page, `booster-staff-release-${String(width)}`);
    // Paying stays a separate, confirmed step with a staff note.
    await release.getByRole("button", { name: "Pay now" }).click();
    await expect(
      release.getByText("Write at least 10 characters.", { exact: true }),
    ).toBeVisible();
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
  });
  test(`purchase source review and customer refund receipt ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "customer");
    await page.goto(origin + "/orders/synthetic-order?scene=checkout");
    await expect(page.locator(".order-pay-split")).toBeVisible();
    await capture(page, `checkout-funding-${String(width)}`);
    // Pay stays pressable; without the tick it names the box and sends nothing.
    await page.getByRole("button", { name: /^Pay USD 12\.34$/ }).click();
    await expect(page.getByText("Tick this box to continue.")).toBeVisible();
    await page.goto(origin + "/orders/synthetic-order?scene=shop-failed");
    await expect(
      page
        .locator(".order-fact-grid > div")
        .filter({ has: page.getByText("Accepted total", { exact: true }) }),
    ).toHaveText(/Accepted total\s*USD 12\.34/);
    await expect(
      page.getByText("Refunded USD 12.34 to your wallet"),
    ).toBeVisible();
    await capture(page, `shop-refund-outcome-${String(width)}`);
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
  });
}
for (const [width, height] of [
  [1440, 900],
  [1280, 720],
  [390, 844],
] as const) {
  test(`grant dialog shows wrong fields and outcomes in view ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const state = await fixture(page, "admin");
    await page.goto(origin + "/admin/finance/wallets/" + ids.customer);
    if (width < 768) {
      await phoneDecisionsHidden(page, ["Grant spending credit"]);
      expect(state.unexpected).toEqual([]);
      return;
    }
    await page
      .getByRole("button", { name: "Grant spending credit", exact: true })
      .click();
    const reason = page.getByRole("textbox", { name: "Internal reason" });
    const confirm = page.getByRole("button", {
      name: "Confirm spending credit",
    });
    const amount = page.getByLabel("Shared spending-credit amount (USD)");
    await page.getByLabel(/I reviewed/).check();
    await confirm.click();
    await expect(amount).toBeFocused();
    await capture(page, `grant-missing-fields-${String(width)}`);
    await amount.fill("10");
    await page.getByLabel(/I reviewed/).check();
    await confirm.click();
    const categories = page.getByRole("group", {
      name: "Eligible categories",
    });
    await expect(categories).toBeFocused();
    await expect(categories).toHaveAccessibleDescription(
      "Choose at least one category.",
    );
    await capture(page, `grant-missing-category-${String(width)}`);
    await page.getByLabel("Shop").check();
    await reason.fill("test");
    await page.getByLabel(/I reviewed/).check();
    await confirm.click();

    const unobscured = (selector: string) =>
      page.evaluate((target) => {
        const dialog = document.querySelector("dialog[open]");
        const element = dialog?.querySelector(target);
        const header = dialog?.querySelector(".workspace-detail-header");
        if (!dialog || !element || !header) return false;
        const box = element.getBoundingClientRect();
        return (
          box.top >= header.getBoundingClientRect().bottom &&
          box.bottom <= dialog.getBoundingClientRect().bottom
        );
      }, selector);
    await expect(reason).toBeFocused();
    await expect(reason).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(".field-error")).toHaveText(
      "This reason is too short. Enter at least 10 characters.",
    );
    expect(await unobscured('textarea[aria-invalid="true"]')).toBe(true);
    expect(await unobscured(".field-error")).toBe(true);
    await capture(page, `grant-invalid-reason-${String(width)}`);
    expect(state.requests).toEqual([]);

    await reason.fill("Reviewed goodwill adjustment");
    await expect(page.locator(".field-error")).toHaveCount(0);
    let granted = false;
    await page.route(
      "**/api/v1/admin/finance/wallets/*/grants",
      async (route) => {
        await route.fulfill(
          granted
            ? { json: { grant, balance } }
            : { status: 400, json: { code: "invalid_request" } },
        );
      },
    );
    await confirm.click();
    await expect(page.locator("dialog[open] [role=alert]")).toBeVisible();
    expect(await unobscured("[role=alert]")).toBe(true);
    await expect(confirm).toBeInViewport({ ratio: 1 });
    if (process.env.WALLET222_CAPTURES)
      await page.screenshot({
        path: path.join(
          process.env.WALLET222_CAPTURES,
          `grant-rejected-${String(width)}.png`,
        ),
      });

    granted = true;
    await page.getByLabel(/I reviewed/).check();
    await confirm.click();
    const done = page.locator("dialog[open] [role=status]", {
      hasText: "spending credit added",
    });
    await expect(done).toBeVisible();
    expect(
      await done.evaluate((element) => {
        const dialog = element.closest("dialog");
        const header = dialog?.querySelector(".workspace-detail-header");
        if (!dialog || !header) return false;
        const box = element.getBoundingClientRect();
        return (
          box.top >= header.getBoundingClientRect().bottom &&
          box.bottom <= dialog.getBoundingClientRect().bottom
        );
      }),
    ).toBe(true);
    await capture(page, `grant-recorded-${String(width)}`);
    expect(state.unexpected).toEqual([]);
  });
}
test("refund actions share a left edge when wrapped on phones", async ({
  page,
}) => {
  // J2: on a phone the refund decision is not offered at all.
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page, "admin");
  await page.goto(origin + "/admin/review?scene=later-refund");
  await phoneDecisionsHidden(page, ["Review remaining USD 12.34"]);
  // At 768, the narrowest width with both actions, with text enlarged so
  // they wrap: wrapped actions share one left edge.
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const actions = page.locator(
    ".wallet-financial-review > :is(.btn, .button, [data-edit-entry])",
  );
  await expect(actions).toHaveCount(2);
  const boxes = await actions.evaluateAll((items) =>
    items.map((item) => {
      const box = item.getBoundingClientRect();
      return { left: box.left, top: box.top };
    }),
  );
  if (boxes[0]?.top === boxes[1]?.top)
    throw new Error("The actions did not wrap at 768 and 200% text");
  expect(boxes[0]?.left).toBe(boxes[1]?.left);
});
test("print omits the workspace side list", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixture(page, "customer");
  await page.goto(origin + "/orders/synthetic-order?scene=shop-before");
  const launcher = page.locator("aside.ws-side");
  await expect(launcher).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(launcher).toBeHidden();
});
test("the side list spans the page column and delivery aligns with its heading", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await fixture(page, "customer");
  await page.goto(origin + "/orders/synthetic-order?scene=shop-before");
  const delivery = page.locator(".supplier-delivery");
  await expect(delivery).toBeVisible();
  const heading = await page
    .getByRole("heading", { name: "Order delivery", exact: true })
    .boundingBox();
  expect((await delivery.boundingBox())?.x).toBe(heading?.x);
  // The 240 px side list stretches beside the page so its sticky list can
  // follow the page down (DESIGN §7.1). Version 2's rail rule to the footer
  // is gone with the rail: the side list has no edge and workspace pages
  // have no footer.
  const main = await page.locator(".ws-layout > main").boundingBox();
  const side = await page.locator("aside.ws-side").boundingBox();
  if (!main || !side) throw new Error("Missing workspace layout");
  expect(side.width).toBe(240);
  expect(side.y).toBe(main.y);
  expect(side.y + side.height).toBeGreaterThanOrEqual(main.y + main.height);
});
test("receipt completion preserves the keyboard focus chosen during loading", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 960 });
  const state = await fixture(page, "customer");
  let release = () => {};
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/wallet/grants/" + ids.grant, async (route) => {
    await pending;
    await route.fulfill({ json: grant });
  });
  await page.goto(origin + "/account/wallet?grant=" + ids.grant);
  const heading = page.getByRole("heading", {
    name: "Spending credit receipt",
  });
  await expect(heading).toBeFocused();
  await page.keyboard.press("Tab");
  const close = page.getByRole("button", {
    name: "Close Spending credit receipt",
  });
  await expect(close).toBeFocused();
  release();
  await expect(page.getByText("USD 0.00 remaining of USD 25.00")).toBeVisible();
  await expect(close).toBeFocused();
  expect(state.requests).toEqual([]);
  expect(state.unexpected).toEqual([]);
});
test("missing old credit receipt keeps private details absent", async ({
  page,
}) => {
  const state = await fixture(page, "customer");
  await page.goto(
    origin + "/account/wallet?grant=22200000-0000-4000-8000-000000000099",
  );
  await expect(
    page.getByRole("button", { name: "Check this credit receipt again" }),
  ).toBeVisible();
  await expect(page.getByText("USD 0.00 remaining of USD 25.00")).toHaveCount(
    0,
  );
  expect(state.requests).toEqual([]);
});

test("shop proof is composed internally and public replies stay ordinary messages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 960 });
  const state = await fixture(page, "admin");
  await page.goto(origin + "/admin/review?scene=proof");
  const audience = page.getByRole("group", { name: "Message audience" });
  await expect(audience).toBeVisible();
  await expect(page.getByLabel("Message type")).toHaveCount(0);
  await audience.getByRole("button", { name: "Internal note" }).click();
  await page.getByLabel("Message type").selectOption("proof");
  await expect(
    page.getByRole("button", { name: "Save staff proof (internal)" }),
  ).toBeVisible();
  await capture(page, "internal-shop-proof-390");
  await audience.getByRole("button", { name: "Reply" }).click();
  await expect(page.getByLabel("Message type")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Send message" }),
  ).toBeVisible();
  expect(state.requests).toEqual([]);
  expect(state.unexpected).toEqual([]);
});

for (const width of [390, 1440])
  test(`current customer delivery outcomes and success parity ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "customer");
    for (const scene of [
      "shop-before",
      "shop-no-refund",
      "shop-auto-success",
      "shop-manual-success",
    ]) {
      await page.goto(origin + "/orders/synthetic-order?scene=" + scene);
      await expect(
        page.getByRole("heading", {
          name:
            scene === "shop-before"
              ? "Delivery processing"
              : scene === "shop-no-refund"
                ? "Delivery couldn’t be completed"
                : "Delivered",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page
          .locator(".order-fact-grid > div")
          .filter({ has: page.getByText("Accepted total", { exact: true }) }),
      ).toHaveText(/Accepted total\s*USD 12\.34/);
      await capture(page, `${scene}-${String(width)}`);
    }
    const manual = await page
      .getByRole("region", { name: "Current delivery" })
      .innerText();
    await page.goto(origin + "/orders/synthetic-order?scene=shop-auto-success");
    await expect(
      page.getByRole("heading", { name: "Delivered", exact: true }),
    ).toBeVisible();
    expect(
      await page.getByRole("region", { name: "Current delivery" }).innerText(),
    ).toBe(manual);
    await page.goto(
      origin + "/orders/synthetic-order?scene=checkout-insufficient",
    );
    await expect(page.getByText(/You need USD 5\.34 more\./)).toBeVisible();
    await capture(page, `checkout-shortfall-${String(width)}`);
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
  });
test("failure without a refund requires a reviewed public explanation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 960 });
  const state = await fixture(page, "admin");
  await page.goto(origin + "/admin/review?scene=staff-failure");
  // J2: the decision is not offered on a phone; it runs from 768.
  await phoneDecisionsHidden(page, ["Mark order failed"]);
  await page.setViewportSize({ width: 768, height: 960 });
  await page.getByRole("button", { name: "Mark order failed" }).click();
  await expect(
    page.getByRole("checkbox", { name: /Refund the remaining paid amount/ }),
  ).not.toBeChecked();
  await expect(
    page.getByText(
      /If you select the refund, it will restore USD 7.34 cash and USD 5.00 spending credit/,
    ),
  ).toBeVisible();
  await page
    .getByLabel("Reason shown to the customer")
    .fill(
      "We could not complete this delivery. The refund decision needs a further evidence review.",
    );
  await page
    .getByLabel("Internal note (staff only)")
    .fill(
      "The supplier response remains inconsistent with the delivery evidence.",
    );
  await capture(page, "staff-no-refund-review-390");
  await page
    .getByRole("button", { name: "Confirm: mark order failed" })
    .click();
  await expect(
    page.getByLabel(
      "I checked that the customer-facing update explains why this action issues no wallet refund",
    ),
  ).toBeFocused();
  expect(state.requests).toEqual([]);
});

for (const width of [390, 1440]) {
  // Card #17, part 2: a refunded top-up pauses the wallet until it is taken back.
  test(`refunded top-up pauses the wallet ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const customer = await fixture(page, "customer");
    await page.route("**/api/v1/wallet", (route) =>
      route.fulfill({
        json: {
          ...wallet,
          frozen: true,
          refunds: { amounts_minor: ["9250"], missing_minor: "1250" },
          topups: [
            {
              ...topup,
              state: "review",
              notice: {
                kind: "refunded",
                amount_minor: "9250",
                credited: false,
                short: true,
              },
            },
          ],
        },
      }),
    );
    await page.goto(origin + "/account/wallet");
    await expect(
      page.getByText("You need USD 12.50 more in available cash."),
    ).toBeVisible();
    await expect(
      page.getByText("Your available cash doesn't cover it yet."),
    ).toBeVisible();
    await capture(page, `customer-paused-refund-${String(width)}`);
    expect(customer.unexpected).toEqual([]);
  });
  test(`staff take a refunded top-up back ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "admin");
    const refund = {
      record_id: "record-17",
      topup_id: "22200000-0000-4000-8000-000000000017",
      amount_minor: "5000",
      missing_minor: "0",
      paused_at: date,
      other_pause: false,
    };
    await page.route(
      "**/api/v1/admin/finance/wallets/" + ids.customer,
      (route) =>
        route.fulfill({
          json: {
            person,
            balance: { ...balance, frozen: true },
            grants: [],
            activity,
            withdrawals: [],
            refunds: [
              refund,
              {
                ...refund,
                record_id: "record-18",
                topup_id: "22200000-0000-4000-8000-000000000018",
                missing_minor: "2000",
              },
            ],
          },
        }),
    );
    await page.goto(origin + "/admin/finance/wallets/" + ids.customer);
    await expect(page.getByText("resumes when both are taken")).toBeVisible();
    await capture(page, `take-back-${String(width)}`);
    await page
      .getByRole("button", { name: "Take back USD 50.00", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: /^Take back USD 50\.00/ });
    await dialog
      .getByRole("button", { name: "Take back", exact: true })
      .click();
    await expect(
      dialog.getByText("Write at least 10 characters."),
    ).toBeVisible();
    await capture(page, `take-back-window-${String(width)}`);
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
  });
  test(`no new transfer from a paused wallet ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "admin");
    await page.route("**/api/v1/admin/finance/withdrawals?**", (route) =>
      route.fulfill({
        json: {
          withdrawals: [
            {
              ...withdrawal,
              person,
              state: "processing",
              claimed_by: "another-staff-member",
              address: "",
              paused: { refunds: 1, amount_minor: "5000" },
            },
          ],
          next: "",
        },
      }),
    );
    await page.goto(
      origin + "/admin/finance/withdrawals?withdrawal=" + ids.withdrawal,
    );
    await expect(
      page.getByText("Don't send this money. The wallet is paused."),
    ).toBeVisible();
    await capture(page, `paused-withdrawal-${String(width)}`);
    await page.getByRole("button", { name: "Record sent transfer" }).click();
    await expect(page.getByLabel("Why you record it")).toBeVisible();
    await capture(page, `paused-withdrawal-record-${String(width)}`);
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
  });
}
for (const width of [390, 1440])
  test(`all booster shares and order totals ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    const state = await fixture(page, "admin");
    await page.goto(
      origin + "/admin/finance/booster-earnings?order_id=synthetic-order",
    );
    await expect(page.getByText("USD 45.00", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Earnings status")).toHaveCount(0);
    await capture(page, `order-booster-pay-${String(width)}`);
    expect(state.requests).toEqual([]);
    expect(state.unexpected).toEqual([]);
  });
