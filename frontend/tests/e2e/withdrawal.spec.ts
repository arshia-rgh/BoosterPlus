import { expect, test, type Page } from "@playwright/test";
import {
  walletActivitySchema,
  walletSchema,
  withdrawalSchema,
  type Withdrawal,
} from "../../app/wallet/model";
import { enroll, fixture, signIn } from "./identity-fixtures";

/** Kind, cash change and held change, in cents, newest first. */
type Entry = [kind: string, cash: string, held: string];
const cents = (usd: string) => String(Math.round(Number(usd) * 100));

/** The balance on the page, the balance in the wallet and every wallet record. */
async function expectWallet(
  page: Page,
  portal: "customer" | "booster",
  available: string,
  held: string,
  entries: Entry[],
) {
  const booster = portal === "booster";
  const api = booster ? "/api/v1/booster/wallet" : "/api/v1/wallet";
  await page.goto(booster ? "/booster/wallet" : "/account/wallet");
  const figure = (label: string) =>
    page
      .locator(booster ? ".wl-kpi" : ".wl-figures > div")
      .filter({ hasText: label });
  await expect(
    figure(booster ? "Available earnings" : "Available cash"),
  ).toContainText(`USD ${available}`);
  await expect(figure("Held for withdrawals")).toContainText(`USD ${held}`);
  const wallet = walletSchema.parse(await (await page.request.get(api)).json());
  expect(wallet.available_minor).toBe(cents(available));
  expect(wallet.held_minor).toBe(cents(held));
  const activity = walletActivitySchema.parse(
    await (await page.request.get(api + "/activity")).json(),
  );
  // Each record also keeps the balance it left behind.
  let cash = 0;
  let onHold = 0;
  const expected = entries
    .toReversed()
    .map(([kind, cashDelta, heldDelta]) => ({
      kind,
      cash_delta: cashDelta,
      promo_delta: "0",
      held_delta: heldDelta,
      balance_after: {
        cash_minor: String((cash += Number(cashDelta))),
        promo_minor: "0",
        held_minor: String((onHold += Number(heldDelta))),
      },
    }))
    .toReversed();
  expect(activity.entries).toMatchObject(expected);
}

/** Sends the withdrawal form from the open wallet and returns the request. */
async function requestWithdrawal(
  page: Page,
  portal: "customer" | "booster",
  amount: string,
  address: string,
  left: string,
) {
  await page.getByRole("button", { name: "Withdraw", exact: true }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Amount to withdraw").fill(amount);
  if (portal === "booster")
    await form.getByRole("button", { name: "Continue", exact: true }).click();
  await form.getByLabel("BNB Smart Chain receiving address").fill(address);
  await form
    .getByRole("button", {
      name: portal === "booster" ? "Review your withdrawal" : "Review request",
    })
    .click();
  await expect(form.getByText(address)).toBeVisible();
  await expect(form.getByText(`USD ${left}`, { exact: true })).toBeVisible();
  const sent = page.waitForResponse(
    (response) =>
      response.url().endsWith("/wallet/withdrawals") &&
      response.request().method() === "POST",
  );
  await form.getByRole("button", { name: `Withdraw USD ${amount}` }).click();
  const response = await sent;
  expect(response.status()).toBe(200);
  await expect(
    form.getByRole("region", { name: "Your request was received" }),
  ).toBeVisible();
  return withdrawalSchema.parse(await response.json());
}

/** Opens the request from the staff queue. */
async function openRequest(
  page: Page,
  portal: "customer" | "booster",
  amount: string,
) {
  await page.goto(`/admin/finance/withdrawals?portal=${portal}`);
  await page
    .getByRole("button", { name: `Review USD ${amount} withdrawal` })
    .click();
}

/** Claims the open request and records its made-up transfer; nothing is sent. */
async function recordPayout(page: Page, item: Withdrawal, hash: string) {
  await expect(page.getByText("Unassigned", { exact: true })).toBeVisible();
  // Only the staff member who claims the request sees where to send it.
  await expect(page.getByText(item.address)).toHaveCount(0);
  const unclaimed = await page.request.get(
    `/api/v1/admin/finance/withdrawals?withdrawal=${item.id}`,
  );
  expect(unclaimed.status()).toBe(200);
  const listed = await unclaimed.text();
  expect(listed).toContain(item.id);
  expect(listed).not.toContain(item.address);
  await page.getByRole("button", { name: "Claim for manual transfer" }).click();
  await expect(page.getByText(item.address)).toBeVisible();
  await page.getByRole("button", { name: "Record completed transfer" }).click();
  await page.getByLabel("BNB Smart Chain transaction hash").fill(hash);
  // The field takes whole seconds: use the first one after the request, once it
  // has passed. A time before the request or in the future is refused.
  const sent = new Date(
    (Math.floor(Date.parse(item.created_at) / 1000) + 1) * 1000,
  );
  await expect.poll(() => Date.now()).toBeGreaterThan(sent.getTime());
  const local = new Date(sent.getTime() - sent.getTimezoneOffset() * 60000);
  await page
    .getByLabel("Time the transfer was sent")
    // Browsers drop zero seconds from this field's value.
    .fill(local.toISOString().slice(0, 19).replace(/:00$/, ""));
  await page
    .getByRole("button", { name: "Confirm completed transfer" })
    .click();
  await expect(page.getByText(/^Transfer sent /)).toContainText(hash);
  return sent.toISOString();
}

/** The holder's newest request, as stored: paid, where, when and with what proof. */
async function expectPaid(
  page: Page,
  api: string,
  item: Withdrawal,
  hash: string,
  sentAt: string,
) {
  const recorded = walletSchema.parse(
    await (await page.request.get(api)).json(),
  ).withdrawals[0];
  expect(recorded).toMatchObject({
    id: item.id,
    amount_minor: item.amount_minor,
    state: "completed",
    address: item.address,
    transaction_hash: hash,
  });
  expect(new Date(recorded?.sent_at ?? "").toISOString()).toBe(sentAt);
}

test("a withdrawal is held, paid with proof or refused, to the cent", async ({
  page,
  browser,
  request,
}, info) => {
  test.setTimeout(240000);
  const project = info.project.name;
  // R-088: staff pages are read-only below 768.
  if ((page.viewportSize()?.width ?? 1280) < 768)
    await page.setViewportSize({ width: 768, height: 1024 });
  const newPage = async () =>
    (
      await browser.newContext({
        baseURL: "http://127.0.0.1:4173",
        viewport: info.project.use.viewport ?? null,
        isMobile: info.project.use.isMobile ?? false,
        hasTouch: info.project.use.hasTouch ?? false,
      })
    ).newPage();
  const customer = await newPage();
  const booster = await newPage();
  try {
    await signIn(
      page,
      request,
      fixture(project, "withdrawadmin"),
      "/admin/login",
    );
    await enroll(page);
    await signIn(customer, request, fixture(project, "withdrawcustomer"));
    await expect(
      customer.getByRole("heading", { name: "Your account", level: 1 }),
    ).toBeVisible();
    const funded: Entry = ["fixture", "5037", "0"];
    const hold: Entry = ["withdrawal_hold", "-2005", "2005"];
    const paid: Entry = ["withdrawal_completed", "0", "-2005"];

    await test.step("Customer: request, payout with proof, result", async () => {
      await expectWallet(customer, "customer", "50.37", "0.00", [funded]);
      const address = "0x" + "a1".repeat(20);
      const hash = "0x" + "c3".repeat(32);
      const item = await requestWithdrawal(
        customer,
        "customer",
        "20.05",
        address,
        "30.32",
      );
      await expectWallet(customer, "customer", "30.32", "20.05", [
        hold,
        funded,
      ]);
      await openRequest(page, "customer", "20.05");
      const sentAt = await recordPayout(page, item, hash);
      await expectWallet(customer, "customer", "30.32", "0.00", [
        paid,
        hold,
        funded,
      ]);
      await customer.goto(`/account/wallet?withdrawal=${item.id}`);
      const receipt = customer.getByRole("dialog", { name: "Your withdrawal" });
      await expect(receipt.getByText("Withdrawal completed")).toBeVisible();
      await receipt
        .getByRole("button", { name: "Destination and transfer details" })
        .click();
      await expect(receipt.getByText(hash)).toBeVisible();
      expect(item.address).toBe(address);
      await expectPaid(customer, "/api/v1/wallet", item, hash, sentAt);
    });

    await test.step("Customer: a refused request returns the money once", async () => {
      await customer.goto("/account/wallet");
      const item = await requestWithdrawal(
        customer,
        "customer",
        "10.01",
        "0x" + "a1".repeat(20),
        "20.31",
      );
      const refused: Entry = ["withdrawal_hold", "-1001", "1001"];
      const returned: Entry = ["withdrawal_release", "1001", "-1001"];
      await expectWallet(customer, "customer", "20.31", "10.01", [
        refused,
        paid,
        hold,
        funded,
      ]);
      await openRequest(page, "customer", "10.01");
      await page.getByRole("button", { name: "Fail and release hold" }).click();
      const reason = "Synthetic refusal: please send a new request.";
      await page.getByLabel("Reason shown to the wallet holder").fill(reason);
      const decided = page.waitForRequest((sent) =>
        sent.url().endsWith(`/withdrawals/${item.id}/decision`),
      );
      await page
        .getByRole("button", { name: "Confirm failure and release" })
        .click();
      await expect(page.getByText(/^Failed · hold released\./)).toBeVisible();
      // The same decision arriving again must not return the money twice.
      const decision = await decided;
      const again = await page.request.fetch(decision, {
        // Playwright leaves out Origin, which the server requires.
        headers: { ...decision.headers(), origin: new URL(page.url()).origin },
      });
      expect(again.status()).toBe(200);
      await expectWallet(customer, "customer", "30.32", "0.00", [
        returned,
        refused,
        paid,
        hold,
        funded,
      ]);
      await customer.goto(`/account/wallet?withdrawal=${item.id}`);
      await expect(
        customer.getByRole("dialog", { name: "Your withdrawal" }),
      ).toContainText(reason);
    });

    await test.step("Booster: pay release, request, payout with proof, result", async () => {
      await signIn(
        booster,
        request,
        fixture(project, "withdrawbooster"),
        "/booster/login",
      );
      await enroll(booster);
      await expectWallet(booster, "booster", "0.00", "0.00", []);
      await page.goto(
        `/admin/finance/booster-earnings/${fixture(project, "withdraw_pay")}`,
      );
      await page
        .getByRole("button", { name: "Pay USD 30.45", exact: true })
        .click();
      const release = page.getByRole("dialog");
      await release
        .getByLabel("Staff note")
        .fill("Synthetic release of approved work.");
      await release.getByRole("button", { name: "Pay now" }).click();
      await expect(page.getByText(/^Paid USD 30\.45 on /)).toBeVisible();
      const earned: Entry = ["booster_earnings", "3045", "0"];
      await expectWallet(booster, "booster", "30.45", "0.00", [earned]);
      const hash = "0x" + "d4".repeat(32);
      const item = await requestWithdrawal(
        booster,
        "booster",
        "12.30",
        "0x" + "b2".repeat(20),
        "18.15",
      );
      const held: Entry = ["withdrawal_hold", "-1230", "1230"];
      await expectWallet(booster, "booster", "18.15", "12.30", [held, earned]);
      await openRequest(page, "booster", "12.30");
      const sentAt = await recordPayout(page, item, hash);
      await expectWallet(booster, "booster", "18.15", "0.00", [
        ["withdrawal_completed", "0", "-1230"],
        held,
        earned,
      ]);
      await booster.goto(`/booster/wallet?withdrawal=${item.id}`);
      await expect(booster.getByText(hash)).toBeVisible();
      await expect(
        booster.getByText("Withdrawal completed").first(),
      ).toBeVisible();
      await expectPaid(booster, "/api/v1/booster/wallet", item, hash, sentAt);
    });
  } finally {
    await customer.context().close();
    await booster.context().close();
  }
});
