import { expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

export async function qualifyOrderWorkspace(page: Page, project: string) {
  // Card #566 (canvas Orders): the filters sit on the page. The search
  // applies on Enter and the status on change; each keeps the other.
  const search = page.getByLabel("Search game or full order ID");
  await search.fill("Order journey game");
  await search.press("Enter");
  await expect(page).toHaveURL(/[?&]search=Order\+journey\+game(&|$)/);
  await page
    .getByRole("search", { name: "Filter orders" })
    .getByLabel("Order status", { exact: true })
    .selectOption("awaiting_payment");
  await expect(page).toHaveURL(/[?&]state=awaiting_payment(&|$)/);
  await expect(page).toHaveURL(/[?&]search=Order\+journey\+game(&|$)/);
  const filteredOrder = page.locator(".op-rows li");
  await expect(filteredOrder).toHaveCount(1);
  await expect(filteredOrder.locator(".op-row-price .money")).toHaveText(
    "USD 12.34",
  );
  await expect(filteredOrder.getByRole("link")).toHaveCount(1);
  await filteredOrder.getByRole("link").click();
  await expect(page).toHaveURL(/\/orders\/[a-f0-9-]+\/payment$/);
  // The address is /orders/{id}/payment (03 §3.1).
  const id = new URL(page.url()).pathname.split("/")[2];
  if (!id) throw new Error("Missing order reference");
  await page
    .getByRole("navigation", { name: "Order sections", exact: true })
    .getByRole("link", { name: "Overview", exact: true })
    .click();
  const agreement = page.locator(
    '[data-order-section="Accepted agreement"] > .disclosure-trigger',
  );
  await expect(agreement).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Accepted agreement", exact: true }),
  ).toBeHidden();
  await agreement.click();
  await expect(
    page.getByRole("region", { name: "Accepted agreement", exact: true }),
  ).toContainText("USD 12.34");
  await agreement.click();
  // Card #566: activity and selections are open cards on Overview.
  await expect(
    page.getByRole("heading", { name: "Order activity", exact: true }),
  ).toBeVisible();
  const selections = page.getByRole("region", {
    name: "Selections & reorder",
    exact: true,
  });
  await expect(selections).toBeVisible();
  await expect(selections.getByText("Solo", { exact: true })).toBeVisible();
  const identity = page.locator(".record-heading");
  await identity.evaluate((element) => {
    element.setAttribute("data-retained", "original");
  });
  const tabs = page.getByRole("navigation", {
    name: "Order sections",
    exact: true,
  });
  await tabs.getByRole("link", { name: "Messages", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/orders/${id}/messages$`));
  await page
    .getByLabel("Message", { exact: true })
    .fill("Private unsent draft kept inside my order");
  await tabs.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page.getByLabel("Message", { exact: true })).toBeHidden();
  await tabs.getByRole("link", { name: "Messages", exact: true }).click();
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue(
    "Private unsent draft kept inside my order",
  );
  await expect(identity).toHaveAttribute("data-retained", "original");
  await tabs.getByRole("link", { name: "Payment", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Price details", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue(
    "Private unsent draft kept inside my order",
  );
  await tabs.getByRole("link", { name: "Overview", exact: true }).click();
  const viewport = page.viewportSize();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
  });
  if (viewport) await page.setViewportSize(viewport);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `.cache/ux04-order-${project}.png`,
    fullPage: true,
  });
  // The back link above the h1 (the site menu has its own "Orders").
  await page
    .locator(".page-heading-before")
    .getByRole("link", { name: "Orders", exact: true })
    .click();
  await expect(
    page
      .getByRole("search", { name: "Filter orders" })
      .getByLabel("Order status", { exact: true }),
  ).toHaveValue("awaiting_payment");
  await expect(page.getByLabel("Search game or full order ID")).toHaveValue(
    "Order journey game",
  );
  await expect(page.locator(".op-rows li")).toHaveCount(1);
  await page.screenshot({
    path: `.cache/ux04-list-${project}.png`,
    fullPage: true,
  });
  await page.locator(".op-rows").getByRole("link").click();
  await tabs.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(
    page.locator(
      '[data-order-section="Accepted agreement"] > .disclosure-trigger',
    ),
  ).toBeVisible();
  await tabs.getByRole("link", { name: "Messages", exact: true }).click();
  await page
    .getByLabel("Message", { exact: true })
    .fill("Private draft that must clear when order access changes");
  await tabs.getByRole("link", { name: "Overview", exact: true }).click();
  await page.route(`**/api/v1/orders/${id}`, (route) =>
    route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify({ code: "permission_denied" }),
    }),
  );
  // R-013: no Refresh control on the customer order; returning to the tab
  // re-reads it.
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const recovery = page.getByRole("region", {
    name: "Order access unavailable",
    exact: true,
  });
  const recoveryHeading = recovery.getByRole("heading", {
    name: "Order access changed",
    exact: true,
  });
  await expect(recoveryHeading).toBeFocused();
  await expect(recoveryHeading).toBeInViewport();
  await expect(recovery.getByRole("alert")).toHaveText(
    "We need to check your access to this order. For safety, private details and unsent drafts were cleared. Check access again, or sign in to your account.",
  );
  await expect(
    recovery.getByRole("link", { name: "Customer sign-in", exact: true }),
  ).toHaveAttribute(
    "href",
    // Overview is the bare order path (03 §3.1).
    "/login?returnTo=" + encodeURIComponent(`/orders/${id}`),
  );
  await expect(page.locator(".customer-order-workspace")).toHaveCount(0);
  await expect(page.locator(".record-heading")).toHaveCount(0);
  await expect(page.getByLabel("Message", { exact: true })).toHaveCount(0);
  await page.unroute(`**/api/v1/orders/${id}`);
  await page
    .getByRole("button", { name: "Check order access again", exact: true })
    .click();
  await expect(
    page.locator(
      '[data-order-section="Accepted agreement"] > .disclosure-trigger',
    ),
  ).toBeVisible();
  await tabs.getByRole("link", { name: "Messages", exact: true }).click();
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue("");
  await tabs.getByRole("link", { name: "Overview", exact: true }).click();
}
