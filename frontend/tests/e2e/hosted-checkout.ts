import { createHmac } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { walletSchema } from "../../app/wallet/model";

/** Each purchase exercises a verified wallet top-up against the isolated provider. */
export async function payFromFixtureWallet(page: Page) {
  const orderURL = page.url();
  if (new URL(orderURL).origin !== "http://127.0.0.1:4173")
    throw new Error("Wallet test requires the isolated storefront");
  await page.goto("/account/wallet?action=topup");
  await page.route("https://nowpayments.io/**", async (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname !== "/payment/" ||
      !/^[1-9][0-9]*$/.test(url.searchParams.get("iid") ?? "")
    ) {
      await route.abort();
      return;
    }
    await route.fulfill({
      contentType: "text/html",
      body: "<h1>Isolated wallet top-up</h1>",
    });
  });
  const topup = page
    .getByRole("dialog")
    .filter({ has: page.getByLabel("Amount to add") });
  await topup.getByLabel("Amount to add").fill("1000.00");
  await topup.getByLabel(/I accept the funding terms/).check();
  await topup.getByRole("button", { name: "Continue to NOWPayments" }).click();
  await expect(page).toHaveURL(
    /^https:\/\/nowpayments\.io\/payment\/\?iid=[1-9][0-9]*$/,
  );
  const paymentID = new URL(page.url()).searchParams.get("iid");
  const body = JSON.stringify({
    payment_id: paymentID,
    payment_status: "finished",
  });
  const signature = createHmac(
    "sha512",
    "synthetic-payment-ipn-secret-for-tests",
  )
    .update(body)
    .digest("hex");
  for (let i = 0; i < 2; i++) {
    const response = await page.request.post(
      "http://127.0.0.1:4173/api/v1/webhooks/payments/nowpayments",
      {
        data: body,
        headers: {
          "Content-Type": "application/json",
          "X-Nowpayments-Sig": signature,
        },
      },
    );
    expect(response.status()).toBe(204);
  }
  await expect
    .poll(
      async () =>
        walletSchema.parse(
          await (
            await page.request.get("http://127.0.0.1:4173/api/v1/wallet")
          ).json(),
        ).topups[0]?.state,
      { timeout: 30000 },
    )
    .toBe("settled");
  await page.goto(orderURL);
  await page
    .getByRole("checkbox", {
      name: /^I agree to the payment terms and to pay USD [\d,.]+ this way\.$/,
    })
    .check();
  await page.getByRole("button", { name: /^Pay USD [\d,.]+$/ }).click();
  // Card #566: the receipt card splits the wallet cash and credit it used.
  const receipt = page.getByRole("article", { name: "Payment recorded" });
  await expect(receipt).toBeVisible();
  await expect(
    receipt.getByRole("rowheader", { name: "Paid from cash" }),
  ).toBeVisible();
}
