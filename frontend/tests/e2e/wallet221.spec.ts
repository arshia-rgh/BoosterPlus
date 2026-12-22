import { expect, test, type Page } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // Own dependency cache per spec and worker: a shared optimizer would
    // reload other specs' pages mid-test.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-wallet221-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/wallet221", import.meta.url)),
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
    throw new Error("Missing wallet fixture address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});
const id = "97b3072e-7cc7-42b8-9565-c4dc39f38692";
const address = `0x${"ab".repeat(20)}`,
  hash = `0x${"cd".repeat(32)}`;
async function fixture(page: Page, admin = false) {
  const state = {
    balance: "8000",
    held: "0",
    failedRead: false,
    failAfterCommitted: false,
    topup: false,
    topupState: "new",
    funding: true,
    withdrawal: "",
    claimedBy: "",
    hash: "",
    reason: "",
    topupKey: "",
    withdrawalKey: "",
    version: 1,
    fee: "customer",
    rate: "fixed",
    min: "1000",
    writes: 0,
    withdrawalDelay: 0,
  };
  const settings = () => ({
    version: state.version,
    fee_mode: state.fee,
    rate_mode: state.rate,
    min_topup_minor: state.min,
    min_withdraw_minor: "1000",
  });
  const record = () => ({
    id,
    user_id: "customer",
    request_key: state.withdrawalKey,
    currency: "usdtbsc",
    network: "bsc",
    amount_minor: "1500",
    address,
    memo: "",
    state: state.withdrawal,
    claimed_by: state.claimedBy,
    transaction_hash: state.hash,
    reason: state.reason,
    created_at: "2026-11-02T12:00:00Z",
  });
  const topup = () => ({
    policy_id: "policy-wallet",
    settings_version: 1,
    rate_mode: "fixed",
    fee_mode: "customer",
    id,
    request_key: state.topupKey,
    state: state.topupState,
    checkout_url:
      state.topupState === "awaiting_payment"
        ? "https://nowpayments.io/payment/?iid=12345"
        : "",
    amount_minor: "1500",
    created_at: "2026-11-02T12:00:00Z",
  });
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request(),
      p = new URL(req.url()).pathname.replace("/api/v1", "");
    const send = (json: unknown, status = 200) =>
      route.fulfill({ json, status });
    const balance = {
      available_minor: state.balance,
      held_minor: state.held,
      frozen: false,
    };
    if (
      p.endsWith("/session") &&
      new URL(page.url()).searchParams.has("anonymous")
    )
      return send({
        portal: "customer",
        user: null,
        capabilities: [],
        google_enabled: false,
        google_linked: false,
        mfa_required: false,
        terms_version: "1",
        terms_url: "/terms",
        csrf_token: "x".repeat(48),
      });
    if (p.endsWith("/session"))
      return send({
        portal: admin ? "admin" : "customer",
        user: {
          id: admin ? "staff" : "customer",
          portal: admin ? "admin" : "customer",
          role: admin ? "owner" : "customer",
          email: "fixture@example.test",
          display_name: "Fixture",
          staff_alias: "",
          suspended: false,
          mfa_enabled: admin,
          notify_updates: false,
        },
        capabilities: admin ? ["admin", "owner"] : ["account"],
        google_enabled: false,
        google_linked: false,
        mfa_required: false,
        terms_version: "1",
        terms_url: "/terms",
        csrf_token: "x".repeat(48),
      });
    if (p === "/me/overview")
      return send({
        active: [],
        attention: [],
        upcoming: [],
        messages: [],
        more_active: false,
        more_attention: false,
        more_upcoming: false,
        more_messages: false,
      });
    if (p === "/wallet/balance")
      return state.failedRead
        ? send({ code: "unavailable" }, 503)
        : send(balance);
    if (p === "/wallet/activity") return send({ entries: [], next: "" });
    if (p === "/wallet")
      return send({
        ...balance,
        funding_available: state.funding,
        funding_policy: state.funding
          ? {
              id: "policy-wallet",
              label: "Wallet funding agreement",
              text: "Your wallet receives the USD amount after payment verification.",
            }
          : null,
        routes: [
          { code: "usdtbsc", network: "bsc", label: "USDT on BNB Smart Chain" },
        ],
        settings: settings(),
        topups: state.topup ? [topup()] : [],
        entries: [],
        withdrawals: state.withdrawal ? [record()] : [],
      });
    if (p === "/wallet/withdrawals") {
      const body = req.postDataJSON() as {
        request_key: string;
        amount_minor: string;
        address: string;
      };
      expect(body.amount_minor).toBe("1500");
      expect(body.address).toBe(address);
      state.withdrawalKey = body.request_key;
      state.writes++;
      state.withdrawal = "pending";
      state.balance = "6500";
      state.held = "1500";
      if (state.withdrawalDelay)
        await new Promise((resolve) =>
          setTimeout(resolve, state.withdrawalDelay),
        );
      return send(record());
    }
    if (p === "/wallet/topups") {
      const body = req.postDataJSON() as {
        request_key: string;
        amount_minor: string;
      };
      expect(body.amount_minor).toBe("1500");
      state.topupKey = body.request_key;
      state.writes++;
      state.topup = true;
      if (state.failAfterCommitted) return send({ code: "server_error" }, 503);
      return send(topup());
    }
    if (p === "/admin/finance/withdrawals")
      return send({
        withdrawals: new URL(req.url()).searchParams.get("after")
          ? []
          : [record()],
        next: new URL(req.url()).searchParams.get("after") ? "" : "cursor",
      });
    if (p.endsWith("/takeover")) {
      const body = req.postDataJSON() as { reviewed: boolean; reason: string };
      expect(body.reviewed).toBe(true);
      expect(body.reason.length).toBeGreaterThanOrEqual(10);
      state.claimedBy = "staff";
      return send(record());
    }
    if (p.endsWith("/claim")) {
      state.claimedBy = "staff";
      state.withdrawal = "processing";
      return send(record());
    }
    if (p.endsWith("/decision")) {
      const body = req.postDataJSON() as {
        state: string;
        reason: string;
        transaction_hash: string;
      };
      state.withdrawal = body.state;
      state.hash = body.transaction_hash;
      state.reason = body.reason;
      return send(record());
    }
    if (p === "/admin/finance/wallet-settings") {
      if (req.method() === "POST") {
        const body = req.postDataJSON() as ReturnType<typeof settings>;
        state.version++;
        state.rate = body.rate_mode;
        state.fee = body.fee_mode;
        state.min = body.min_topup_minor;
      }
      return send(settings());
    }
    return send({ code: "no_fixture" }, 404);
  });
  return state;
}
async function capture(page: Page, name: string) {
  if (process.env.WALLET221_CAPTURES)
    await page.screenshot({
      path: path.join(process.env.WALLET221_CAPTURES, name + ".png"),
      fullPage: true,
    });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
}
for (const width of [320, 390, 820, 1440]) {
  test(`profile, header and withdrawal review at ${String(width)}px`, async ({
    page,
  }) => {
    const state = await fixture(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + "/account");
    await expect(
      page.getByRole("button", {
        name: "Wallet, cash USD 80.00, spending credit USD 0.00",
      }),
    ).toBeVisible();
    await capture(page, "overview-" + String(width));
    // Card #565: a new account's overview is "Start with a game" (no Wallet
    // card); Withdraw lives on the wallet page.
    await page.goto(origin + "/account/wallet");
    await page.getByRole("button", { name: "Withdraw", exact: true }).click();
    // Card #569 (Wallet board): amount and address together, then a review.
    const modal = page.getByRole("dialog", { name: "Withdraw" });
    await expect(modal).toBeVisible();
    await page.getByLabel("Amount to withdraw (USD)").fill("15");
    await page.getByLabel("BNB Smart Chain receiving address").fill(address);
    await page.getByRole("button", { name: "Review request" }).click();
    await expect(
      page.getByRole("heading", { name: "Review your withdrawal" }),
    ).toBeFocused();
    const visibleHeading = await modal.evaluate((dialog) => {
      const h = dialog.querySelector(".wl-panel")?.getBoundingClientRect(),
        r = dialog.getBoundingClientRect();
      return (
        !!h &&
        h.top >= r.top &&
        h.bottom <= r.bottom &&
        r.left >= 0 &&
        r.right <= innerWidth + 1
      );
    });
    expect(visibleHeading).toBe(true);
    if (process.env.WALLET221_CAPTURES)
      await page.screenshot({
        path: path.join(
          process.env.WALLET221_CAPTURES,
          `review-viewport-${String(width)}.png`,
        ),
      });

    await capture(page, "request-" + String(width));
    expect(state.writes).toBe(0);
    await page.getByRole("button", { name: "Withdraw USD 15.00" }).click();
    await expect(
      modal.getByText(
        "Your withdrawal request was received. Track it under Withdrawal requests.",
      ),
    ).toBeVisible();
    // The header ✕ and the received view's own Close share the name.
    await modal
      .getByRole("button", { name: "Close", exact: true })
      .last()
      .click();
    await expect(
      page.getByRole("button", {
        name: "Wallet, cash USD 65.00, spending credit USD 0.00",
      }),
    ).toBeVisible();
    // The header wallet chip's popover (§6.9) repeats the held figure, so
    // read it from the page's own wallet panel.
    const wallet = page.getByRole("region", { name: "Your wallet balance" });
    await expect(
      wallet.getByText("Held for withdrawals", { exact: true }),
    ).toBeVisible();
    await expect(wallet.getByText("USD 15.00", { exact: true })).toBeVisible();
    expect(state.writes).toBe(1);
  });
}
test("top-up creates one payment, shows pending and resumes a return to the same order", async ({
  page,
}) => {
  const state = await fixture(page);
  let departures = 0;
  await page.route("https://nowpayments.io/**", async (route) => {
    departures++;
    await route.fulfill({
      contentType: "text/html",
      body: "<h1>Synthetic hosted wallet top-up</h1>",
    });
  });
  await page.goto(origin + "/account/wallet?action=topup&order=" + id);
  const amount = page.getByLabel("Amount to add (USD)");
  await amount.fill("9.99");
  await page.getByLabel(/I accept the funding terms/).check();
  await page.getByRole("button", { name: "Continue to NOWPayments" }).click();
  // DESIGN §8.1: the error sits under its field, which is marked and focused.
  await expect(amount).toHaveAttribute("aria-invalid", "true");
  await expect(amount).toHaveAccessibleDescription(
    /Enter at least USD 10\.00\./,
  );
  await expect(amount).toBeFocused();
  await amount.fill("15");
  await page.getByLabel(/I accept the funding terms/).check();
  await page.getByRole("button", { name: "Continue to NOWPayments" }).click();
  const prep = page.getByRole("dialog", {
    name: "Preparing your wallet top-up.",
  });
  await expect(prep).toBeVisible();
  await expect(prep.locator(".portal-loader")).toBeVisible();
  if (process.env.WALLET221_CAPTURES)
    await page.screenshot({
      path: path.join(process.env.WALLET221_CAPTURES, "topup-preparing.png"),
    });
  state.topupState = "awaiting_payment";
  await expect(page).toHaveURL("https://nowpayments.io/payment/?iid=12345");
  await page.goto(origin + "/account/wallet?topup=" + id);
  await expect(
    page
      .getByRole("dialog", { name: "Your top-up" })
      .getByRole("button", { name: "Continue to NOWPayments" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close Your top-up" }).click();
  await expect(
    page.getByRole("link", { name: "Back to your order" }),
  ).toHaveAttribute("href", `/orders/${id}/payment`);
  expect(departures).toBe(1);
  expect(state.writes).toBe(1);
  await expect(
    page.getByRole("button", {
      name: "Wallet, cash USD 80.00, spending credit USD 0.00",
    }),
  ).toBeVisible();
});
test("unknown balance and signed-out navigation never display a fake zero", async ({
  page,
}) => {
  const state = await fixture(page);
  state.failedRead = true;
  await page.goto(origin + "/account");
  await expect(page.locator(".wallet-chip-status")).toHaveText(
    "Balance unavailable",
  );
  await expect(page.getByText("USD 0.00", { exact: true })).toHaveCount(0);
  await page.goto(origin + "/?anonymous=1");
  await expect(page.locator(".wallet-chip")).toHaveCount(0);
});
test("admin claims, records proof, or explicitly releases with reason", async ({
  page,
}) => {
  const state = await fixture(page, true);
  state.withdrawal = "pending";
  await page.goto(origin + "/admin/finance");
  await page
    .getByRole("button", { name: "Review USD 15.00 withdrawal" })
    .click();
  await page.getByRole("button", { name: "Claim for manual transfer" }).click();
  await expect(page.getByText(address, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Record completed transfer" }).click();
  await page
    .getByRole("button", { name: "Confirm completed transfer" })
    .click();
  // #570 (DESIGN §8.1): each field shows its own error after a failed submit.
  await expect(page.getByText("Enter a valid transaction hash.")).toBeVisible();
  await expect(
    page.getByLabel("BNB Smart Chain transaction hash"),
  ).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("BNB Smart Chain transaction hash").fill(hash);
  await page
    .getByRole("button", { name: "Confirm completed transfer" })
    .click();
  await expect(page.getByText("Enter a valid transfer time.")).toBeVisible();
  await page.getByLabel("Time the transfer was sent").fill("2026-11-02T22:00");
  await capture(page, "staff-proof");
  await page
    .getByRole("button", { name: "Confirm completed transfer" })
    .click();
  await expect(page.getByText(hash, { exact: true })).toBeVisible();
  state.withdrawal = "pending";
  state.claimedBy = "";
  state.hash = "";
  await page.reload();
  await page
    .getByRole("button", { name: "Review USD 15.00 withdrawal" })
    .click();
  await page.getByRole("button", { name: "Fail and release hold" }).click();
  await page
    .getByLabel("Reason shown to the wallet holder")
    .fill("The supplied destination does not accept USDT.");
  await page
    .getByRole("button", { name: "Confirm failure and release" })
    .click();
  // #570: the label and the reason are a separate term and value.
  await expect(
    page.getByText("Reason shown to the wallet holder"),
  ).toBeVisible();
  await expect(
    page.getByText("The supplied destination does not accept USDT."),
  ).toBeVisible();
});
test("owner reviews supported fee/rate combinations and both minimums", async ({
  page,
}) => {
  await fixture(page, true);
  await page.goto(origin + "/admin/finance?settings");
  // #570: segmented controls; NOWPayments refuses a floating rate while the
  // customer pays its fee.
  const rate = page.getByRole("group", { name: "Top-up exchange rate" });
  await expect(rate.getByRole("button", { name: "Floating" })).toBeDisabled();
  await page
    .getByRole("group", { name: "NOWPayments processing fee paid by" })
    .getByRole("button", { name: "PLAYORA" })
    .click();
  await rate.getByRole("button", { name: "Floating" }).click();
  await page.getByLabel("Minimum top-up").fill("12.50");
  await page.getByRole("button", { name: "Save wallet settings" }).click();
  await expect(page.getByRole("status")).toContainText("Wallet settings saved");
  await capture(page, "finance-settings");
  await expect(page.getByLabel("Minimum top-up")).toHaveValue("12.50");
  const issues = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(issues.violations.map((v) => v.id)).toEqual([]);
});

test("lost response resumes the committed top-up and preserves the accepted fee rate", async ({
  page,
}) => {
  const state = await fixture(page);
  state.failAfterCommitted = true;
  await page.goto(origin + "/account/wallet?action=topup");
  await page.getByLabel("Amount to add (USD)").fill("15");
  await page.getByLabel(/I accept the funding terms/).check();
  await page.getByRole("button", { name: "Continue to NOWPayments" }).click();
  await expect(
    page.getByRole("button", { name: "View this request" }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "View this request" }).click();
  state.rate = "floating";
  state.fee = "merchant";
  state.version = 2;
  await page.reload();
  await expect(page.getByRole("dialog", { name: "Your top-up" })).toContainText(
    "Fixed exchange rate · Processing fee paid by you",
  );
  expect(state.writes).toBe(1);
});
test("owner takes over a withdrawal only after reviewing earlier transfers, and can page the queue", async ({
  page,
}) => {
  const state = await fixture(page, true);
  state.withdrawal = "processing";
  state.claimedBy = "former-staff";
  await page.goto(origin + "/admin/finance");
  await page
    .getByRole("button", { name: "Review USD 15.00 withdrawal" })
    .click();
  await page.getByRole("button", { name: "Review owner takeover" }).click();
  await page
    .getByLabel("Reason for takeover")
    .fill(
      "The prior operator left and their transfer history has been checked.",
    );
  // DESIGN §6.9: the button stays enabled and asks for the tick.
  await page.getByRole("button", { name: "Confirm takeover" }).click();
  await expect(page.getByText("Tick this box to continue.")).toBeVisible();
  await page
    .getByLabel(
      "I checked the previous staff member’s transfer records and outstanding sends",
    )
    .check();
  await page.getByRole("button", { name: "Confirm takeover" }).click();
  await expect(
    page.getByRole("button", { name: "Record completed transfer" }),
  ).toBeVisible();
  // #570: the review sits beside the list (board); paging needs no close.
  await page.getByRole("button", { name: "Next requests" }).click();
  await expect(page.getByText("No withdrawal requests.")).toBeVisible();
  await page.getByRole("button", { name: "Latest requests" }).click();
  await page
    .getByRole("button", { name: "Review USD 15.00 withdrawal" })
    .click();
  await expect(page.getByText(address, { exact: true })).toBeVisible();
});

test("public home, game and order headers show exact available funds at enlarged mobile text size", async ({
  page,
}) => {
  const state = await fixture(page);
  state.balance = "12345678901";
  await page.setViewportSize({ width: 320, height: 760 });
  for (const url of ["/", "/games/mobile-legends", "/orders/" + id]) {
    await page.goto(origin + url);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "150%";
    });
    await expect(
      page.getByRole("button", {
        name: "Wallet, cash USD 123456789.01, spending credit USD 0.00",
      }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  }
});

test("opening either wallet dialog makes no financial writes; Escape restores the launcher and browser Back closes the dialog", async ({
  page,
}) => {
  const state = await fixture(page);
  // Top up and Withdraw are on the wallet page since the account home was
  // rebuilt to the canvas Account board (card #565), which links there (#609).
  await page.goto(origin + "/account/wallet");
  const topup = page.getByRole("button", { name: "Top up", exact: true });
  await topup.click();
  await expect(
    page.getByRole("dialog", { name: "Top up your wallet" }),
  ).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/account/wallet");
  await page.keyboard.press("Escape");
  await expect(topup).toBeFocused();
  await page.getByRole("button", { name: "Withdraw", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Withdraw", exact: true }),
  ).toBeFocused();
  expect(state.writes).toBe(0);
});
test("dismissing preparation or receiving an exceptional invoice preserves a single request without later redirect", async ({
  page,
}) => {
  const state = await fixture(page);
  // R-013: the wallet re-reads when the visitor returns (at most every 30 s),
  // so the test controls the clock to reach that return.
  await page.clock.install();
  let departures = 0;
  await page.route("https://nowpayments.io/**", async (route) => {
    departures++;
    await route.abort();
  });
  // Top up and Withdraw are on the wallet page since the account home was
  // rebuilt to the canvas Account board (card #565), which links there (#609).
  await page.goto(origin + "/account/wallet");
  await page.getByRole("button", { name: "Top up", exact: true }).click();
  await page.getByLabel("Amount to add (USD)").fill("15");
  await page.getByLabel(/I accept the funding terms/).check();
  await page.getByRole("button", { name: "Continue to NOWPayments" }).click();
  await expect(page).toHaveURL(new RegExp("/account/wallet\\?topup="));
  await page.getByRole("button", { name: "View wallet while we wait" }).click();
  await expect(page.getByRole("dialog", { name: "Your top-up" })).toBeVisible();
  await page.getByRole("button", { name: "Close Your top-up" }).click();
  state.topupState = "awaiting_payment";
  // R-013: no Refresh control; returning to the page re-reads the wallet.
  await expect(
    page.getByRole("button", { name: "Refresh wallet", exact: true }),
  ).toHaveCount(0);
  await page.clock.fastForward(31_000);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  // Card #569: Recent top-ups is a table; each row links to its receipt.
  await page
    .getByRole("region", { name: "Recent top-ups" })
    .getByRole("link")
    .first()
    .click();
  await expect(
    page
      .getByRole("dialog", { name: "Your top-up" })
      .getByRole("button", { name: "Continue to NOWPayments" }),
  ).toBeVisible();
  expect(departures).toBe(0);
  expect(state.writes).toBe(1);
});
test("provider terms review exits preparation with a support path", async ({
  page,
}) => {
  const state = await fixture(page);
  state.topupState = "terms_review";
  await page.goto(origin + "/account/wallet?action=topup");
  await page.getByLabel("Amount to add (USD)").fill("15");
  await page.getByLabel(/I accept the funding terms/).check();
  await page.getByRole("button", { name: "Continue to NOWPayments" }).click();
  await expect(page.getByRole("dialog", { name: "Your top-up" })).toContainText(
    "Invoice terms under review",
  );
  await expect(
    page.getByRole("dialog", { name: "Preparing your wallet top-up." }),
  ).toHaveCount(0);
  expect(state.writes).toBe(1);
});

test("keeps branded preparation visible during a slow external handoff and does not reopen it after Back", async ({
  page,
}) => {
  const state = await fixture(page);
  let release = () => {};
  const response = new Promise<void>((resolve) => {
    release = resolve;
  });
  let departures = 0;
  await page.route("https://nowpayments.io/**", async (route) => {
    departures++;
    await response;
    await route.fulfill({
      contentType: "text/html",
      body: "<h1>Synthetic payment</h1>",
    });
  });
  await page.goto(origin + "/account/wallet?action=topup");
  await page.getByLabel("Amount to add (USD)").fill("15");
  await page.getByLabel(/I accept the funding terms/).check();
  await page.getByRole("button", { name: "Continue to NOWPayments" }).click();
  await expect(
    page.getByRole("dialog", { name: "Preparing your wallet top-up." }),
  ).toBeVisible();
  await page.evaluate(() => {
    window.addEventListener(
      "pagehide",
      () => {
        const loader = document.querySelector<HTMLDialogElement>(
          "dialog.payment-preparation-dialog[open]",
        );
        sessionStorage.setItem(
          "fixture-loader-at-departure",
          String(!!loader && loader.getBoundingClientRect().height > 0),
        );
      },
      { once: true },
    );
  });
  state.topupState = "awaiting_payment";
  await expect.poll(() => departures).toBe(1);
  release();
  await expect(page).toHaveURL("https://nowpayments.io/payment/?iid=12345");
  await page.goBack();
  await expect(page.getByRole("dialog", { name: "Your top-up" })).toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "Preparing your wallet top-up." }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("fixture-loader-at-departure"),
    ),
  ).toBe("true");
  expect(departures).toBe(1);
});

test("unpublished wallet funding terms block only top-up creation", async ({
  page,
}) => {
  const state = await fixture(page);
  state.funding = false;
  await page.goto(origin + "/account/wallet?action=topup");
  await expect(page.getByRole("dialog")).toContainText(
    "Wallet top-ups are currently unavailable",
  );
  await expect(
    page.getByRole("button", { name: "Continue to NOWPayments" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Withdraw", exact: true }).click();
  await expect(page.getByLabel("Amount to withdraw (USD)")).toBeVisible();
  expect(state.writes).toBe(0);
});

test("leaving an in-flight withdrawal opens wallet activity and does not cancel the recorded hold", async ({
  page,
}) => {
  const state = await fixture(page);
  state.withdrawalDelay = 1000;
  // Top up and Withdraw are on the wallet page since the account home was
  // rebuilt to the canvas Account board (card #565), which links there (#609).
  await page.goto(origin + "/account/wallet");
  await page.getByRole("button", { name: "Withdraw", exact: true }).click();
  await page.getByLabel("Amount to withdraw (USD)").fill("15");
  await page.getByLabel("BNB Smart Chain receiving address").fill(address);
  await page.getByRole("button", { name: "Review request" }).click();
  await page.getByRole("button", { name: "Withdraw USD 15.00" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Sending your request…");
  await dialog.getByRole("button", { name: "View wallet activity" }).click();
  await expect(page).toHaveURL(origin + "/account/wallet");
  await expect(
    page.getByText("Held for withdrawals", { exact: true }),
  ).toBeVisible();
  // The held amount, in the balance summary (the activity list repeats it).
  await expect(
    page
      .getByRole("region", { name: "Your wallet balance" })
      .getByText("USD 15.00", { exact: true }),
  ).toBeVisible();
  expect(state.writes).toBe(1);
});
