import { payFromFixtureWallet } from "./hosted-checkout";
import { resaleJourney } from "./resale-journey";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { authURL, signIn, enroll, fixture } from "./identity-fixtures";
import { sessionSchema } from "../../app/identity/api";
test("staff publishes policy and verifies customer payment, dispute and refund", async ({
  page,
  browser,
  request,
}, info) => {
  test.setTimeout(300000);
  await signIn(
    page,
    request,
    fixture(info.project.name, "payadmin"),
    "/admin/login",
  );
  await enroll(page);
  await page.goto("/admin/finance?view=policy");
  await page.getByText("Payment wording", { exact: true }).click();
  await page
    .getByLabel("Policy title")
    .fill("Synthetic browser payment agreement");
  const views = page.getByRole("navigation", { name: "Finance workspace" });
  await views
    .getByRole("button", { name: "Order payments", exact: true })
    .click();
  await expect(page.getByLabel("Policy title")).not.toBeVisible();
  await views
    .getByRole("button", { name: "Payment policy", exact: true })
    .click();
  await expect(page.getByLabel("Policy title")).toHaveValue(
    "Synthetic browser payment agreement",
  );
  await page
    .getByLabel("Customer payment policy")
    .fill(
      "Synthetic fixture payment terms for this automated browser journey only.",
    );
  await page.getByText("Service remedies", { exact: true }).click();
  for (const label of [
    "Cancellation terms",
    "Partial work terms",
    "No-show terms",
    "Missed target terms",
    "Refund calculation terms",
    "Refund fee terms",
  ]) {
    await page
      .locator(".policy-remedy")
      .filter({ has: page.getByLabel(label, { exact: true }) })
      .locator(":scope > summary")
      .click();
    await page
      .getByLabel(label, { exact: true })
      .fill("Synthetic operator-approved terms for this automated test only.");
  }
  await page.getByText("Review windows and checkout", { exact: true }).click();
  await page.getByLabel("Dispute window in hours (1–8760)").fill("168");
  await page.getByLabel("Appeal window in hours (0–720)").fill("48");
  await page.getByLabel("Maximum appeals (0–3)").fill("1");
  await page.getByLabel("Use these terms for wallet purchases").check();
  await page
    .getByLabel("Local checkout window in minutes (15–1440)")
    .fill("30");
  await page.getByRole("button", { name: "Save policy draft" }).click();
  await expect(
    page.getByRole("button", { name: "Preview saved payment policy" }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Preview saved payment policy" })
    .click();
  await expect(
    page.getByRole("region", { name: "Saved policy customer preview" }),
  ).toBeFocused();
  await page
    .getByLabel(
      "I reviewed these exact saved payment and remedy terms for customers",
    )
    .check();
  await page.getByRole("button", { name: "Publish payment policy" }).click();
  await expect(
    page.getByText("Saved revision 3 · Draft saved", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `.cache/finance-policy-${info.project.name}.png`,
    fullPage: true,
  });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const customerContext = await browser.newContext({
    baseURL: "http://127.0.0.1:4173",
    viewport: info.project.use.viewport ?? null,
    isMobile: info.project.use.isMobile ?? false,
    hasTouch: info.project.use.hasTouch ?? false,
  });
  const customer = await customerContext.newPage();
  try {
    await signIn(customer, request, fixture(info.project.name, "paybuyer"));
    await expect(
      customer.getByText("Your next step, in one place.", { exact: true }),
    ).toBeVisible();
    const buyer = sessionSchema.parse(
      await (await customer.request.get(authURL(customer, "session"))).json(),
    ).user;
    if (!buyer) throw new Error("Missing signed-in synthetic buyer");
    const id = fixture(info.project.name, "pay_order");
    await customer.goto(`/orders/${id}?section=payment`);
    await payFromFixtureWallet(customer);
    expect((await customer.request.get("/api/v1/admin/finance")).status()).toBe(
      401,
    );
    await customer.screenshot({
      path: `.cache/checkout-${info.project.name}.png`,
      fullPage: true,
    });
    expect(
      (await new AxeBuilder({ page: customer }).analyze()).violations,
    ).toEqual([]);
    await customer.getByRole("link", { name: "Help", exact: true }).click();
    await customer
      .getByRole("button", { name: "Request a service review", exact: true })
      .click();
    await customer.getByLabel("Review reason").selectOption("cancellation");
    await customer
      .getByLabel("Describe your case")
      .fill("Please cancel the unused service and review a partial refund.");
    await customer
      .getByRole("button", { name: "Open service case", exact: true })
      .click();
    await expect(
      customer.getByRole("region", { name: "Active service case" }),
    ).toBeVisible();
    const openedCase = customer.getByRole("dialog");
    if (await openedCase.isVisible())
      await openedCase.getByRole("button", { name: /^Close / }).click();
    await page.goto(`/admin/orders/${id}?section=payment`);
    await page
      .getByRole("button", { name: "Review case", exact: true })
      .click();
    await page
      .getByLabel("Customer explanation")
      .fill(
        "We reviewed the unused work and propose cancellation with this refund.",
      );
    await page.getByLabel("Case outcome").selectOption("cancel");
    await page
      .getByLabel("Internal rationale")
      .fill(
        "Private review of the receipt and unused work supports this remedy.",
      );
    await page.getByRole("button", { name: "Propose case decision" }).click();
    await expect(
      page.getByRole("heading", { name: "cancellation · Resolution ready" }),
    ).toBeVisible();
    await page.getByText("Propose another refund", { exact: true }).click();
    await page.getByLabel("Refund source receipt").selectOption({ index: 1 });
    await page.getByLabel("Exact refund amount").fill("4.00");
    await page
      .getByLabel("Refund proposal terms")
      .fill("Synthetic exact unused-service refund; no additional test fees.");
    await page
      .getByRole("button", { name: "Propose refund", exact: true })
      .click();
    await expect(
      page.getByText("Awaiting approval", { exact: true }),
    ).toBeVisible();
    await expect(customer.getByLabel("Refund destination address")).toHaveCount(
      0,
    );

    const refundReview = page.getByRole("region", {
      name: "Review refund sources",
    });
    await expect(
      refundReview.getByText(
        "Total refund: USD 4.00 · Cash restored: USD 4.00 · Spending credit restored: USD 0.00.",
      ),
    ).toBeVisible();
    await expect(refundReview.getByRole("link")).toHaveAttribute(
      "href",
      `/admin/finance/wallets/${buyer.id}`,
    );
    await page
      .getByRole("button", { name: "Review wallet refund", exact: true })
      .click();
    const approvalDialog = page.getByRole("dialog", {
      name: "Approve wallet refund",
      exact: true,
    });
    await approvalDialog
      .getByLabel("Approval reason")
      .fill("Credit the reviewed amount to the buyer’s wallet.");
    const approveRefund = approvalDialog.getByRole("button", {
      name: "Credit customer wallet",
    });
    await expect(approveRefund).toBeDisabled();
    await approvalDialog
      .getByRole("checkbox", {
        name: `I reviewed USD 4.00 cash and USD 0.00 spending credit for ${buyer.display_name || "this customer"} (wallet ${buyer.id})`,
      })
      .check();
    await approveRefund.click();
    await page.getByText(/^Refund history ·/).click();
    await expect(page.getByText("Credited to wallet · USD 4.00")).toBeVisible();
    await page
      .getByRole("button", { name: "Review transfer history", exact: true })
      .click();
    const transferHistory = page.getByRole("region", {
      name: "Transfer evidence and history",
    });
    await expect(
      transferHistory.getByText("Destination: PLAYORA wallet").first(),
    ).toBeVisible();
    await customer.getByText(/^Refund history ·/).click();
    await customer
      .getByRole("button", { name: "Refresh refunds", exact: true })
      .click();
    await expect(
      customer.getByText("Credited to wallet · USD 4.00"),
    ).toBeVisible();
    await customer
      .getByRole("button", { name: "Refresh cases and order", exact: true })
      .click();
    await expect(
      customer.getByRole("region", { name: "Active service case" }),
    ).toBeVisible();
    await expect(
      customer.getByText(
        "Private review of the receipt and unused work supports this remedy.",
        { exact: true },
      ),
    ).toHaveCount(0);
    await customer.getByRole("button", { name: "Review resolution" }).click();
    await customer
      .getByLabel("Case message")
      .fill("I accept the confirmed refund and the cancellation resolution.");
    await customer
      .getByRole("button", { name: "Accept resolution and close case" })
      .click();
    await expect(
      customer.getByRole("region", { name: "Active service case" }),
    ).toHaveCount(0);
    await customer.screenshot({
      path: `.cache/case-refund-${info.project.name}.png`,
      fullPage: true,
    });

    const refundHistory = customer.locator("details").filter({
      has: customer.locator("summary", { hasText: /^Refund history ·/ }),
    });
    if ((await refundHistory.getAttribute("open")) === null)
      await customer.getByText(/^Refund history ·/).click();
    await expect(
      customer.getByText("Credited to wallet · USD 4.00", { exact: true }),
    ).toBeVisible();
    expect(
      (await new AxeBuilder({ page: customer }).analyze()).violations,
    ).toEqual([]);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  } finally {
    await customerContext.close();
  }
  await test.step("Seller offer, public inventory and paid ownership delivery", async () => {
    await resaleJourney(page, browser, request, info);
  });
});
