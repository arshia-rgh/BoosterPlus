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
  // Older ?view= links redirect to the view's sub-route (03 §3.1).
  await expect(page).toHaveURL(/\/admin\/finance\/policy$/);
  const wording = page.getByText("Payment wording", { exact: true });
  if ((page.viewportSize()?.width ?? 1280) < 768) {
    // R-088 (round 10, H1): below 768 the policy is for reading; the page
    // says so and offers no editor. Staff edit from 768.
    await expect(
      page.getByText("Editing needs a larger screen.", { exact: true }),
    ).toBeVisible();
    await expect(wording).toBeHidden();
    await page.setViewportSize({ width: 768, height: 1024 });
  }
  await wording.click();
  await page
    .getByLabel("Policy title")
    .fill("Synthetic browser payment agreement");
  // Below 1024 the "Finance views" tab row is one "Finance section" field
  // (DESIGN.md §6.5, staff shell rebuilt to the canvas), so staff at 768 pick
  // a view from its list (#609).
  const openView = async (name: string) => {
    if ((page.viewportSize()?.width ?? 1280) >= 1024) {
      await page
        .getByRole("navigation", { name: "Finance views" })
        .getByRole("link", { name, exact: true })
        .click();
      return;
    }
    const picker = page.getByRole("navigation", { name: "Finance section" });
    await picker.getByRole("button").click();
    await picker.getByRole("link", { name, exact: true }).click();
  };
  await openView("Order payments");
  await expect(page).toHaveURL(/\/admin\/finance\/payments$/);
  await expect(page.getByLabel("Policy title")).not.toBeVisible();
  await openView("Payment policy");
  await expect(page.getByLabel("Policy title")).toHaveValue(
    "Synthetic browser payment agreement",
  );
  await page
    .getByLabel("Customer payment policy")
    .fill(
      "Synthetic fixture payment terms for this automated browser journey only.",
    );
  // #570: the board shows every remedy field in a headed group, no disclosures.
  for (const label of [
    "Cancellation terms",
    "Partial work terms",
    "No-show terms",
    "Missed target terms",
    "Refund calculation terms",
    "Refund fee terms",
  ])
    await page
      .getByLabel(label, { exact: true })
      .fill("Synthetic operator-approved terms for this automated test only.");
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
  // #570 board: "Saved revision N · Saved <time>", with no unsaved pill.
  await expect(page.getByText(/^Saved revision 3 · Saved /)).toBeVisible();
  await expect(page.getByText("Unsaved changes", { exact: true })).toHaveCount(
    0,
  );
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
      customer.getByRole("heading", { name: "Your account", level: 1 }),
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
    // The footer's Help column is also named Help; this is the order's section.
    await customer
      .getByRole("navigation", { name: "Order sections" })
      .getByRole("link", { name: "Help", exact: true })
      .click();
    await customer
      .getByRole("button", { name: "Report a problem", exact: true })
      .click();
    await customer.getByLabel("What's wrong?").selectOption("cancellation");
    await customer
      .getByLabel("Tell us what happened")
      .fill("Please cancel the unused service and review a partial refund.");
    await customer.getByRole("button", { name: "Send", exact: true }).click();
    await expect(
      customer.getByRole("region", { name: "Active service case" }),
    ).toBeVisible();
    // Once the case is active the report dialog closes itself
    // (cases.tsx: open only while no case is active). Waiting for that,
    // rather than clicking Close, avoids racing its fade-out.
    await expect(customer.getByRole("dialog")).toHaveCount(0);
    await page.goto(`/admin/orders/${id}?section=payment`);
    await page
      .getByRole("button", { name: "Review case", exact: true })
      .click();
    await page
      .getByLabel("Message to the customer")
      .fill(
        "We reviewed the unused work and propose cancellation with this refund.",
      );
    await page.getByLabel("Decision", { exact: true }).selectOption("cancel");
    await page
      .getByLabel("Staff note (only staff see this)")
      .fill(
        "Private review of the receipt and unused work supports this remedy.",
      );
    await page
      .getByRole("button", { name: "Send decision", exact: true })
      .click();
    const selectedCase = page.getByRole("region", {
      name: "Selected service case",
    });
    await expect(
      selectedCase.getByRole("heading", { name: "Cancel my order" }),
    ).toBeVisible();
    await expect(
      selectedCase.getByText("Decision sent", { exact: true }),
    ).toBeVisible();
    // The After cancellation checklist also offers Propose refund; use the form.
    const refundForm = page.locator(".disclosure").filter({
      has: page.locator(".disclosure-trigger", {
        hasText: "Propose another refund",
      }),
    });
    await page.getByText("Propose another refund", { exact: true }).click();
    await page.getByLabel("Refund source receipt").selectOption({ index: 1 });
    await page.getByLabel("Exact refund amount").fill("4.00");
    await page
      .getByLabel("Refund proposal terms")
      .fill("Synthetic exact unused-service refund; no additional test fees.");
    await refundForm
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
    const reviewed = approvalDialog.getByRole("checkbox", {
      name: `I reviewed USD 4.00 cash and USD 0.00 spending credit for ${buyer.display_name || "this customer"} (wallet ${buyer.id})`,
    });
    await approveRefund.click();
    await expect(reviewed).toBeFocused();
    await expect(reviewed).toHaveAccessibleDescription(
      "Tick this box to continue.",
    );
    await reviewed.check();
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
    // Refunds sit open on Help, with the same rows as on the Payment tab.
    await customer
      .getByRole("button", { name: "Refresh", exact: true })
      .click();
    const customerRefund = customer
      .getByRole("region", { name: "Refunds", exact: true })
      .locator(".case-refund-row")
      .filter({ hasText: "USD 4.00 to your wallet" });
    await expect(
      customerRefund.getByText("Sent to your wallet", { exact: true }),
    ).toBeVisible();
    await expect(
      customer.getByRole("region", { name: "Active service case" }),
    ).toBeVisible();
    await expect(
      customer.getByText(
        "Private review of the receipt and unused work supports this remedy.",
        { exact: true },
      ),
    ).toHaveCount(0);
    await customer
      .getByRole("region", { name: "Active service case" })
      .getByRole("button", { name: "See decision", exact: true })
      .click();
    // The decision is shown in full before the customer accepts it.
    const decision = customer
      .getByRole("dialog")
      .getByRole("region", { name: "Our decision" });
    await expect(decision).toContainText("Cancel the order");
    await expect(decision).toContainText(
      "We reviewed the unused work and propose cancellation with this refund.",
    );
    await expect(decision).toContainText("USD 4.00");
    await expect(decision).not.toContainText(
      "Private review of the receipt and unused work supports this remedy.",
    );
    // Accepting a visible decision needs no typed note.
    await customer
      .getByRole("dialog")
      .getByRole("button", { name: "Accept", exact: true })
      .click();
    await expect(customer.getByText("Done. The case is closed.")).toBeVisible();
    await expect(
      customer.getByRole("region", { name: "Active service case" }),
    ).toHaveCount(0);
    await customer.screenshot({
      path: `.cache/case-refund-${info.project.name}.png`,
      fullPage: true,
    });

    await expect(
      customerRefund.getByText("Sent to your wallet", { exact: true }),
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
