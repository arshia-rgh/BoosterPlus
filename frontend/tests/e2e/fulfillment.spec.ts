import { requestAccessForm } from "./chat-form-journey";
import { refreshConversation } from "./chat-ux-fixtures";
import { integratedCapture } from "./integrated-capture";
import { z } from "zod";
import { test, expect, type Page } from "@playwright/test";
import { reviewJourney } from "./review-journey";
import AxeBuilder from "@axe-core/playwright";
import { everySectionAxe } from "./section-axe";
import { signIn, enroll, fixture } from "./identity-fixtures";
async function accessible(page: Page) {
  // Card #686: dialogs fade in (DESIGN §10); axe must read settled colours,
  // not a half-faded frame (as #664). Only short running entry motions.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => {
      const end = Number(a.effect?.getComputedTiming().endTime ?? 0);
      return a.playState !== "running" || !(end <= 1000);
    }),
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
// Card #686: without an action deadline a stale locator waited out the whole
// test budget. As in shop-purchase, actions, response waits and screenshots
// get 15 s each (every page and context); navigations stay uncapped.
test.use({ actionTimeout: 15000 });
test("paid work supports both modes, narrow booster access and reviewed completion", async ({
  page,
  browser,
  request,
}, info) => {
  // Three portals, both fulfillment modes and multi-viewport captures exceeded
  // 150s on the bounded VPS without a slow/assertion-failing operation. Retain
  // per-action/expectation deadlines while allowing the whole journey to finish.
  // Round 31 adds the section sweep of three order records (about 20 axe
  // runs) at the end.
  test.setTimeout(300000);
  await signIn(
    page,
    request,
    fixture(info.project.name, "workadmin"),
    "/admin/login",
  );
  await enroll(page);
  const buyerContext = await browser.newContext({
      baseURL: "http://127.0.0.1:4173",
      viewport: info.project.use.viewport ?? null,
    }),
    staffContext = await browser.newContext({
      baseURL: "http://127.0.0.1:4173",
      viewport: info.project.use.viewport ?? null,
    }),
    buyer = await buyerContext.newPage(),
    staff = await staffContext.newPage();
  try {
    await signIn(
      staff,
      request,
      fixture(info.project.name, "workbooster"),
      "/booster/login",
    );
    await enroll(staff);
    await signIn(buyer, request, fixture(info.project.name, "workbuyer"));
    const accountID = fixture(info.project.name, "work_solo"),
      togetherID = fixture(info.project.name, "work_duo");
    async function assign(id: string) {
      await page.goto(`/admin/orders/${id}?section=fulfillment`);
      if ((page.viewportSize()?.width ?? 1280) < 768) {
        // R-088 (round 10, H1): below 768 the admin is for reading, so the
        // assignment form is not offered. Staff assign from 768.
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(page.getByLabel("Booster", { exact: true })).toBeHidden();
        await page.setViewportSize({ width: 768, height: 1024 });
      }
      await page
        .getByLabel("Booster", { exact: true })
        .selectOption(fixture(info.project.name, "workbooster_id"));
      const payTerms =
        "USD 10.00 net for this synthetic assignment share. Staff review completion and separately release the accepted earnings.";
      const save = page.getByRole("button", {
        name: "Assign booster",
        exact: true,
      });
      // An incomplete form is never a dead button: it names each wrong field.
      await expect(save).toBeEnabled();
      await save.click();
      await expect(
        page.getByText("Enter an amount above USD 0.00.", { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText("Tick this to confirm the booster and pay.", {
          exact: true,
        }),
      ).toBeVisible();
      await expect(page.getByLabel("Booster's pay (USD)")).toBeFocused();
      await page
        .getByLabel("Booster's pay (USD)", { exact: true })
        .fill("10.00");
      await page
        .getByLabel("Work and pay terms", { exact: true })
        .fill(payTerms);
      await page
        .getByRole("checkbox", {
          name: "I checked the booster and the pay of USD 10.00.",
          exact: true,
        })
        .check();
      await page
        .getByLabel("Message to the customer")
        .fill("Reviewed assignment for this synthetic order");
      await save.click();
      await expect(
        page.getByRole("heading", { name: "Change booster" }),
      ).toBeVisible();

      await staff.goto(`/booster/orders/${id}`);
      const reviewPay = staff.getByRole("link", {
        name: "Review and respond to pay agreement",
        exact: true,
      });
      await expect(reviewPay).toBeVisible();
      const earningsHref = await reviewPay.getAttribute("href");
      if (!earningsHref?.match(/^\/booster\/earnings\/[a-f0-9-]+$/))
        throw new Error("Missing this assignment's pay agreement link");
      await reviewPay.click();
      await expect(
        staff.getByText("Accept or decline USD 10.00.", { exact: true }),
      ).toBeVisible();
      // Card #569 (ProAgreement board): the terms card sits beside the
      // Pay actions card, which holds the tick and the two answers.
      const terms = staff.locator("section", {
        has: staff.getByRole("heading", { name: "Terms for this pay" }),
      });
      await expect(terms.getByText(payTerms, { exact: true })).toBeVisible();
      const decision = staff.locator("section", {
        has: staff.getByRole("heading", { name: "Pay actions" }),
      });
      const confirm = decision.getByRole("button", {
        name: "Accept this pay",
        exact: true,
      });
      // Acceptance stays explicit: without the tick nothing is sent.
      await confirm.click();
      await expect(
        decision.getByText("Tick this box to continue.", { exact: true }),
      ).toBeVisible();
      await decision
        .getByRole("checkbox", {
          // The label also names the agreement's version and date (§6.9), in
          // the shared date format: "27 Nov", with the year only when it isn't
          // this year (ui/format.ts).
          name: /^I accept USD 10\.00 for this work\. \(version \d+, \d{1,2} [A-Z][a-z]{2}(?: \d{4})?\)$/,
        })
        .check();
      const accepted = staff.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/v1${earningsHref}/accept` &&
          response.request().method() === "POST",
      );
      await confirm.click();
      expect((await accepted).status()).toBe(200);
      await expect(
        staff.getByText("Pay is released after the work is approved.", {
          exact: true,
        }),
      ).toBeVisible();
    }
    async function handoff(id: string) {
      await buyer.goto(`/orders/${id}?section=progress`);
      await buyer
        .getByLabel("Player identifier (required)")
        .fill("synthetic-player");
      const refreshed = buyer.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/v1/fulfillment/${id}` &&
          response.request().method() === "GET" &&
          response.status() === 200,
      );
      await buyer
        .getByRole("button", {
          name: "Save your game ID",
          exact: true,
        })
        .click();
      await refreshed;
      await expect(
        buyer.getByLabel("Player identifier (required)"),
      ).toHaveValue("synthetic-player");
    }
    await assign(accountID);
    await page
      .getByRole("button", { name: "Calculate delivery forecast", exact: true })
      .click();
    await expect(
      page.getByText(
        /Needs review. The customer has not added all the required order details yet\./,
      ),
    ).toBeVisible();
    await handoff(accountID);
    // Assignment opens the shared chat; there's nothing to enable any more.
    await page.reload();
    const earlyChat = page.getByRole("link", {
      name: "Open the shared chat",
      exact: true,
    });
    await expect(earlyChat).toBeVisible();
    const earlyHref = await earlyChat.getAttribute("href");
    if (!earlyHref) throw new Error("Missing synthetic coordination path");
    await earlyChat.click();
    await requestAccessForm(
      page,
      buyer,
      "game_access",
      earlyHref.replace("/admin/", "/"),
      "Synthetic temporary credential for browser qualification only",
    );
    await page.goto(`/admin/orders/${accountID}?section=fulfillment`);
    await page
      .getByRole("button", { name: "Calculate delivery forecast", exact: true })
      .click();
    await expect(page.getByText(/Ready for review/)).toBeVisible();
    await page
      .getByLabel("Delivery estimate reason")
      .fill("Reviewed synthetic calendar and queue");
    await accessible(page);
    const appliedForecast = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/v1/admin/fulfillment/${accountID}/forecast/apply` &&
        response.request().method() === "POST",
    );
    await page
      .getByRole("button", { name: "Apply delivery forecast", exact: true })
      .click();
    expect((await appliedForecast).status()).toBe(200);
    await expect(
      page.getByRole("button", {
        name: "Apply delivery forecast",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(page.getByText(/Estimated finish window:/)).toHaveCount(1);
    await buyer.goto(`/orders/${accountID}?section=progress`);
    await expect(buyer.getByText(/Estimated finish window:/)).toBeVisible();
    await expect(
      buyer.getByRole("button", { name: "Apply delivery forecast" }),
    ).toHaveCount(0);
    await accessible(buyer);
    await buyer.screenshot({
      path: `test-results/delivery-${info.project.name}.png`,
      fullPage: true,
    });
    await expect(
      page.getByRole("button", {
        name: "Open the shared chat",
        exact: true,
      }),
    ).toHaveCount(0);
    const shared = page.getByRole("link", {
      name: "Open the shared chat",
      exact: true,
    });
    await expect(shared).toBeVisible();
    const sharedHref = await shared.getAttribute("href");
    expect(sharedHref).toBeTruthy();
    expect(sharedHref).toContain(`/admin/orders/${accountID}?`);
    await shared.click();
    await page
      .getByRole("group", { name: "Message audience" })
      .getByRole("button", { name: "Internal note" })
      .click();
    await page
      .getByLabel("Internal note", { exact: true })
      .fill("Internal scope never shared with boosters");
    await page
      .getByRole("button", { name: "Save internal note", exact: true })
      .click();
    await expect(page.locator(".internal-note")).toContainText(
      "Internal scope never shared with boosters",
    );
    await buyer.goto(sharedHref?.replace("/admin/", "/") ?? "/support");
    await buyer
      .getByLabel("Message", { exact: true })
      .fill("Ready to coordinate with assigned staff");
    await buyer.getByRole("button", { name: "Send", exact: true }).click();
    await expect(buyer.locator(".message-list")).toContainText(
      "Ready to coordinate with assigned staff",
    );
    await page.goto(`/admin/orders/${accountID}?section=fulfillment`);
    // #1050: from 1280 the mode and status pills keep one line inside their
    // tint (DESIGN §6.6), and no word or reference in a cell splits across
    // lines to make room. English only: this one-host test server turns a
    // booster `?lang=` into a storefront path, which drops the booster session.
    const size = staff.viewportSize();
    await staff.goto("/booster/orders");
    await expect(staff.locator(".work-queue .list-pill").first()).toBeVisible();
    for (const width of [1280, 1440]) {
      await staff.setViewportSize({ width, height: 900 });
      expect(
        await staff
          .locator(".work-queue .list-pill")
          .evaluateAll((pills) =>
            pills
              .filter((pill) => pill.scrollWidth > pill.clientWidth + 1)
              .map((pill) => pill.textContent),
          ),
        `pills at ${String(width)}`,
      ).toEqual([]);
      expect(
        await staff.locator(".work-queue td").evaluateAll((cells) =>
          cells.flatMap((cell) => {
            const split: string[] = [];
            const walker = document.createTreeWalker(
              cell,
              NodeFilter.SHOW_TEXT,
            );
            for (let node = walker.nextNode(); node; node = walker.nextNode())
              for (const word of (node.textContent ?? "").matchAll(/\S+/g)) {
                const range = document.createRange();
                range.setStart(node, word.index);
                range.setEnd(node, word.index + word[0].length);
                const lines = new Set(
                  [...range.getClientRects()]
                    .filter((rect) => rect.width > 0)
                    .map((rect) => Math.round(rect.top)),
                );
                if (lines.size > 1) split.push(word[0]);
              }
            return split;
          }),
        ),
        `split words at ${String(width)}`,
      ).toEqual([]);
    }
    if (size) await staff.setViewportSize(size);
    // Card #567 (board ProOrders): the status applies as it changes, the
    // search on submit, and an empty filtered list offers Clear filters.
    const queue = staff.getByRole("search", { name: "Filter assignments" });
    await queue.getByLabel("Assignment status").selectOption("completed");
    await expect(staff).toHaveURL(/state=completed/);
    await expect(
      staff.getByText("No assignments match these filters.", { exact: true }),
    ).toBeVisible();
    await staff
      .getByRole("button", { name: "Clear filters", exact: true })
      .click();
    await expect(staff).not.toHaveURL(/state=/);
    await queue
      .getByLabel("Search game or full order ID")
      .fill("Fulfillment journey");
    await queue.getByLabel("Search game or full order ID").press("Enter");
    await expect(staff).toHaveURL(/search=Fulfillment(?:\+|%20)journey/);
    await accessible(staff);
    await staff.getByRole("link", { name: /Fulfillment journey game/ }).click();
    const work = await staff.request.get(
      `/api/v1/booster/fulfillment/${accountID}`,
    );
    expect(work.ok()).toBe(true);
    const raw = await work.text();
    const coordination = z
      .object({ coordination_id: z.string() })
      .parse(await work.json());
    expect(raw).not.toContain("amount_minor");
    expect(raw).not.toContain(fixture(info.project.name, "workbuyer"));
    expect(
      (await staff.request.get(`/api/v1/orders/${accountID}`)).status(),
    ).toBe(401);
    await staff
      .getByRole("link", { name: "Messages & proof", exact: true })
      .click();
    await staff
      .getByRole("button", { name: "View form", exact: true })
      .last()
      .click();
    await staff
      .getByRole("button", { name: "Reveal protected details", exact: true })
      .click();
    await expect(
      staff.getByText(
        "Synthetic temporary credential for browser qualification only",
        { exact: true },
      ),
    ).toBeVisible();
    await staff
      .getByRole("button", { name: "Hide details now", exact: true })
      .click();
    await staff.getByRole("button", { name: "Close form" }).click();
    await staff
      .getByRole("link", {
        name: "Messages & proof",
        exact: true,
      })
      .click();
    await expect(staff.locator(".message-list")).toContainText(
      "Ready to coordinate with assigned staff",
    );
    await expect(
      staff.getByText("Internal scope never shared with boosters"),
    ).toHaveCount(0);
    await staff.getByLabel("Message type").selectOption("proof");
    await staff
      .getByLabel("Message", { exact: true })
      .fill("Synthetic completed rank proof");
    await staff
      .getByLabel("Choose image")
      .setInputFiles("tests/fixtures/proof.png");
    await staff
      .getByRole("button", { name: "Upload image", exact: true })
      .click();
    await expect(
      staff.getByText("Image checked and ready to send."),
    ).toBeVisible({ timeout: 30000 });
    await staff
      .getByRole("button", { name: "Publish proof", exact: true })
      .click();
    await expect(staff.locator(".message-list")).toContainText(
      "Published proof",
    );
    await accessible(staff);
    await refreshConversation(buyer);
    await expect(buyer.locator(".message-list")).toContainText(
      "Synthetic completed rank proof",
    );
    await buyer
      .getByRole("button", { name: "Get image download", exact: true })
      .click();
    await expect(
      buyer.getByRole("link", { name: "Download image", exact: true }),
    ).toBeVisible();
    await accessible(buyer);
    await integratedCapture(
      buyer,
      `customer-messages-${info.project.name}`,
      buyer.getByLabel("Message", { exact: true }),
    );
    await buyer.screenshot({
      path: `test-results/coordination-${info.project.name}.png`,
      fullPage: true,
    });
    await page.goto(sharedHref ?? "/admin/support");
    await page.getByText("Details & actions", { exact: true }).click();
    await page
      .getByRole("button", { name: "Pause booster sharing", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Resume booster sharing", exact: true }),
    ).toBeVisible();
    await expect(
      staff.getByRole("region", { name: "Assignment access removed" }),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      staff.getByText("Synthetic completed rank proof", { exact: true }),
    ).toHaveCount(0);
    await staff
      .getByRole("button", { name: "Check assignment access" })
      .click();
    await expect(
      staff.getByText(/There's no shared chat for this job yet/),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Resume booster sharing", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Pause booster sharing", exact: true }),
    ).toBeVisible();
    await staff.goto(`/booster/support/${coordination.coordination_id}`);
    await expect(staff.locator(".message-list")).toContainText(
      "Published proof",
    );
    await page.goto(`/admin/orders/${accountID}?section=fulfillment`);
    await buyer.goto(`/orders/${accountID}?section=progress`);
    await staff.goto(`/booster/orders/${accountID}?section=progress`);
    await staff
      .getByLabel("Customer-visible update", { exact: true })
      .fill("Ready to begin");
    await staff
      .getByRole("button", { name: "Start work", exact: true })
      .click();
    await expect(staff.getByLabel("Progress percent (0–99)")).toBeVisible();
    await staff
      .getByLabel("Customer-visible update", { exact: true })
      .fill("Rank progress reviewed");
    await staff.getByLabel("Progress percent (0–99)").fill("80");
    await staff
      .getByRole("button", { name: "Save progress", exact: true })
      .click();
    // The save confirms it (actions.tsx); card #567 shows the steps, not a
    // progress bar, on the Pro order.
    await expect(
      staff.getByRole("status").filter({ hasText: /^Progress saved: 80%\./ }),
    ).toBeVisible();
    // Reported progress appears on the customer overview (04 §12.1).
    await buyer.goto("/account");
    await expect(
      buyer.getByText("80% reported", { exact: true }),
    ).toBeVisible();
    // Card #686: since the account home rebuild (#565) the In progress row
    // is named by its text: product, "80% reported", then the 8-character
    // order reference and the next step.
    await buyer
      .getByRole("link", {
        name: new RegExp(`80% reported\\s*Order ${accountID.slice(0, 8)}\\s*·`),
      })
      .click();
    await expect(buyer).toHaveURL(new RegExp(`/orders/${accountID}`));
    // The record's h1 is the product title (DESIGN record shell); the
    // record region names the order.
    await expect(
      buyer.getByRole("region", { name: `Order ${accountID}`, exact: true }),
    ).toBeVisible();
    await expect(buyer.getByRole("heading", { level: 1 })).toBeVisible();
    await buyer
      .getByRole("navigation", { name: "Order sections", exact: true })
      .getByRole("link", { name: "Progress & sessions", exact: true })
      .click();
    await staff
      .getByLabel("Customer-visible update", { exact: true })
      .fill("Requested work ready for review");
    await staff
      .getByRole("button", {
        name: "Submit completion for review",
        exact: true,
      })
      .click();
    await expect(
      staff.getByRole("heading", {
        name: "Review completion request",
        exact: true,
      }),
    ).toBeVisible();
    await staff
      .getByRole("button", { name: "Submit completion", exact: true })
      .click();
    // Card #686: since the booster work rebuild (#567) the outcome is the
    // record's status note under its bold state, not a heading (as #566).
    await expect(
      staff
        .getByRole("status")
        .filter({ hasText: "Awaiting completion review" }),
    ).toContainText("Sent for approval.");
    await expect(
      staff.getByRole("button", { name: "Confirm approval", exact: true }),
    ).toHaveCount(0);
    // Waiting for approval, the field is gone and the progress is read-only.
    await expect(
      staff.getByText("Reported progress: 80%", { exact: true }),
    ).toBeVisible();
    await accessible(staff);
    await page.reload();
    await page
      .getByLabel("Customer-visible update", { exact: true })
      .fill("Completion verified by administrator");
    await page
      .getByRole("button", { name: "Approve work", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Confirm approval", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Approved.", exact: true }),
    ).toBeVisible();
    // R-092: the latest update moved from the header to the Activity section.
    await page
      .getByRole("navigation", { name: "Order sections", exact: true })
      .getByRole("link", { name: "Activity", exact: true })
      .click();
    await expect(
      page.getByRole("region", { name: "Latest update" }),
    ).toContainText("Status changed from In progress to Completed.");
    await accessible(page);
    await buyer.reload();
    // Card #566 (owner-approved preview): the outcome is the bold title of
    // the status note under the steps, not a heading.
    await expect(
      buyer
        .getByRole("region", { name: "Order status" })
        .getByRole("status")
        .getByText("Your order is finished.", { exact: true }),
    ).toBeVisible();
    await expect(
      buyer.getByLabel("Temporary game login instructions"),
    ).toHaveCount(0);
    await accessible(buyer);
    await buyer.screenshot({
      path: `test-results/fulfillment-${info.project.name}.png`,
      fullPage: true,
    });
    await reviewJourney(
      page,
      buyer,
      accountID,
      fixture(info.project.name, "work_slug"),
      info.project.name,
    );
    // Card #567 (board ProCalendar): published availability, Add
    // availability and the staffing profile all show at once.
    await staff.goto("/booster/calendar");
    await staff
      .getByRole("switch", { name: "Accept new session bookings" })
      .check();
    await staff
      .getByLabel("Game capabilities (comma separated)")
      .fill("mobile-legends");
    await staff
      .getByRole("button", { name: "Save calendar profile", exact: true })
      .click();
    await expect(
      staff.getByText("Calendar profile saved.", { exact: true }),
    ).toBeVisible();
    const start = new Date(Date.now() + 2 * 3600_000),
      end = new Date(start.getTime() + 2 * 3600_000);
    await staff
      .getByLabel("Window start", { exact: true })
      .fill(start.toISOString().slice(0, 16));
    await staff
      .getByLabel("Window end", { exact: true })
      .fill(end.toISOString().slice(0, 16));
    await staff
      .getByRole("button", { name: "Review dates", exact: true })
      .click();
    await staff
      .getByRole("button", {
        name: "Publish reviewed availability",
        exact: true,
      })
      .click();
    // Each window's remove button names its window (card #567).
    const removeWindow = staff.getByRole("button", { name: /^Remove window / });
    await expect(removeWindow).toHaveCount(1);
    await expect(removeWindow).toBeVisible();
    // Removing asks first; Keep closes the dialog and leaves the window.
    await removeWindow.click();
    const removeDialog = staff.getByRole("dialog", {
      name: "Remove this window?",
    });
    await expect(removeDialog).toBeVisible();
    await accessible(staff);
    await removeDialog
      .getByRole("button", { name: "Keep", exact: true })
      .click();
    await expect(removeDialog).toHaveCount(0);
    await expect(removeWindow).toBeFocused();
    await accessible(staff);
    await integratedCapture(
      staff,
      `booster-calendar-${info.project.name}`,
      removeWindow,
    );
    // Card #567 (board AdmCalendar): role, staff member, then Switch.
    await page.goto("/admin/calendar");
    // The API lists boosters only, so no role switch is offered.
    await expect(page.getByRole("group", { name: "Staff role" })).toHaveCount(
      0,
    );
    await page
      .getByLabel("Choose staff", { exact: true })
      .selectOption(fixture(info.project.name, "workbooster_id"));
    await page
      .getByRole("button", { name: "Switch calendar", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: /^Remove window / }),
    ).toBeVisible();
    await accessible(page);
    await assign(togetherID);
    await handoff(togetherID);
    await expect(
      buyer.getByLabel("Temporary game login instructions"),
    ).toHaveCount(0);
    await expect(
      buyer.getByLabel("Available window").locator("option"),
    ).toHaveCount(2);
    await buyer.getByLabel("Available window").selectOption({ index: 1 });
    await buyer
      .getByLabel("Session note", { exact: true })
      .fill("Ready for this play-together session");
    // Saving game IDs raises the work version; an open draft must survive that.
    await buyer
      .getByLabel("Player identifier (required)")
      .fill("synthetic-player-changed");
    let idsSaved = false;
    const savedAgain = buyer.waitForResponse((response) => {
      const match =
        new URL(response.url()).pathname ===
          `/api/v1/fulfillment/${togetherID}/handoff` &&
        response.request().method() === "POST";
      if (match) idsSaved = true;
      return match;
    });
    // Free times reload when the new version reaches the form. Only a reload
    // after this save counts, so the proposal below carries the new version.
    const slotsReloaded = buyer.waitForResponse(
      (response) =>
        idsSaved &&
        new URL(response.url()).pathname ===
          `/api/v1/fulfillment/${togetherID}/slots` &&
        response.request().method() === "GET" &&
        response.status() === 200,
    );
    await buyer
      .getByRole("button", { name: "Save your game ID", exact: true })
      .click();
    expect((await savedAgain).status()).toBe(200);
    await slotsReloaded;
    await expect(buyer.getByLabel("Available window")).not.toHaveValue("");
    await expect(buyer.getByLabel("Session note", { exact: true })).toHaveValue(
      "Ready for this play-together session",
    );
    await buyer
      .getByRole("button", { name: "Submit session proposal", exact: true })
      .click();
    await expect(
      buyer.getByRole("heading", { name: "Proposed", exact: true }),
    ).toBeVisible();
    // A successful save starts over: no selected window, so no note field.
    await expect(buyer.getByLabel("Session note", { exact: true })).toHaveCount(
      0,
    );
    await accessible(buyer);
    await staff.goto(`/booster/orders/${togetherID}?section=sessions`);
    await staff
      .getByRole("button", { name: /^Review proposed session:/ })
      .click();
    await staff
      .getByLabel("Session action reason", { exact: true })
      .fill("Availability confirmed with customer");
    await staff
      .getByRole("button", { name: "Review confirmation", exact: true })
      .click();
    await staff
      .getByRole("button", { name: "Confirm session", exact: true })
      .click();
    // A confirmed session closes "Review session"; the Pro session history
    // table (card #567) states it in the row's pill.
    await expect(staff.getByRole("dialog")).toHaveCount(0);
    await expect(
      staff
        .getByRole("region", { name: "Session history" })
        .getByText("Confirmed", { exact: true }),
    ).toBeVisible();
    await expect(
      staff.getByRole("button", {
        name: "Reveal protected details",
        exact: true,
      }),
    ).toHaveCount(0);
    await staff.getByRole("link", { name: "Progress", exact: true }).click();
    await staff
      .getByLabel("Customer-visible update", { exact: true })
      .fill("Customer is ready to play together");
    await staff
      .getByRole("button", { name: "Start work", exact: true })
      .click();
    await expect(staff.getByLabel("Progress percent (0–99)")).toBeVisible();
    await accessible(staff);
    await integratedCapture(
      staff,
      `booster-assignment-${info.project.name}`,
      staff.getByLabel("Progress percent (0–99)"),
    );
    await staff.screenshot({
      path: `test-results/scheduling-${info.project.name}.png`,
      fullPage: true,
    });
    // Round 31: every section tab of the three order records, not only the
    // one each journey ends on.
    await everySectionAxe(staff);
    await page.goto(`/admin/orders/${accountID}`);
    await everySectionAxe(page);
    await buyer.goto(`/orders/${accountID}`);
    await everySectionAxe(buyer);
  } finally {
    await buyerContext.close();
    await staffContext.close();
  }
});
