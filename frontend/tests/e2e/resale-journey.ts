import { requestAccessForm, sendBuyerAccess } from "./chat-form-journey";
import { payFromFixtureWallet } from "./hosted-checkout";
import { addProfilePicture, addSkinsVideo } from "./seller-media";
import { authURL } from "./identity-fixtures";
import { randomUUID } from "node:crypto";
import {
  expect,
  type Page,
  type Browser,
  type APIRequestContext,
  type TestInfo,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, fixture } from "./identity-fixtures";
import { sessionSchema } from "../../app/identity/api";
import {
  draftSchema,
  emptyConfiguration,
  emptyField,
} from "../../app/catalog/model";
import { submissionSchema } from "../../app/submissions/model";
import { settingsSchema } from "../../app/payments/model";
import { listingSchema } from "../../app/resale/model";
async function api(page: Page, path: string, body: unknown) {
  const session = sessionSchema.parse(
    await (await page.request.get(authURL(page, "session"))).json(),
  );
  const response = await page.request.post("/api/v1" + path, {
    data: body,
    headers: {
      Origin: "http://127.0.0.1:4173",
      "X-CSRF-Token": session.csrf_token,
    },
  });
  expect(response.ok(), `${path}: ${String(response.status())}`).toBe(true);
  return response.json() as Promise<unknown>;
}
async function accessible(page: Page) {
  // A window fades in: axe must read the settled frame (as news.spec.ts).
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
export async function resaleJourney(
  page: Page,
  browser: Browser,
  request: APIRequestContext,
  info: TestInfo,
) {
  const policy = settingsSchema.parse(
    await (await page.request.get("/api/v1/admin/finance/policy")).json(),
  );
  if (!policy.published)
    throw new Error(
      "The preceding payment journey must publish the synthetic merchant policy",
    );
  const config = emptyConfiguration(`Resale ${info.project.name}`),
    slug = `resale-${info.project.name}-${randomUUID()}`;
  config.reviewed = true;
  config.review_policy = {
    content:
      "Synthetic review policy permits critical feedback and excludes private data, spam and abuse.",
    fields: [],
    rules: [],
  };
  config.intake = {
    name: "Synthetic account review",
    description: "Synthetic private ownership review",
    fields: [
      {
        ...emptyField("region"),
        key: "region",
        label: "Region",
        stage: "order",
        type: "short_text",
        max_length: 80,
        required: true,
      },
    ],
    rules: [],
  };
  const draft = draftSchema.parse(
    await api(page, "/admin/catalog/games", { slug, configuration: config }),
  );
  const published = draftSchema.parse(
    await api(page, `/admin/catalog/games/${draft.id}/publish`, {
      revision: draft.revision,
    }),
  );
  const sellerContext = await browser.newContext({
      baseURL: "http://127.0.0.1:4173",
      viewport: info.project.use.viewport ?? null,
    }),
    buyerContext = await browser.newContext({
      baseURL: "http://127.0.0.1:4173",
      viewport: info.project.use.viewport ?? null,
    });
  try {
    const seller = await sellerContext.newPage(),
      buyer = await buyerContext.newPage();
    await signIn(seller, request, fixture(info.project.name, "resaleseller"));
    await signIn(buyer, request, fixture(info.project.name, "resalebuyer"));
    let submission = submissionSchema.parse(
      await api(seller, "/submissions", {
        request_key: randomUUID(),
        slug,
        release_id: published.current_release,
        title: "Synthetic seller private ownership",
      }),
    );
    const id = submission.submission.id;
    submission = submissionSchema.parse(
      await api(seller, `/submissions/${id}/edit`, {
        version: submission.submission.version,
        title: submission.submission.title,
        answers: { region: "Synthetic region" },
        ownership_notes: "I created and control this synthetic account.",
        ownership_declared: true,
        ownership_statement: submission.ownership_statement,
      }),
    );
    await addProfilePicture(seller, id, submission.conversation_id);
    await addSkinsVideo(seller, id);
    submission = submissionSchema.parse(
      await api(seller, `/submissions/${id}/submit`, {
        version: submission.submission.version,
        note: "",
      }),
    );
    await api(page, `/admin/submissions/${id}/approve_review`, {
      version: submission.submission.version,
      note: "Synthetic independent ownership review completed.",
    });
    await page.goto(`/admin/submissions/${id}?section=agreement`);
    await page
      .getByLabel("Seller payment arrangement")
      .selectOption("consignment");
    await expect(page.getByLabel("Payout asset and network")).toHaveCount(0);
    await page.getByLabel("USD base price").fill("11.75");
    await expect(page.getByText("USD 10.57", { exact: true })).toBeVisible();
    for (const label of [
      "Seller proceeds basis",
      "Fees and deductions",
      "Account handover requirements",
      "Seller dispute terms",
      "Seller withdrawal terms",
    ])
      await page
        .getByLabel(label, { exact: true })
        .fill(
          `Synthetic explicit ${label.toLowerCase()} accepted for browser qualification.`,
        );
    await page.getByLabel("Payout target (hours after eligibility)").fill("48");
    await page
      .getByLabel("Seller offer expires")
      .fill(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
    // Wording of one's own needs its own tick before it is sent.
    await page
      .getByRole("button", { name: "Propose exact seller terms" })
      .click();
    const custom = page.getByLabel(
      "I reviewed the custom wording for the selected payment arrangement",
    );
    await expect(custom).toBeFocused();
    await custom.check();
    await page
      .getByRole("button", { name: "Propose exact seller terms" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Waiting for the seller" }),
    ).toBeVisible();
    await accessible(page);
    await seller.goto(`/sell/${id}?section=agreement`);
    await expect(
      seller.getByRole("heading", { name: "Review your sale proposal" }),
    ).toBeVisible();
    // Declining asks first, and its reason is optional.
    await seller.getByRole("button", { name: "Decline", exact: true }).click();
    await expect(seller.getByLabel("Reason (optional)")).toBeVisible();
    await accessible(seller);
    await seller.getByRole("button", { name: "Keep proposal" }).click();
    await expect(
      seller.getByRole("button", { name: "Decline", exact: true }),
    ).toBeFocused();
    await seller.screenshot({
      path: `.cache/seller-offer-${info.project.name}.png`,
      fullPage: true,
    });
    await seller
      .getByLabel("I accept these terms and USD 10.57 when my account sells.")
      .check();
    // Acceptance is followed by an authoritative read. Wait for that read,
    // then assert the rendered result; a five-second DOM wait can end mid-fetch.
    const [refreshedOffers] = await Promise.all([
      seller.waitForResponse(
        (response) =>
          response.request().method() === "GET" &&
          new URL(response.url()).pathname ===
            `/api/v1/submissions/${id}/offers`,
      ),
      seller.getByRole("button", { name: "Accept proposal" }).click(),
    ]);
    expect(refreshedOffers.ok()).toBe(true);

    await expect(seller.getByText("Accepted", { exact: true })).toBeVisible();
    await expect(
      seller.getByRole("link", { name: "Secure handover", exact: true }),
    ).toHaveCount(0);
    await page.goto(`/admin/submissions/${id}?section=messages`);
    await requestAccessForm(
      page,
      seller,
      "seller_access",
      `/sell/${id}?section=messages`,
      "synthetic seller-origin ownership bundle",
    );
    await page.goto(`/admin/submissions/${id}?section=overview`);
    await page
      .getByRole("button", { name: "Prepare listing", exact: true })
      .click();
    await expect(page).toHaveURL(
      /\/admin\/accounts\/[a-f0-9-]+\?section=details$/,
    );
    const title = `Reviewed account ${info.project.name}`;
    for (const [label, value] of [
      ["Public account title", title],
      [
        "Public account description",
        "Synthetic public account with reviewed ownership and clean private handoff.",
      ],
      ["Public region", "Synthetic region"],
      ["Public rank", "Mythic"],
      ["Account base price (USD)", "11.75"],
    ] as const)
      await page.getByLabel(label, { exact: true }).fill(value);
    await page.getByRole("link", { name: "Buyer terms", exact: true }).click();
    for (const label of [
      "Buyer sale terms",
      "Buyer transfer requirements",
      "Buyer dispute terms",
      "Buyer acknowledgement terms",
    ])
      await page
        .getByLabel(label, { exact: true })
        .fill(
          `Synthetic explicit ${label.toLowerCase()} displayed for this account.`,
        );
    await page.getByLabel("Initial buyer inspection hours").fill("168");
    await page.getByLabel("Earliest delivery hours").fill("1");
    await page.getByLabel("Latest delivery hours").fill("24");
    const savedListing = page.waitForResponse(
      (r) => r.request().method() === "POST" && r.url().endsWith("/save"),
    );
    await page
      .getByRole("button", { name: "Save account listing", exact: true })
      .click();
    expect((await savedListing).status()).toBe(200);
    await expect(
      page.getByRole("button", { name: "Save account listing", exact: true }),
    ).toBeDisabled();
    await page
      .getByRole("link", { name: "Preview & publication", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Preview saved listing", exact: true })
      .click();
    await page
      .getByLabel(
        "I reviewed every public field and selected image, with permission to publish, and removed private information",
      )
      .check();
    const publication = page.waitForResponse(
      (r) => r.request().method() === "POST" && r.url().endsWith("/publish"),
    );
    await page.getByRole("button", { name: "Publish account listing" }).click();
    const item = listingSchema.parse(await (await publication).json());
    expect(item.state).toBe("published");
    await expect(
      page.locator(".listing-result").filter({
        hasText: "Published. Buyers can now find this account on the",
      }),
    ).toBeFocused();
    await accessible(page);
    await buyer.goto("/accounts");
    await buyer.getByLabel("Game", { exact: true }).selectOption(slug);
    // The rank is a text field until the game is chosen.
    await expect(buyer).toHaveURL(/[?&]slug=/);
    // Only the values of accounts on sale in this game are offered.
    await buyer
      .getByLabel("Account region", { exact: true })
      .selectOption("Synthetic region");
    await buyer
      .getByLabel("Account rank", { exact: true })
      .selectOption("Mythic");
    await buyer.getByLabel("Search accounts", { exact: true }).fill(title);
    await buyer.getByLabel("Search accounts", { exact: true }).press("Enter");
    await buyer.getByLabel("Maximum price", { exact: true }).fill("12.34");
    await buyer.getByLabel("Maximum price", { exact: true }).press("Enter");
    await buyer.getByLabel("Sort", { exact: true }).selectOption("price_asc");
    await expect(buyer).toHaveURL(/search=/);
    await expect(buyer).toHaveURL(/max_minor=1234/);
    await expect(buyer).toHaveURL(/sort=price_asc/);
    const accountLink = buyer.getByRole("link", { name: title, exact: true });
    await expect(accountLink).toHaveAttribute(
      "href",
      `/games/${slug}/accounts/${item.id}`,
    );
    await expect(accountLink).toBeVisible();
    await expect(buyer.getByText("1 account in this view")).toBeVisible();
    const heart = buyer.getByRole("button", {
      name: `Save this account: ${title}`,
      exact: true,
    });
    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await buyer.reload();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await buyer.screenshot({
      path: `.cache/marketplace-${info.project.name}.png`,
      fullPage: true,
    });
    await accessible(buyer);
    const legacy = await buyer.request.get(
      `/accounts/${item.id}?step=review&token=discard`,
      { maxRedirects: 0 },
    );
    expect(legacy.status()).toBe(302);
    expect(legacy.headers().location).toBe(
      `/games/${slug}/accounts/${item.id}?step=review`,
    );
    await accountLink.click();
    await expect(buyer).toHaveURL(
      new RegExp(`/games/${slug}/accounts/${item.id}`),
    );
    await buyer
      .getByRole("link", { name: "Back to account marketplace", exact: true })
      .click();
    await expect(
      buyer.getByLabel("Search accounts", { exact: true }),
    ).toHaveValue(title);
    await expect(buyer.getByLabel("Game", { exact: true })).toHaveValue(slug);
    await expect(
      buyer.getByLabel("Maximum price", { exact: true }),
    ).toHaveValue("12.34");
    await expect(buyer.getByLabel("Sort", { exact: true })).toHaveValue(
      "price_asc",
    );
    // The alert starts from the filters of this list.
    await buyer
      .getByRole("button", { name: "Save account alert", exact: true })
      .click();
    const alert = buyer.getByRole("dialog", {
      name: "Account availability alerts",
    });
    await expect(alert.getByLabel("Account rank", { exact: true })).toHaveValue(
      "Mythic",
    );
    await expect(alert.getByLabel("Maximum price (USD)")).toHaveValue("12.34");
    await alert.getByLabel(/Email me when an account matches/).check();
    await accessible(buyer);
    await alert
      .getByRole("button", { name: "Save account alert", exact: true })
      .click();
    await expect(buyer.getByText(/Account alert saved/)).toBeVisible();
    await accountLink.click();
    await expect(buyer).toHaveURL(
      new RegExp(`/games/${slug}/accounts/${item.id}`),
    );
    await expect(
      buyer.getByRole("heading", { name: title, exact: true, level: 1 }),
    ).toBeVisible();
    // The account page renders on the server (INDEXING236), so a browser
    // route can't inject screenshots, and staff publish no pictures here.
    // A listing without screenshots says so and has no viewer. The tiles,
    // viewer, Escape and focus return are covered by media202-review.spec.
    await expect(buyer.getByText("No screenshots provided")).toBeVisible();
    await expect(
      buyer.getByRole("region", { name: "Account gallery" }),
    ).toHaveCount(0);
    await accessible(buyer);
    // In the buy card the button is named by its word.
    await buyer.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      buyer.getByRole("button", { name: "Saved", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await buyer.screenshot({
      path: `.cache/account-product-${info.project.name}.png`,
      fullPage: true,
    });
    await accessible(buyer);
    await expect(
      buyer.getByText("synthetic seller-origin ownership bundle"),
    ).toHaveCount(0);
    // A question about this account opens its conversation.
    await buyer
      .getByRole("button", { name: "Ask about this account", exact: true })
      .click();
    await buyer
      .getByLabel("Your question", { exact: true })
      .fill("Synthetic question about this account.");
    await buyer
      .getByRole("button", { name: "Send question", exact: true })
      .click();
    await expect(buyer).toHaveURL(/\/support\/[a-f0-9-]+$/);
    await expect(
      buyer.getByText("Synthetic question about this account.").first(),
    ).toBeVisible();
    await buyer.goto(`/games/${slug}/accounts/${item.id}`);
    await buyer
      .getByRole("region", { name: "Purchase this account" })
      .getByRole("button", {
        name: "Continue",
        exact: true,
      })
      .click();
    await expect(
      buyer.getByRole("heading", {
        name: "Reserve this exact account",
        exact: true,
      }),
    ).toBeVisible();
    // A visible total must be stationary from the opening frame. The computed
    // duration still detects a regressed entrance after its animation finishes.
    const reviewMotion = await buyer
      .getByRole("dialog", { name: "Reserve this exact account" })
      .evaluate((dialog) => {
        const style = getComputedStyle(dialog);
        return {
          opacity: style.opacity,
          transitioning: style.transitionDuration
            .split(",")
            .some((duration) => parseFloat(duration) > 0),
        };
      });
    expect(reviewMotion).toEqual({ opacity: "1", transitioning: false });
    // Its own styles win over the shared review's, whatever order the build
    // loads them in: one scroll surface, and 560 px from 768 up.
    const review = await buyer
      .getByRole("dialog", { name: "Reserve this exact account" })
      .evaluate((dialog) => ({
        width: dialog.getBoundingClientRect().width,
        foot: getComputedStyle(
          dialog.querySelector(".form-dialog-foot") ?? dialog,
        ).overflowY,
      }));
    expect(review).toEqual({
      width: Math.min(buyer.viewportSize()?.width ?? 0, 560),
      foot: "visible",
    });
    await buyer
      .getByLabel("I accept the price, buyer terms and site terms.")
      .check();
    await accessible(buyer);
    // The order is made, but its answer gets lost: Escape only asks, however
    // often it is pressed, and sending again finds the same order (card #916).
    await buyer.route(
      `**/api/v1/accounts/${item.id}/reserve`,
      async (route) => {
        await route.fetch();
        await route.abort("connectionreset");
      },
      { times: 1 },
    );
    await buyer.getByRole("button", { name: "Continue to payment" }).click();
    const again = buyer.getByRole("button", { name: "Retry reservation" });
    await expect(again).toBeVisible();
    // On a phone the buttons never lie over the notice above them.
    const size = buyer.viewportSize();
    await buyer.setViewportSize({ width: 390, height: 640 });
    const notice = await buyer
      .getByRole("dialog")
      .getByRole("alert")
      .boundingBox();
    const retry = await again.boundingBox();
    if (!notice || !retry) throw new Error("Missing reservation notice");
    expect(notice.y + notice.height).toBeLessThanOrEqual(retry.y);
    if (size) await buyer.setViewportSize(size);
    for (let press = 0; press < 2; press++) {
      await buyer.keyboard.press("Escape");
      // Long enough for a close by the browser to land.
      await buyer.waitForTimeout(150);
      await expect(
        buyer.getByRole("heading", {
          name: "We don’t know yet if this account is reserved",
        }),
      ).toBeVisible();
    }
    await buyer.getByRole("button", { name: "Go back" }).click();
    await again.click();
    await expect(buyer).toHaveURL(/\/orders\/[a-f0-9-]+\/payment$/);
    // The address is /orders/{id}/payment (03 §3.1).
    const order = new URL(buyer.url()).pathname.split("/")[2];
    if (!order) throw new Error("Missing account order");
    await payFromFixtureWallet(buyer);
    await buyer
      .getByRole("navigation", { name: "Order sections" })
      .getByRole("link", { name: "Delivery", exact: true })
      .click();
    await page.goto(`/admin/orders/${order}?section=messages&channel=support`);
    await sendBuyerAccess(page, "synthetic distinct buyer ownership bundle");
    await page.goto(`/admin/orders/${order}?section=fulfillment`);
    await page
      .getByLabel("Buyer ownership checklist")
      .fill(
        "Change ownership settings and verify your access using this checklist.",
      );
    await page
      .getByLabel("I verified the buyer bundle and ownership checklist")
      .check();
    await page.getByRole("button", { name: "Deliver account access" }).click();
    await expect(
      page.getByText("Transfer: Delivered", { exact: true }),
    ).toBeVisible();
    await buyer
      .getByRole("button", { name: "Refresh account delivery" })
      .click();
    await buyer
      .getByRole("link", { name: "View account access in chat" })
      .click();
    await buyer
      .getByRole("button", { name: "View form", exact: true })
      .last()
      .click();
    await buyer
      .getByRole("button", { name: "Reveal protected details", exact: true })
      .click();
    await expect(
      buyer.getByText("synthetic distinct buyer ownership bundle", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      buyer.getByText("synthetic seller-origin ownership bundle"),
    ).toHaveCount(0);
    await buyer.getByRole("button", { name: "Hide details now" }).click();
    await buyer.getByRole("button", { name: "Close form" }).click();
    await buyer
      .getByRole("navigation", { name: "Order sections" })
      .getByRole("link", { name: "Delivery", exact: true })
      .click();
    await buyer
      .getByRole("button", { name: "Review & confirm receipt" })
      .click();
    await buyer
      .getByLabel("Your acknowledgement note")
      .fill("I received and tested ownership using the agreed checklist.");
    await buyer
      .getByLabel(
        "I received and tested account access and accept the acknowledgement terms",
      )
      .check();
    await buyer
      .getByRole("button", { name: "Acknowledge account received" })
      .click();
    await expect(
      buyer.getByText("Receipt confirmed", { exact: true }),
    ).toBeVisible();
    await buyer.goto(`/orders/${order}?section=help`);
    await buyer
      .getByRole("link", { name: "Write a review", exact: true })
      .click();
    await buyer.getByRole("radio", { name: "1 star", exact: true }).check();
    await buyer
      .getByRole("textbox", { name: "Your review", exact: true })
      .fill("Synthetic account delivery could be clearer.");
    await buyer.getByLabel("My review follows the review policy.").check();
    await buyer
      .getByRole("button", {
        name: "Submit review",
        exact: true,
      })
      .click();
    await expect(
      buyer.getByText("Sent. We check it before it is published."),
    ).toBeVisible();
    await accessible(buyer);
    await seller.goto(`/accounts/${item.id}`);
    await expect(
      seller.getByRole("button", { name: "Continue to payment" }),
    ).toHaveCount(0);
    expect(
      (
        await seller.request.post(
          `/api/v1/account-orders/${order}/secret/reveal`,
          {
            data: {},
            headers: {
              Origin: "http://127.0.0.1:4173",
              "X-CSRF-Token": sessionSchema.parse(
                await (await seller.request.get("/api/v1/auth/session")).json(),
              ).csrf_token,
            },
          },
        )
      ).status(),
    ).toBe(404);
    await page.goto("/admin/finance?view=payouts");
    await expect(
      page.getByRole("heading", { name: "Seller payout obligations" }),
    ).toBeVisible();
    await accessible(page);
  } finally {
    await sellerContext.close();
    await buyerContext.close();
  }
}
