import { authURL } from "./identity-fixtures";
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, enroll, fixture } from "./identity-fixtures";
import { sessionSchema } from "../../app/identity/api";
import {
  emptyConfiguration,
  emptyField,
  draftSchema,
} from "../../app/catalog/model";
import { submissionSchema } from "../../app/submissions/model";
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
  expect(response.ok()).toBe(true);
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
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
async function action(page: Page, label: string, path: string) {
  const response = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().endsWith(path),
  );
  await page.getByRole("button", { name: label, exact: true }).click();
  expect((await response).status()).toBe(200);
}
test("seller drafts, clarification and review stay private and create no commercial agreement", async ({
  page,
  browser,
  request,
}, info) => {
  test.setTimeout(150000);
  await signIn(
    page,
    request,
    fixture(info.project.name, "selleradmin"),
    "/admin/login",
  );
  await enroll(page);
  const slug = `intake-${info.project.name}-${randomUUID()}`,
    config = emptyConfiguration(`Intake ${info.project.name}`),
    privateTitle = `Private synthetic ${info.project.name} account`;
  config.reviewed = true;
  config.intake = {
    name: "Ownership review",
    description: "Synthetic account intake only.",
    fields: [
      {
        ...emptyField("region"),
        key: "region",
        label: "Account region",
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
  await api(page, `/admin/catalog/games/${draft.id}/publish`, {
    revision: draft.revision,
  });
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4173",
    viewport: info.project.use.viewport ?? null,
  });
  try {
    const seller = await context.newPage();
    await signIn(seller, request, fixture(info.project.name, "seller"));
    await expect(
      seller.getByRole("heading", { name: "Your account", level: 1 }),
    ).toBeVisible();
    await seller.goto("/sell");
    await accessible(seller);
    await seller
      .getByRole("main")
      .getByRole("link", { name: "Sell an account", exact: true })
      .click();
    await seller
      .getByRole("button", { name: new RegExp(`^Intake ${info.project.name}`) })
      .click();
    // The stepped sell form is a page (a named region), also for "Edit and
    // resubmit".
    const dialog = seller.getByRole("region", {
      name: `Sell your Intake ${info.project.name} account`,
    });
    const draftPosts: string[] = [];
    seller.on("request", (request) => {
      if (
        request.method() === "POST" &&
        request.url().includes("/api/v1/submissions")
      )
        draftPosts.push(request.url());
    });
    await dialog.getByLabel(/^Title for your listing/).fill(privateTitle);
    await accessible(seller);
    await dialog
      .getByRole("button", { name: "Save and add photos", exact: true })
      .click();
    const region = dialog.getByLabel("Account region (required)");
    await expect(region).toBeFocused();
    await expect(region).toBeInViewport();
    await expect(region).toHaveAttribute("aria-invalid", "true");
    await expect(region).toHaveAccessibleDescription("This field is required.");
    // R-081: a field with its own message has no summary link, and the
    // count appears only from four failures; the field above carries it.
    await expect(
      dialog.getByRole("link", { name: /^Account region: / }),
    ).toHaveCount(0);
    await expect(dialog.locator(".sell-issue-count")).toHaveCount(0);
    expect(draftPosts).toHaveLength(0);
    await seller.screenshot({
      path: `.cache/seller-intake-${info.project.name}.png`,
      fullPage: true,
    });
    await region.fill("Synthetic region");
    await expect(region).not.toHaveAttribute("aria-invalid", "true");
    await dialog
      .getByRole("button", { name: "Save and add photos", exact: true })
      .click();
    await expect(seller).toHaveURL(
      /\/sell\/new\?slug=[^&]+&draft=[a-f0-9-]+&step=media$/,
    );
    const id = new URL(seller.url()).searchParams.get("draft");
    if (!id) throw new Error("Missing submission ID");
    const submitRequests: string[] = [];
    seller.on("request", (request) => {
      if (
        request.method() === "POST" &&
        request.url().endsWith(`/submissions/${id}/submit`)
      )
        submitRequests.push(request.url());
    });
    const reviewButton = dialog.getByRole("button", {
      name: "Review submission",
      exact: true,
    });
    // Both required uploads must be ready before this persisted submission.
    await reviewButton.click();
    const profileInput = dialog.getByLabel("Profile screenshot: Choose file");
    await expect(profileInput).toBeFocused();
    await profileInput.setInputFiles("tests/fixtures/proof.png");
    await expect(
      dialog
        .getByRole("article", { name: "Profile screenshot", exact: true })
        .getByText("Ready ✓", { exact: true }),
    ).toBeVisible({ timeout: 60000 });
    await reviewButton.click();
    const skinsVideo = dialog.getByLabel("Skins video: Choose file");
    await expect(skinsVideo).toBeFocused();
    expect(submitRequests).toHaveLength(0);
    await skinsVideo.setInputFiles("tests/fixtures/media/sample-h264.mp4");
    await expect(
      dialog
        .getByRole("article", {
          name: "Skins video",
          exact: true,
        })
        .getByText("Ready ✓", { exact: true }),
    ).toBeVisible({ timeout: 60000 });
    await reviewButton.click();
    const submit = dialog.getByRole("button", {
      name: "Submit for review",
      exact: true,
    });
    await submit.click();
    const authority = dialog.getByLabel(
      "I own this account and can transfer it.",
    );
    await expect(authority).toBeFocused();
    await expect(authority).toHaveAccessibleDescription(
      "Tick this box to continue.",
    );
    await expect(authority).toHaveAttribute("aria-invalid", "true");
    expect(submitRequests).toHaveLength(0);
    await authority.check();
    await action(seller, "Submit for review", `/submissions/${id}/submit`);
    await expect(seller).toHaveURL((url) => url.pathname === `/sell/${id}`);
    await expect(
      seller.locator(".sale-done", { hasText: "Submitted for review." }),
    ).toBeFocused();
    await expect(
      seller.getByRole("heading", { name: "Your account is in review" }),
    ).toBeVisible();
    await accessible(seller);
    await page.goto("/admin/submissions");
    if ((page.viewportSize()?.width ?? 1280) < 768) {
      // R-088 (round 10, H1): staff decide from 768; on a phone the review
      // decision is not offered.
      await page.getByRole("link", { name: privateTitle, exact: true }).click();
      // The record must have opened, so the check below can't pass on the list.
      await expect(page).toHaveURL(
        (url) => url.pathname === `/admin/submissions/${id}`,
      );
      await expect(
        page.getByLabel("Seller-visible review reason"),
      ).toBeHidden();
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.goto("/admin/submissions");
    }
    await page.getByRole("link", { name: privateTitle, exact: true }).click();
    await accessible(page);
    await page
      .getByLabel("Seller-visible review reason")
      .fill("Please explain account restrictions.");
    await action(
      page,
      "Request account information",
      `/admin/submissions/${id}/clarify`,
    );
    await expect(
      page.getByRole("button", { name: "Request account information" }),
    ).toHaveCount(0);
    // MEDIA202: staff see the seller's slot uploads at the top of the details.
    await page.goto(`/admin/submissions/${id}?section=details`);
    await expect(
      page.getByRole("heading", { name: "Seller media", exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("article", { name: "Profile screenshot", exact: true })
        .first()
        .getByRole("button", {
          name: "Download Profile screenshot",
          exact: true,
        }),
    ).toBeVisible();
    await accessible(page);
    // The page reads the sale again by itself when the seller comes back.
    await seller.evaluate(() => window.dispatchEvent(new Event("focus")));
    await seller
      .getByRole("link", { name: "Edit and resubmit", exact: true })
      .click();
    await expect(
      dialog.getByRole("region", { name: "Requested changes" }),
    ).toContainText("Please explain account restrictions.");
    await dialog
      .getByLabel("Seller notes (optional)")
      .fill("Synthetic account has no restrictions.");
    await dialog
      .getByRole("button", { name: "Save and add photos", exact: true })
      .click();
    await reviewButton.click();
    await action(seller, "Resubmit for review", `/submissions/${id}/submit`);
    await expect(seller).toHaveURL((url) => url.pathname === `/sell/${id}`);
    await expect(
      seller.getByRole("heading", { name: "Your account is in review" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Refresh submission", exact: true })
      .click();
    await page
      .getByLabel("Seller-visible review reason")
      .fill("Review complete. Commercial terms remain pending.");
    await action(
      page,
      "Approve review pending terms",
      `/admin/submissions/${id}/approve_review`,
    );
    await expect(
      page.getByRole("button", { name: "Approve review pending terms" }),
    ).toHaveCount(0);
    await seller.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(
      seller.getByRole("heading", { name: "Your account review is approved" }),
    ).toBeVisible();
    const accepted = submissionSchema.parse(
      await (await seller.request.get(`/api/v1/submissions/${id}`)).json(),
    );
    expect(accepted.submission.state).toBe("approved_pending_terms");
    await accessible(seller);
    await seller.screenshot({
      path: `test-results/intake-${info.project.name}.png`,
      fullPage: true,
    });
    const messages = seller.getByRole("link", { name: "Message the team" });
    await expect(messages).toHaveAttribute(
      "href",
      `/support/${accepted.conversation_id}`,
    );
    await messages.click();
    await expect(
      seller.getByRole("heading", {
        name: "Account submission review",
        level: 1,
      }),
    ).toBeVisible();
    const conversation = seller.getByRole("region", {
      name: "Account submission review",
    });
    await expect(conversation).toBeVisible();
    await expect(conversation).not.toContainText("Needs staff reply");
    await accessible(seller);
    await seller.goto(`/sell/${id}`);
    await seller
      .getByRole("button", { name: "Withdraw submission", exact: true })
      .click();
    const withdrawn = seller.waitForResponse(
      (r) =>
        r.request().method() === "POST" &&
        r.url().endsWith(`/submissions/${id}/withdraw`),
    );
    await seller
      .getByRole("alertdialog", { name: "Withdraw this submission?" })
      .getByRole("button", { name: "Withdraw submission", exact: true })
      .click();
    expect((await withdrawn).status()).toBe(200);
    await expect(
      seller.getByRole("button", { name: "Withdraw submission" }),
    ).toHaveCount(0);
    await expect(
      seller.locator('.sale-card[data-raised="true"]'),
    ).toBeFocused();
    const strangerContext = await browser.newContext({
      baseURL: "http://127.0.0.1:4173",
    });
    try {
      const stranger = await strangerContext.newPage();
      await signIn(
        stranger,
        request,
        fixture(info.project.name, "sellerother"),
      );
      await expect(
        stranger.getByRole("heading", { name: "Your account", level: 1 }),
      ).toBeVisible();
      expect(
        (await stranger.request.get(`/api/v1/submissions/${id}`)).status(),
      ).toBe(404);
      expect(
        (
          await stranger.request.get(`/api/v1/admin/submissions/${id}`)
        ).status(),
      ).toBe(401);
      expect(
        (
          await stranger.request.get(
            `/api/v1/conversations/${accepted.conversation_id}`,
          )
        ).status(),
      ).toBe(404);
    } finally {
      await strangerContext.close();
    }
  } finally {
    await context.close();
  }
});
