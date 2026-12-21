import { payFromFixtureWallet } from "./hosted-checkout";
import { integratedCapture, measuredInteraction } from "./integrated-capture";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, enroll, fixture, authURL } from "./identity-fixtures";
import { sessionSchema } from "../../app/identity/api";
import { settingsSchema, historySchema } from "../../app/payments/model";
test.use({ actionTimeout: 15000 });
async function api(page: Page, path: string, data: unknown) {
  const session = sessionSchema.parse(
    await (await page.request.get(authURL(page, "session"))).json(),
  );
  const out = await page.request.post("/api/v1" + path, {
    data,
    headers: {
      Origin: "http://127.0.0.1:4173",
      "X-CSRF-Token": session.csrf_token,
    },
  });
  expect(out.ok(), path + ": " + String(out.status())).toBe(true);
  return out.json() as Promise<unknown>;
}
// Dialogs and disclosures fade in (DESIGN §10); axe must read settled
// colours, not a half-faded frame (card #664, as wallet222.spec.ts). Only
// short running entry motions; longer ambient ones may keep running.
async function settled(page: Page) {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => {
      const end = Number(a.effect?.getComputedTiming().endTime ?? 0);
      return a.playState !== "running" || !(end <= 1000);
    }),
  );
}
async function capture(page: Page, name: string, width: number) {
  for (const size of width === 1440 ? [1440, 768] : [393, 320]) {
    await page.setViewportSize({ width: size, height: 900 });
    // The header panel is checked once, on the delivery step.
    if (name === "shop-recipient") {
      // Signed in, the storefront header shows the wallet chip and, at 1024+,
      // the "Your account" avatar menu; below 1024 the "Open menu" sheet
      // carries the account (DESIGN §7.2).
      const trigger = page.getByRole("button", {
        name: size >= 1024 ? "Your account" : "Open menu",
        exact: true,
      });
      await trigger.click();
      const panel =
        size >= 1024
          ? page.getByRole("menu", { name: "Account menu" })
          : page.getByRole("dialog", { name: "Menu" });
      await expect(panel).toBeVisible();
      await settled(page);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      await expect(trigger).toBeFocused();
    }
    if (["shop-review", "shop-payment"].includes(name)) {
      const review = page.getByRole("region", {
        name: "Review your purchase",
      });
      const targets =
        name === "shop-review"
          ? [
              review.getByRole("checkbox"),
              review.getByRole("button", {
                name: "Continue to payment",
              }),
            ]
          : [page.getByRole("link", { name: "Wallet activity" })];
      for (const [index, target] of targets.entries()) {
        await target.evaluate((element) => {
          element.scrollIntoView({ block: "center" });
        });
        await expect
          .poll(() =>
            target.evaluate((element) => {
              const rect = element.getBoundingClientRect();
              return [0.1, 0.5, 0.9].every((x) =>
                [0.1, 0.5, 0.9].every((y) => {
                  const top = document.elementFromPoint(
                    rect.x + rect.width * x,
                    rect.y + rect.height * y,
                  );
                  return (
                    top !== null && (element === top || element.contains(top))
                  );
                }),
              );
            }),
          )
          .toBe(true);
        await page.screenshot({
          path: `.cache/di11-${name}-target-${String(index)}-${String(size)}.png`,
        });
      }
      await page.screenshot({
        path: `.cache/di11-${name}-viewport-${String(size)}.png`,
      });
    }
    await settled(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `.cache/di11-${name}-${String(size)}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width, height: 900 });
}

test("@global-policy customer purchases shop item and staff reviews scanned manual delivery", async ({
  page,
  browser,
  request,
}, info) => {
  test.setTimeout(240000);
  await signIn(
    page,
    request,
    fixture(info.project.name, "shopworker"),
    "/admin/login",
  );
  await enroll(page);
  const policy = settingsSchema.parse(
    await (await page.request.get("/api/v1/admin/finance/policy")).json(),
  );
  if (policy.published?.data.method !== "wallet")
    await api(page, "/admin/finance/policy", {
      version: policy.version,
      action: "publish",
      data: {
        method: "wallet",
        label: "Synthetic browser shop payment terms",
        text: "Synthetic test only. No real payment or commercial offer.",
        currencies: ["USD"],
        routes: [
          { code: "usdttrc20", label: "Synthetic USDT TRON", network: "trx" },
        ],
        fee_mode: "merchant",
        rate_mode: "fixed",
        window_minutes: 30,
        remedies: {
          cancellation: "Synthetic cancellation review terms.",
          partial_work: "Synthetic partial work review terms.",
          no_show: "Synthetic no show review terms.",
          missed_target: "Synthetic missed target review terms.",
          refund_basis: "Synthetic exact received funds basis.",
          refund_fees: "Synthetic approved fee treatment.",
          dispute_hours: 168,
          appeal_hours: 48,
          max_appeals: 1,
        },
      },
    });
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4173",
    viewport: info.project.use.viewport ?? null,
    isMobile: info.project.use.isMobile ?? false,
    hasTouch: info.project.use.hasTouch ?? false,
  });
  const buyer = await context.newPage();
  try {
    await signIn(buyer, request, fixture(info.project.name, "shopbuyer"));
    await expect(
      buyer.getByRole("heading", { name: "Your account", level: 1 }),
    ).toBeVisible();
    const slug = fixture(info.project.name, "shop_slug"),
      width = info.project.name === "desktop" ? 1440 : 393;
    await buyer.goto(`/games/${slug}/shop`);
    await expect(
      buyer.locator(".shop-tile").getByText("USD 12.34", { exact: true }),
    ).toBeVisible();
    await capture(buyer, "shop-browse", width);
    await buyer
      .getByRole("link", { name: "Synthetic fixture item", exact: true })
      .click();
    await expect(
      buyer.getByRole("heading", { name: "Choose your options" }),
    ).toBeVisible();
    await capture(buyer, "shop-options", width);
    await buyer.getByRole("button", { name: "Continue" }).click();
    await buyer
      .getByLabel("Player identifier", { exact: true })
      .fill("synthetic-player-only");
    await capture(buyer, "shop-recipient", width);
    await measuredInteraction(
      buyer,
      `shop-review-${info.project.name}`,
      async () => {
        await buyer.getByRole("button", { name: "Review order" }).click();
        await expect(
          buyer
            .getByRole("region", { name: "Review your purchase" })
            .locator(".shop-review-total"),
        ).toContainText(/Purchase total.*USD 12\.34/);
      },
    );
    await capture(buyer, "shop-review", width);
    await integratedCapture(
      buyer,
      `shop-review-${info.project.name}`,
      buyer.getByLabel(
        "I confirm the recipient, compatibility, price and delivery terms",
      ),
    );
    await buyer
      .getByLabel(
        "I confirm the recipient, compatibility, price and delivery terms",
      )
      .check();
    await buyer.getByRole("button", { name: "Continue to payment" }).click();
    await expect(buyer).toHaveURL(/\/orders\/[^/]+\/payment$/);
    // The address is /orders/{id}/payment (03 §3.1).
    const order = new URL(buyer.url()).pathname.split("/")[2] ?? "";
    await payFromFixtureWallet(buyer);
    await capture(buyer, "shop-payment", width);
    await integratedCapture(
      buyer,
      `shop-payment-${info.project.name}`,
      buyer.getByRole("link", { name: "Wallet activity" }),
    );
    await expect
      .poll(
        async () =>
          historySchema.parse(
            await (
              await buyer.request.get(`/api/v1/orders/${order}/payments`)
            ).json(),
          ).receipts.length,
        { timeout: 30000 },
      )
      .toBe(1);
    await page.goto("/admin/shop/orders?queue=ready");
    // The row's one link opens the order's fulfilment (§6.9 DataTable).
    await expect(
      page.getByRole("link", {
        name: `Order ${order.slice(0, 8)}`,
        exact: true,
      }),
    ).toBeVisible();
    await capture(page, "shop-queue", width);
    await page
      .getByRole("link", { name: `Order ${order.slice(0, 8)}`, exact: true })
      .click();
    // The record must have opened: a failed navigation fails here, and the
    // phone check below can't pass on the list (build-42 mobile run).
    await expect(page).toHaveURL(
      (url) => url.pathname === `/admin/orders/${order}`,
    );
    if ((page.viewportSize()?.width ?? 1280) < 768) {
      // R-088 (round 10, H1): staff act on deliveries from 768; on a phone
      // the action is not offered.
      await expect(
        page.getByRole("combobox", { name: "Action", exact: true }),
      ).toBeHidden();
      await page.setViewportSize({ width: 768, height: 1024 });
    }
    await page
      .getByRole("combobox", { name: "Action", exact: true })
      .selectOption("claim");
    await page
      .getByLabel("Customer-visible update")
      .fill("Starting synthetic manual delivery for this isolated order.");
    await page.getByRole("button", { name: "Confirm: Claim delivery" }).click();
    await expect(page.getByText("Assigned to you.")).toBeVisible();
    if (
      await page
        .getByRole("button", { name: "Review current delivery" })
        .isVisible()
    )
      await page
        .getByRole("button", { name: "Review current delivery" })
        .click();
    await page
      .getByRole("combobox", { name: "Action", exact: true })
      .selectOption("hold");
    await page
      .getByLabel("Customer-visible update")
      .fill("Draft retained while reviewing customer messages.");
    const tabs = page.getByRole("navigation", { name: "Order sections" });
    await tabs
      .getByRole("link", { name: "Messages & proof", exact: true })
      .click();
    // The way back is the breadcrumb's "Shop deliveries" (R-092), with the
    // queue's filters.
    await page
      .getByRole("navigation", { name: "Breadcrumb" })
      .getByRole("link", { name: "Shop deliveries", exact: true })
      .filter({ visible: true })
      .click();
    // Round 8 (F6): the leave prompt is the shared modal alert dialog; its
    // heading takes focus and "Stay" is the primary.
    const guard = page.getByRole("alertdialog", {
      name: "Leave without saving these changes?",
    });
    await expect(guard.getByRole("heading")).toBeFocused();
    await capture(page, "shop-leave-guard", width);
    // R-088: the phone captures end at phone width; staff act from 768.
    if (width < 768) await page.setViewportSize({ width: 768, height: 1024 });
    await guard.getByRole("button", { name: "Stay", exact: true }).click();
    await expect(guard).toHaveCount(0);
    await tabs.getByRole("link", { name: "Work", exact: true }).click();
    await expect(page.getByLabel("Customer-visible update")).toHaveValue(
      "Draft retained while reviewing customer messages.",
    );
    await page
      .getByRole("combobox", { name: "Action", exact: true })
      .selectOption("");
    await page
      .getByRole("button", { name: "View my authorized recipient details" })
      .click();
    await expect(
      page.getByText("synthetic-player-only", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Hide recipient details" }).click();
    await capture(page, "shop-delivery", width);
    // R-088: the phone captures end at phone width; staff act from 768.
    if (width < 768) await page.setViewportSize({ width: 768, height: 1024 });
    await tabs
      .getByRole("link", { name: "Messages & proof", exact: true })
      .click();
    // Shop proof is a staff-only record: the customer sees the delivery result.
    await page
      .getByRole("group", { name: "Message audience" })
      .getByRole("button", { name: "Internal note" })
      .click();
    await page.getByLabel("Message type").selectOption("proof");
    await page
      .getByLabel("Internal note", { exact: true })
      .fill("Synthetic delivered item proof.");
    await page
      .getByLabel("Choose image")
      .setInputFiles("tests/fixtures/proof.png");
    await page
      .getByRole("button", { name: "Upload image", exact: true })
      .click();
    await expect(
      page.getByText("Image checked and ready to send."),
    ).toBeVisible({ timeout: 30000 });
    await page
      .getByRole("button", { name: "Save staff proof (internal)", exact: true })
      .click();
    await expect(page.locator(".message-list")).toContainText(
      "Synthetic delivered item proof.",
    );
    await tabs.getByRole("link", { name: "Work", exact: true }).click();
    await page
      .getByRole("combobox", { name: "Action", exact: true })
      .selectOption("submit");
    await page
      .getByLabel("Customer-visible update")
      .fill("Delivery evidence is ready for staff review.");
    await page
      .getByRole("combobox", { name: "Delivery evidence", exact: true })
      .selectOption({ index: 1 });
    await capture(page, "shop-evidence", width);
    // R-088: the phone captures end at phone width; staff act from 768.
    if (width < 768) await page.setViewportSize({ width: 768, height: 1024 });
    await page
      .getByRole("button", { name: "Confirm: Submit delivery for review" })
      .click();
    await page
      .getByRole("combobox", { name: "Action", exact: true })
      .selectOption("approve");
    await page
      .getByLabel("Customer-visible update")
      .fill("Reviewed scanned evidence and confirmed delivery.");
    await page
      .getByRole("button", { name: "Confirm: Approve completed delivery" })
      .click();
    await expect(
      page.getByText(
        "Delivery actions are unavailable for the current order state.",
      ),
    ).toBeVisible();
    await buyer.goto(`/orders/${order}?section=delivery`);
    // K7 (round 11): the delivery section has no Order or Delivery tiles;
    // the status is said once, in the pill by the h1 (round 8, F3), and the
    // status card names the outcome.
    await expect(buyer.locator(".op-order-meta .list-pill")).toHaveText(
      "Completed",
    );
    // Card #566 (owner-approved preview): the outcome is the bold title of
    // the status note under the steps, not a heading.
    await expect(
      buyer
        .getByRole("region", { name: "Order status" })
        .getByRole("status")
        .getByText("Your order is finished.", { exact: true }),
    ).toBeVisible();
    await expect(
      buyer
        .getByRole("region", { name: "Shop delivery" })
        .getByText("completed", { exact: true }),
    ).toHaveCount(0);
    await expect(
      buyer.getByText("Synthetic delivered item proof."),
    ).toHaveCount(0);
    await capture(buyer, "shop-complete", width);
  } finally {
    await context.close();
  }
});
