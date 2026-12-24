import {
  expect,
  test,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type Plugin, type ViteDevServer } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
let server: ViteDevServer, origin: string;
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  listing = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const sample = readFileSync(
  fileURLToPath(new URL("../fixtures/media/sample-h264.mp4", import.meta.url)),
);
/**
 * MEDIA202: private previews are element requests (img/video), not fetch
 * calls. Serve synthetic portrait screenshots, staff artwork and the H.264
 * sample so the record shells show real pictures (no account data).
 */
const media: Plugin = {
  name: "selling-flow-media",
  configureServer(target) {
    target.middlewares.use((request, response, next) => {
      const path = new URL(request.url ?? "/", "http://review").pathname;
      if (request.method !== "GET" && request.method !== "HEAD") {
        next();
        return;
      }
      if (/^\/api\/v1\/(?:admin\/)?media\/videos\/[^/]+\/content$/.test(path)) {
        response.setHeader("Content-Type", "video/mp4");
        response.setHeader("Content-Length", String(sample.length));
        response.end(request.method === "HEAD" ? undefined : sample);
        return;
      }
      const seller = /^\/api\/v1\/(?:admin\/)?media\/[^/]+\/content$/.test(
        path,
      );
      const staff =
        /^\/api\/v1\/admin\/artwork\/[^/]+\/(?:wide|card|thumb)$/.test(path);
      if (!seller && !staff) {
        next();
        return;
      }
      const [w, h] = seller ? [540, 1200] : [1200, 675];
      const tail = path.replace(/[^a-z0-9]/gi, "").slice(-6);
      response.setHeader("Content-Type", "image/svg+xml");
      response.setHeader("Cache-Control", "no-store");
      response.end(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${String(w)}" height="${String(h)}" viewBox="0 0 ${String(w)} ${String(h)}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#173a2a"/><stop offset="1" stop-color="#2f6a4c"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><rect x="4%" y="3%" width="92%" height="6%" rx="12" fill="#e7c78a" opacity="0.55"/><rect x="4%" y="91%" width="92%" height="6%" rx="12" fill="#e7c78a" opacity="0.55"/><text x="50%" y="52%" fill="#f1f7f2" font-family="sans-serif" font-size="${String(Math.round(w / 14))}" text-anchor="middle">${seller ? "Seller upload" : "Listing picture"} · ${tail}</text></svg>`,
      );
    });
  },
};
/** MEDIA202 round-2 captures go to MEDIA202_CAPTURE_DIR (else test output). */
function capturePath(info: TestInfo, name: string, width: number) {
  const file = `${name}-${String(width)}.png`;
  const directory = process.env.MEDIA202_CAPTURE_DIR;
  return directory ? `${directory}/${file}` : info.outputPath(file);
}
async function settled(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.loading !== "lazy")
      .every((image) => image.complete),
  );
}
/** Viewport capture (dialogs live in the top layer; never full page). */
async function capture(
  page: Page,
  info: TestInfo,
  name: string,
  width: number,
  { fullPage = false }: { fullPage?: boolean } = {},
) {
  await settled(page);
  await page.screenshot({ path: capturePath(info, name, width), fullPage });
}
async function captureOf(
  target: Locator,
  info: TestInfo,
  name: string,
  width: number,
) {
  await settled(target.page());
  await target.scrollIntoViewIfNeeded();
  await target.screenshot({ path: capturePath(info, name, width) });
}
const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    plugins: [media],
    root: fileURLToPath(new URL("../fixtures/selling-flow", import.meta.url)),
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
    throw new Error("Missing isolated preview");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});
for (const width of [320, 390, 768, 1280]) {
  test(`seller next step and publication without credential blocking at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`${origin}/sell/${id}?stage=accepted`);
    await expect(
      page.getByRole("heading", { name: "PLAYORA is preparing your listing" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Before this account can go live" }),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath("seller-next.png"),
      fullPage: true,
    });
    await expect(
      page.getByRole("link", { name: "Secure handover", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("link", { name: "Message the team", exact: true })
      .click();
    await expect(page).toHaveURL(/\/support\/[0-9a-f-]{36}$/);
    await page.goto(
      `${origin}/admin/submissions/${id}?stage=listing_missing_handover`,
    );
    await expect(
      page.getByRole("heading", { name: "Finish and publish the listing" }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath("admin-next.png"),
      fullPage: true,
    });
    await page
      .getByRole("link", { name: "Continue listing", exact: true })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/admin/accounts/${listing}\\?section=details$`),
    );
    // MEDIA202: the images section is now "Listing media".
    await page
      .getByRole("link", { name: "Continue to listing media", exact: true })
      .click();
    await expect(page).toHaveURL(/section=images$/);
    await page
      .getByRole("link", { name: "Continue to buyer terms", exact: true })
      .click();
    await page
      .getByRole("link", {
        name: "Continue to preview & publication",
        exact: true,
      })
      .click();
    await page.getByRole("button", { name: "Publish account listing" }).click();
    await expect(
      page.getByText("Finish the items marked To do."),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "Share account access securely",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Verify ownership control" }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath("listing-blockers.png"),
      fullPage: true,
    });
  });
  test(`submission and publication readiness at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(
      `${origin}/sell/${id}?stage=draft&submit=hold&section=details`,
    );
    // MEDIA202 R1-13: a seller's draft summary has no authority line yet.
    await expect(
      page.getByText("Authority has not been declared."),
    ).toHaveCount(0);
    // The read-only summary links to the stepped sell page.
    await page
      .getByRole("link", { name: "Continue selling", exact: true })
      .click();
    const dialog = page.getByRole("region", {
      name: "Sell your Mobile Legends account",
    });
    await expect(dialog).toBeVisible();
    // R1-15: details and Profile are complete, so the draft reopens on Review.
    await expect(
      dialog.getByRole("heading", { name: "Review", exact: true }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Back", exact: true }).click();
    await dialog.getByRole("button", { name: "Back", exact: true }).click();
    await expect(
      dialog.getByRole("heading", { name: "Account details", exact: true }),
    ).toBeFocused();
    await dialog
      .getByLabel(/^Title for your listing/)
      .fill("My account for review");
    await page.screenshot({
      path: info.outputPath("intake.png"),
      fullPage: true,
    });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await dialog
      .getByRole("button", { name: "Save and add photos", exact: true })
      .click();
    await expect(
      dialog.getByRole("heading", { name: "Required uploads", exact: true }),
    ).toBeFocused();
    await dialog
      .getByRole("button", { name: "Review submission", exact: true })
      .click();
    await expect(
      dialog.getByRole("heading", { name: "Review", exact: true }),
    ).toBeFocused();
    const submit = dialog.getByRole("button", {
      name: "Submit for review",
      exact: true,
    });
    await submit.click();
    const ownership = dialog.getByRole("checkbox", {
      name: /I control this account/,
    });
    await expect(ownership).toBeFocused();
    await expect(ownership).toHaveAccessibleDescription(
      "Tick this box to continue.",
    );
    await dialog
      .getByLabel(
        "I control this account and have authority to submit it for review",
      )
      .check();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("review.png"),
      fullPage: true,
    });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await expect(
      dialog.getByRole("row", { name: /^Uploads \d+ files$/ }),
    ).toBeVisible();
    if (info.project.name === "desktop" && (width === 320 || width === 1280))
      await capture(page, info, "sell-review", width);
    await submit.click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-submit-requests",
      "1",
    );
    await expect(
      dialog.getByRole("button", { name: "Back", exact: true }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Stop and close" }),
    ).toHaveCount(0);
    await expect(
      dialog.getByRole("button", { name: "Submit for review" }),
    ).toBeDisabled();
    await page.screenshot({
      path: info.outputPath(`seller-submit-pending-${String(width)}.png`),
    });
    await page.evaluate(() =>
      window.dispatchEvent(new Event("fixture:finish-submit")),
    );
    await expect(
      page
        .locator("[tabindex='-1']", { hasText: "Submitted for review." })
        .last(),
    ).toBeFocused();
    if (info.project.name === "desktop" && (width === 320 || width === 1280))
      await capture(page, info, "sell-submitted", width);
    await expect(
      page.getByRole("heading", { name: "Your account is in review" }),
    ).toBeVisible();
    await page.goto(
      `${origin}/admin/accounts/${listing}?stage=ready&section=publication`,
    );
    const publish = page.getByRole("button", {
      name: "Publish account listing",
    });
    await publish.click();
    await expect(
      page.getByText("Finish the items marked To do."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Preview saved listing" }).click();
    await publish.click();
    await expect(page.getByText("Tick this box to continue.")).toBeVisible();
    await page
      .getByLabel(
        "I reviewed every public field and selected image, with permission to publish, and removed private information",
      )
      .check();
    await publish.click();
    // ACCOUNTS175: a fresh publication announces itself instead of the
    // "already live" note shown on later visits.
    await expect(page.locator(".listing-result")).toBeFocused();
    await expect(page.locator(".listing-result")).toContainText(
      "Published. Buyers can now find this account on the Mobile Legends Accounts page.",
    );
    await expect(page.getByText(/This account is live/)).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath("published.png"),
      fullPage: true,
    });
  });
}
test("progress states remain truthful and recoverable", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [stage, title] of [
    ["needs_information", "Update the requested details"],
    ["offered", "Review your sale proposal"],
    ["expired", "The proposal has expired"],
    ["expired_handover", "PLAYORA is preparing your listing"],
    ["returned", "PLAYORA is preparing your listing"],
    ["published", "Live in Accounts"],
    ["reserved", "A buyer is checking out"],
    ["sold", "Your account has sold"],
    ["unavailable", "Listing paused for this game"],
  ] as const) {
    await page.goto(`${origin}/sell/${id}?stage=${stage}`);
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`${stage}.png`),
      fullPage: true,
    });
  }
  await page.goto(`${origin}/sell/${id}?stage=error`);
  await expect(
    page.getByText(/We could not check the next step\./),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await page.goto(
    `${origin}/admin/accounts/${listing}?stage=incomplete&section=publication`,
  );
  await expect(
    page.getByRole("link", { name: "Complete listing details", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Complete listing details", exact: true })
    .click();
  await expect(page.getByLabel("Public account title")).toBeVisible();
});

test("every account sale section keeps heading order for seller and staff (round 31)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${origin}/sell/${id}?stage=accepted`);
  // The seller's and the staff record are one page each, without tabs.
  await expect(
    page.getByRole("heading", { name: "PLAYORA is preparing your listing" }),
  ).toBeVisible();
  await accessible(page);
  await page.goto(`${origin}/admin/submissions/${id}?stage=accepted`);
  await expect(
    page.getByRole("heading", { name: "Seller agreement" }).first(),
  ).toBeVisible();
  await accessible(page);
});
test("new listing and new submission return to an explicit next step", async ({
  page,
}) => {
  await page.goto(`${origin}/admin/submissions/${id}?stage=accepted`);
  await page
    .getByRole("button", { name: "Prepare listing", exact: true })
    .click();
  // The listing's own card links back to the seller agreement.
  await page.getByRole("link", { name: id.slice(0, 8), exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`/admin/submissions/${id}\\?section=agreement$`),
  );
  await page.goto(`${origin}/sell/new?stage=draft`);
  await page.getByRole("button", { name: /^Mobile Legends/ }).click();
  const dialog = page.getByRole("region", {
    name: "Sell your Mobile Legends account",
  });
  await dialog
    .getByLabel(/^Title for your listing/)
    .fill("New synthetic account");
  // MEDIA203: the required game question is answered before Continue.
  await dialog.getByLabel(/^Region/).fill("Europe");
  await dialog
    .getByRole("button", { name: "Save and add photos", exact: true })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/sell/new\\?slug=mobile-legends&draft=${id}&step=media$`),
  );
  await expect(
    dialog.getByRole("heading", { name: "Required uploads", exact: true }),
  ).toBeVisible();
  // R-081: /sell/new is a page with no Close; the saved draft is the
  // sale's record, where "Continue selling" resumes it.
  await expect(
    dialog.getByRole("button", { name: "Close form", exact: true }),
  ).toHaveCount(0);
  await page.goto(`${origin}/sell/${id}?stage=draft&section=details`);
  await expect(
    page.getByRole("link", { name: "Continue selling", exact: true }),
  ).toBeVisible();
});

for (const width of [320, 1280]) {
  test(`sell dialog requires a profile picture at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(
      `${origin}/sell/new?stage=draft_photos&slug=mobile-legends`,
    );
    const dialog = page.getByRole("region", {
      name: "Sell your Mobile Legends account",
    });
    await expect(dialog).toBeVisible();
    await dialog
      .getByLabel(/^Title for your listing/)
      .fill("Profile check account");
    // MEDIA203: the required game question is answered before Continue.
    await dialog.getByLabel(/^Region/).fill("Europe");
    await dialog
      .getByRole("button", { name: "Save and add photos", exact: true })
      .click();
    await expect(
      dialog.getByRole("heading", { name: "Required uploads", exact: true }),
    ).toBeVisible();
    await expect(
      dialog.locator(".media-slot-formats", { hasText: "Required" }),
    ).toHaveCount(2);
    for (const name of ["Profile screenshot", "Skins video"]) {
      const slot = dialog.getByRole("article", { name, exact: true });
      await expect(slot.locator(".media-slot-formats")).toHaveText(
        /^Required · /,
      );
      await expect(slot.locator(".media-slot-formats")).toBeVisible();
    }
    await dialog
      .getByRole("button", { name: "Review submission", exact: true })
      .click();
    const profile = dialog.getByLabel("Profile screenshot: Choose file");
    await expect(profile).toBeFocused();
    await expect(profile).toHaveAttribute("aria-invalid", "true");
    await expect(
      dialog.getByText("Add a profile picture.", { exact: true }),
    ).toBeVisible();
    // Narrow and short dialogs scroll as one sheet; the footer stays reachable.
    await dialog
      .getByRole("button", { name: "Back", exact: true })
      .scrollIntoViewIfNeeded();
    await expect(
      dialog.getByRole("button", { name: "Back", exact: true }),
    ).toBeInViewport();
    // R1-02 on the R-081 page: Back and the step's action share one row as
    // 44 px targets, the action wider at 320; there is no Close button.
    const back = await dialog
      .getByRole("button", { name: "Back", exact: true })
      .boundingBox();
    const next = await dialog
      .getByRole("button", { name: "Review submission", exact: true })
      .boundingBox();
    if (!back || !next) throw new Error("Missing step actions");
    const frame = JSON.stringify({ back, next });
    expect(back.width, frame).toBeGreaterThanOrEqual(44);
    expect(back.height, frame).toBeGreaterThanOrEqual(44);
    expect(next.height, frame).toBeGreaterThanOrEqual(44);
    // At 320 the two stack, Back first; from 390 they share a row.
    if (width === 320)
      expect(next.y, frame).toBeGreaterThanOrEqual(back.y + back.height);
    else expect(Math.abs(back.y - next.y), frame).toBeLessThan(2);
    await expect(
      dialog.getByRole("button", { name: "Close form" }),
    ).toHaveCount(0);
    // R1-14 / R1-02: "Draft saved" is centred beside the buttons when wide and
    // a small line above them at 320.
    const saved = dialog.locator(".sell-save-status");
    await expect(saved).toHaveText("Draft saved");
    const status = await saved.boundingBox();
    if (!status) throw new Error("Missing save status");
    if (width === 320)
      expect(status.y + status.height).toBeLessThanOrEqual(back.y + 1);
    else
      expect(
        Math.abs(status.y + status.height / 2 - (next.y + next.height / 2)),
      ).toBeLessThan(2);
    if (info.project.name === "desktop")
      await capture(page, info, "r1-02-profile-required", width);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`profile-required-${String(width)}.png`),
    });
    await dialog.getByRole("button", { name: "Back", exact: true }).click();
    await dialog.getByLabel(/^Title for your listing/).fill("Edited title");
    // R-081: unsaved edits on the page are protected by the browser's leave
    // prompt (beforeunload), in place of the dialog's close prompt.
    const prompted = new Promise<string>((resolve) => {
      page.once("dialog", (prompt) => {
        resolve(prompt.type());
        void prompt.dismiss();
      });
    });
    await page.close({ runBeforeUnload: true });
    expect(await prompted).toBe("beforeunload");
  });
}

for (const width of [320, 1280]) {
  test(`buy-first historical agreement at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/sell/${id}?stage=buy_first_destination`);
    await expect(
      page.getByRole("heading", {
        name: "Review your payout agreement",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("link", { name: "Review payout agreement", exact: true })
        .first(),
    ).toHaveAttribute("href", /\/sell\/.*\?section=payout$/);
    await page
      .getByRole("link", { name: "Review payout agreement", exact: true })
      .first()
      .click();
    await expect(
      page.getByLabel("Seller payout destination address"),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Payout record" }).click();
    await expect(
      page.getByText(/Staff review this historical obligation/),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("customer-destination.png"),
      fullPage: true,
    });
    await page.goto(
      `${origin}/admin/submissions/${id}?stage=buy_first_destination`,
    );
    await expect(
      page.getByRole("heading", {
        name: "Review the historical seller obligation",
        exact: true,
      }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath("admin-destination.png"),
      fullPage: true,
    });
    await page.goto(
      `${origin}/admin/accounts/${listing}?stage=buy_first_destination&section=publication`,
    );
    await expect(
      page.getByRole("link", {
        name: "Review historical seller obligation",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Publish account listing", exact: true })
      .click();
    await expect(
      page.getByText("Finish the items marked To do."),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath("publication-destination.png"),
      fullPage: true,
    });
    await page.goto(`${origin}/admin/submissions/${id}?stage=buy_first`);
    await expect(
      page.getByRole("heading", {
        name: "Seller payout is needed before publication",
        exact: true,
      }),
    ).toBeVisible();
  });
}

/* ------------------------------------------------------------------------ */
/* MEDIA202 round-2 evidence (DESIGN_REVIEW_ROUND1 B2, B3 and R1 recaptures). */

for (const width of [320, 1280] as const) {
  test(`sell start, step 1 layout and validation at ${String(width)}px`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "desktop widths");
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${origin}/sell/new?stage=draft`);
    await expect(
      page.getByRole("heading", { name: "Sell your account", level: 2 }),
    ).toBeVisible();
    await expect(page.getByText("Choose the game.")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Mobile Legends/ }),
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await capture(page, info, "sell-games", width, { fullPage: true });

    // ?slug= opens the dialog for that game on step 1.
    await page.goto(`${origin}/sell/new?stage=draft&slug=mobile-legends`);
    const dialog = page.getByRole("region", {
      name: "Sell your Mobile Legends account",
    });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: "Account details", exact: true }),
    ).toBeVisible();
    // R2-08: on open, focus is on the step heading, not on Close.
    await expect(
      dialog.getByRole("heading", { name: "Account details", exact: true }),
    ).toBeFocused();
    await expect(
      dialog.getByRole("button", { name: "Close form" }),
    ).toHaveCount(0);
    await capture(page, info, "sell-slug-open", width);
    if (width === 1280) await capture(page, info, "r2-08-initial-focus", width);

    // R1-09: "Selling help" is a disclosure with its marker.
    const help = dialog.locator(".disclosure.sell-help > .disclosure-trigger");
    await expect(help).toHaveText("Selling help");
    await expect(help.locator(":scope > .icon")).toBeVisible();
    // R1-14: the form's buttons start at the fields' left edge.
    const field = await dialog
      .getByLabel(/^Title for your listing/)
      .boundingBox();
    const back = await dialog
      .getByRole("button", { name: "Back", exact: true })
      .boundingBox();
    if (!field || !back) throw new Error("Missing step 1 layout");
    expect(Math.abs(back.x - field.x)).toBeLessThan(2);
    if (width === 1280) {
      await captureOf(help, info, "r1-09-selling-help-marker", width);
      await capture(page, info, "r1-14-step1-spacing-footer", width);
    }

    if (width === 1280) {
      // FORMS172: two questions side by side share one top edge.
      await page.goto(
        `${origin}/sell/new?stage=draft&slug=mobile-legends&total=1`,
      );
      const [region, total] = await Promise.all([
        dialog.getByLabel(/^Region/).boundingBox(),
        dialog.getByLabel(/^Total skins/).boundingBox(),
      ]);
      if (!region || !total) throw new Error("Missing paired questions");
      expect(Math.abs(region.y - total.y)).toBeLessThan(2);
      expect(total.x).toBeGreaterThan(region.x + region.width);
      await page.goto(`${origin}/sell/new?stage=draft&slug=mobile-legends`);
    }

    // Validation: summary plus focus on the first invalid field.
    await dialog.getByLabel(/^Title for your listing/).fill("");
    await dialog.getByLabel(/^Region/).fill("");
    await dialog
      .getByRole("button", { name: "Save and add photos", exact: true })
      .click();
    const title = dialog.getByLabel(/^Title for your listing/);
    // The game's own questions come first, so the first gap is Region.
    await expect(dialog.getByLabel(/^Region/)).toBeFocused();
    await expect(title).toHaveAttribute("aria-invalid", "true");
    await expect(
      dialog.getByText("Enter an account title of 1–120 characters.").first(),
    ).toBeVisible();
    await expect(page).toHaveURL(/slug=mobile-legends$/);
    await accessible(page);
    await capture(page, info, "sell-step1-errors", width);
  });

  test(`sell dialog uncertain creation and its close prompt at ${String(width)}px`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "desktop widths");
    await page.setViewportSize({ width, height: 800 });
    await page.goto(
      `${origin}/sell/new?stage=draft&slug=mobile-legends&create=fail`,
    );
    const dialog = page.getByRole("region", {
      name: "Sell your Mobile Legends account",
    });
    await dialog
      .getByLabel(/^Title for your listing/)
      .fill("Uncertain account");
    // MEDIA203: the required game question is answered before Continue.
    await dialog.getByLabel(/^Region/).fill("Europe");
    await dialog
      .getByRole("button", { name: "Save and add photos", exact: true })
      .click();
    await expect(
      dialog.getByRole("button", {
        name: "Check the same submission request",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      dialog.getByText(
        /We couldn’t confirm your submission was saved\. Keep this page open/,
      ),
    ).toBeVisible();
    await capture(page, info, "sell-creation-uncertain", width);
    // R-081: while the submission is unconfirmed, leaving the page asks
    // first (beforeunload), in place of the dialog's close prompt.
    const prompted = new Promise<string>((resolve) => {
      page.once("dialog", (prompt) => {
        resolve(prompt.type());
        void prompt.dismiss();
      });
    });
    await page.close({ runBeforeUnload: true });
    expect(await prompted).toBe("beforeunload");
  });

  test(`sell dialog at 200% text size at ${String(width)}px`, async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== "desktop" || width !== 1280,
      "one 200 % text run at 1280",
    );
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${origin}/sell/new?stage=draft&slug=mobile-legends`);
    const dialog = page.getByRole("region", {
      name: "Sell your Mobile Legends account",
    });
    await expect(dialog).toBeVisible();
    // Text zoom, not page zoom: the root font size doubles (as the browser
    // "font size" setting / WCAG 1.4.4 resize text does), so every rem/em
    // size grows while the CSS viewport stays 1280 px wide.
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    // R-081: on the page the footer follows the form (it is not a sticky
    // dialog footer), so the step's action is reached by scrolling.
    const footer = dialog.locator(".sell-footer");
    const save = footer.getByRole("button", {
      name: "Save and add photos",
      exact: true,
    });
    await save.scrollIntoViewIfNeeded();
    await expect(save).toBeInViewport();
    expect(await noOverflow(page)).toBe(true);
    await capture(page, info, "sell-zoom200-step1", width);
    await dialog
      .getByLabel(/^Title for your listing/)
      .fill("Large text account");
    // MEDIA203: the required game question is answered before Continue.
    await dialog.getByLabel(/^Region/).fill("Europe");
    await footer
      .getByRole("button", { name: "Save and add photos", exact: true })
      .click();
    await expect(
      dialog.getByRole("heading", { name: "Required uploads", exact: true }),
    ).toBeFocused();
    await footer
      .getByRole("button", { name: "Back", exact: true })
      .scrollIntoViewIfNeeded();
    await expect(
      footer.getByRole("button", { name: "Back", exact: true }),
    ).toBeInViewport();
    await expect(
      dialog.getByRole("button", { name: "Close form" }),
    ).toHaveCount(0);
    expect(await noOverflow(page)).toBe(true);
    await capture(page, info, "sell-zoom200-step2", width);
    // R2-02: at 200 % text, Back and Continue keep one-line labels on one row.
    const back = footer.getByRole("button", { name: "Back", exact: true });
    const next = footer.getByRole("button", {
      name: "Review submission",
      exact: true,
    });
    for (const button of [back, next])
      expect(
        await button.evaluate((element) => {
          // The words only; the busy ring's box has its own height.
          const words = document
            .createTreeWalker(element, NodeFilter.SHOW_TEXT)
            .nextNode();
          if (!words) return 0;
          const range = document.createRange();
          range.selectNodeContents(words);
          return new Set(
            [...range.getClientRects()]
              .filter((rect) => rect.width > 0)
              .map((rect) => Math.round(rect.top)),
          ).size;
        }),
      ).toBe(1);
    const [backBox, nextBox] = await Promise.all([
      back.boundingBox(),
      next.boundingBox(),
    ]);
    if (!backBox || !nextBox) throw new Error("Missing footer actions");
    expect(Math.abs(backBox.y - nextBox.y)).toBeLessThan(2);
    await captureOf(footer, info, "r2-02-footer-zoom200", width);
  });

  test(`sale record details, reopening and session change at ${String(width)}px`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "desktop widths");
    await page.setViewportSize({ width, height: 800 });
    // Draft: read-only summary, no authority line (R1-13), Continue selling.
    await page.goto(`${origin}/sell/${id}?stage=draft&section=details`);
    await expect(
      page.getByRole("link", { name: "Continue selling", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Authority has not been declared."),
    ).toHaveCount(0);
    // R2-09: empty read-only slots are compact dashed "Not provided" cards.
    const ownMedia = page.getByRole("region", { name: "Photos & video" });
    const empty = ownMedia.getByRole("article", {
      name: "All seasons match & win rate",
    });
    await expect(empty).toHaveClass(/sell-media-empty/);
    await expect(empty).toContainText("Not provided");
    await expect(empty.locator(".media-slot-preview")).toHaveCount(0);
    await capture(page, info, "sell-details-draft", width, { fullPage: true });
    if (width === 1280)
      await captureOf(ownMedia, info, "r2-09-seller-empty-slots", width);
    if (width === 1280)
      await capture(page, info, "r1-13-draft-summary-no-authority", width, {
        fullPage: true,
      });

    // R1-15: a complete draft reopens on Review…
    const resume = page.getByRole("link", {
      name: "Continue selling",
      exact: true,
    });
    await resume.click();
    const dialog = page.getByRole("region", {
      name: "Sell your Mobile Legends account",
    });
    await expect(
      dialog.getByRole("heading", { name: "Review", exact: true }),
    ).toBeVisible();
    await capture(page, info, "r1-15-draft-reopens-on-review", width);
    // …and one without a Profile picture reopens on Photos & video.
    await page.goto(`${origin}/sell/${id}?stage=draft_photos&section=details`);
    await resume.click();
    await expect(
      dialog.getByRole("heading", { name: "Required uploads", exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByLabel("Profile screenshot: Choose file"),
    ).toBeAttached();
    await capture(page, info, "r1-15-draft-reopens-on-media", width);

    // The session changes while the form is open: it closes and the
    // recovery panel shows; the server draft is untouched.
    await page.evaluate(() => {
      window.dispatchEvent(
        new CustomEvent("boosterplus:session-changed", {
          detail: { portal: "customer" },
        }),
      );
    });
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByText(
        "Access changed. Private details and unsent drafts have been cleared.",
      ),
    ).toBeVisible();
    // The sale's own page recovers the same way.
    await page.goto(`${origin}/sell/${id}?stage=draft&section=details`);
    await expect(resume).toBeVisible();
    await page.evaluate(() => {
      window.dispatchEvent(
        new CustomEvent("boosterplus:session-changed", {
          detail: { portal: "customer" },
        }),
      );
    });
    // R2-07: Sign in comes first, as a button; the actions stack on a phone
    // and stand in one row on a wide screen.
    const signIn = page.getByRole("link", {
      name: "Sign in to this workspace",
    });
    const check = page.getByRole("button", { name: "Check submission access" });
    const back = page.getByRole("link", { name: "Return to submissions" });
    await expect(check).toBeVisible();
    await expect(signIn).toHaveClass(/btn/);
    const [first, second, third] = await Promise.all([
      signIn.boundingBox(),
      check.boundingBox(),
      back.boundingBox(),
    ]);
    if (!first || !second || !third) throw new Error("Missing actions");
    if (width < 768) {
      expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
      expect(third.y).toBeGreaterThanOrEqual(second.y + second.height);
      expect(Math.abs(first.x - second.x)).toBeLessThan(2);
    } else {
      expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);
      expect(third.x).toBeGreaterThanOrEqual(second.x + second.width);
    }
    await accessible(page);
    await capture(page, info, "sell-session-changed", width);
    if (width === 320)
      await capture(page, info, "r2-07-session-changed", width);

    // Submitted: read-only seller media, authority line shown.
    await page.goto(`${origin}/sell/${id}?stage=submitted&section=details`);
    const media = page.getByRole("region", { name: "Photos & video" });
    await expect(
      media.getByRole("article", { name: "Profile screenshot" }),
    ).toBeVisible();
    await expect(media.getByRole("button")).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Continue selling" }),
    ).toHaveCount(0);
    await expect(
      page.getByText("Authority has not been declared."),
    ).toBeVisible();
    await capture(page, info, "sell-details-submitted", width, {
      fullPage: true,
    });
  });
}

for (const width of [390, 1280] as const)
  test(`admin seller media and listing media in their record shells at ${String(width)}px`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "desktop widths");
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    // B3: Seller media inside the real submission record shell.
    await page.goto(
      `${origin}/admin/submissions/${id}?stage=submitted&media=full&section=details`,
    );
    const seller = page.getByRole("region", { name: "Seller media" });
    await expect(seller.locator(".seller-tile")).toHaveCount(4);
    await expect(
      seller.locator(".disclosure.sell-replaced > .disclosure-trigger"),
    ).toHaveText("Replaced files (2)");
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await capture(page, info, "admin-submission-seller-media", width, {
      fullPage: true,
    });

    // Listing media inside the inventory editor shell (seller listing).
    await page.goto(
      `${origin}/admin/accounts/${listing}?stage=listing&media=full&section=images`,
    );
    await expect(
      page.getByRole("heading", { name: "Pictures", exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("Replace Card picture")).toBeAttached();
    await expect(
      page.locator("ol.listing-media-pictures > li[data-picture-id]"),
    ).toHaveCount(4);
    await expect(
      page.locator(".disclosure.listing-originals > .disclosure-trigger"),
    ).toHaveText("Seller originals (4)");
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await capture(page, info, "admin-listing-media-seller", width, {
      fullPage: true,
    });

    // Card preview built from the card picture.
    await page.goto(
      `${origin}/admin/accounts/${listing}?stage=listing&media=full&section=publication`,
    );
    await page.getByRole("button", { name: "Preview saved listing" }).click();
    const preview = page.getByRole("region", {
      name: "Private staff listing preview",
    });
    await expect(preview.locator(".account-video-chip")).toHaveText("Video");
    await captureOf(preview, info, "admin-listing-card-preview-seller", width);

    // Publication readiness blocker: no card picture yet.
    await page.goto(
      `${origin}/admin/accounts/${listing}?stage=listing&media=blocked&section=publication`,
    );
    const blocker = page.getByRole("link", {
      name: "Add a card picture and listing media",
      exact: true,
    });
    await expect(blocker).toBeVisible();
    await page.getByRole("button", { name: "Publish account listing" }).click();
    await expect(
      page.getByText("Finish the items marked To do."),
    ).toBeVisible();
    await capture(page, info, "admin-listing-readiness-blocked-seller", width, {
      fullPage: true,
    });
    await blocker.click();
    await expect(page).toHaveURL(/section=images$/);
  });

test("required upload buttons contain their label at 200% text on 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto(
    `${origin}/sell/new?stage=draft_photos&slug=mobile-legends&draft=${id}&step=media`,
  );
  const dialog = page.getByRole("region", {
    name: "Sell your Mobile Legends account",
  });
  await expect(
    dialog.getByRole("heading", { name: "Required uploads", exact: true }),
  ).toBeVisible();
  const targets = dialog
    .locator(".media-slot[data-panel]", { hasText: "Required · " })
    .locator(".btn.media-slot-choose");
  await expect(targets).toHaveCount(2);
  // Enlarge computed text only; retain the actual 320px viewport and box widths.
  await page.evaluate(() => {
    const elements = [
      ...document.body.querySelectorAll<HTMLElement>("*"),
    ].filter((element) => !(element instanceof SVGElement));
    const sizes = elements.map((element) => ({
      element,
      font: parseFloat(getComputedStyle(element).fontSize),
      line: getComputedStyle(element).lineHeight,
    }));
    for (const { element, font, line } of sizes) {
      element.style.fontSize = `${String(font * 2)}px`;
      if (line !== "normal")
        element.style.lineHeight = `${String(parseFloat(line) * 2)}px`;
    }
  });
  for (const target of await targets.all()) {
    await target.scrollIntoViewIfNeeded();
    const inside = await target.evaluate((element) => {
      const outer = element.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(element);
      const panel = element.closest(".media-slot")?.getBoundingClientRect();
      return (
        !!panel &&
        outer.left >= panel.left &&
        outer.right <= panel.right &&
        [...range.getClientRects()].every(
          (text) =>
            text.top >= outer.top &&
            text.bottom <= outer.bottom &&
            text.left >= outer.left &&
            text.right <= outer.right,
        )
      );
    });
    expect(inside).toBe(true);
    const wordsStayWhole = await target.evaluate((element) => {
      const node = element.firstChild;
      if (!node || node.nodeType !== Node.TEXT_NODE) return false;
      return [...(node.textContent ?? "").matchAll(/\S+/g)].every((word) => {
        const range = document.createRange();
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        return (
          new Set(
            [...range.getClientRects()]
              .filter((rect) => rect.width > 0)
              .map((rect) => Math.round(rect.top)),
          ).size === 1
        );
      });
    });
    expect(wordsStayWhole).toBe(true);
  }
  const actions = dialog.locator(".sell-actions");
  const back = actions.getByRole("button", { name: "Back", exact: true });
  const primary = actions.getByRole("button", {
    name: "Review submission",
    exact: true,
  });
  await primary.scrollIntoViewIfNeeded();
  const [backBox, primaryBox, rowBox] = await Promise.all([
    back.boundingBox(),
    primary.boundingBox(),
    actions.boundingBox(),
  ]);
  if (!backBox || !primaryBox || !rowBox)
    throw new Error("Missing seller actions");
  expect(primaryBox.y).toBeGreaterThanOrEqual(backBox.y + backBox.height);
  expect(Math.abs(primaryBox.width - rowBox.width)).toBeLessThan(1);
  const wordsStayWhole = await primary.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      for (const word of (node.textContent ?? "").matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        if (
          new Set(
            [...range.getClientRects()]
              .filter((rect) => rect.width > 0)
              .map((rect) => Math.round(rect.top)),
          ).size !== 1
        )
          return false;
      }
    }
    return true;
  });
  expect(wordsStayWhole).toBe(true);
  expect(await noOverflow(page)).toBe(true);
});

for (const width of [320, 390, 1440])
  test(`seller actions stay together at normal text on ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(
      `${origin}/sell/new?stage=draft_photos&slug=mobile-legends&draft=${id}&step=media`,
    );
    const actions = page
      .getByRole("region", { name: "Sell your Mobile Legends account" })
      .locator(".sell-actions");
    const back = actions.getByRole("button", { name: "Back", exact: true });
    const primary = actions.getByRole("button", {
      name: "Review submission",
      exact: true,
    });
    await expect(primary).toBeVisible();
    const [backBox, primaryBox] = await Promise.all([
      back.boundingBox(),
      primary.boundingBox(),
    ]);
    if (!backBox || !primaryBox) throw new Error("Missing seller actions");
    // At 320 the two stack, Back first; from 390 they share a row.
    if (width === 320)
      expect(primaryBox.y).toBeGreaterThanOrEqual(backBox.y + backBox.height);
    else expect(Math.abs(primaryBox.y - backBox.y)).toBeLessThan(1);
    expect(await noOverflow(page)).toBe(true);
  });
