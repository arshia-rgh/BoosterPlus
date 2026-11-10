import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

let server: ViteDevServer;
let origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    root: fileURLToPath(new URL("../fixtures/readability", import.meta.url)),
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
    throw new Error("Missing preview address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

for (const width of [320, 768, 1440]) {
  test(`package facts, field alignment and FAQ spacing at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(`${origin}/games/mobile-legends/packages/epic_to_legend`);
    const facts = page.getByRole("region", {
      name: "Included in this package",
    });
    await expect(facts).toContainText("Epic");
    await expect(facts.locator("dt")).not.toHaveCount(0);
    expect(
      await facts
        .locator("dd")
        .evaluateAll((nodes) =>
          nodes.every((node) => getComputedStyle(node).marginLeft === "0px"),
        ),
    ).toBe(true);
    const region = page.getByLabel("Region (required)", { exact: true });
    const serverInput = page.getByLabel(/Server.*\(required\)/);
    if (width >= 768) {
      const a = await region.boundingBox(),
        b = await serverInput.boundingBox();
      expect(a).not.toBeNull();
      expect(b).not.toBeNull();
      expect(Math.abs((a?.y ?? 0) - (b?.y ?? 0))).toBeLessThan(2);
    }
    await page.getByRole("button", { name: "Review package" }).click();
    await expect(region).toBeFocused();
    await expect(region).toHaveAttribute("aria-invalid", "true");
    const faq = page.locator(".game-faq details").first();
    const summary = faq.locator("summary");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(faq).toHaveAttribute("open", "");
    const bounds = await faq.boundingBox(),
      answer = await faq.locator(".game-faq-answer p").boundingBox();
    expect((answer?.x ?? 0) - (bounds?.x ?? 0)).toBeGreaterThan(16);
    expect(
      (bounds?.y ?? 0) +
        (bounds?.height ?? 0) -
        (answer?.y ?? 0) -
        (answer?.height ?? 0),
    ).toBeGreaterThan(16);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath("package-faq.png"),
      fullPage: true,
    });
  });
}

for (const width of [1440, 390]) {
  test(`form fields and filter actions stay aligned at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/forms`);
    // FORMS172: labels sit directly above their controls in identity forms.
    const label = await page
      .locator("label", { hasText: /^Region \(optional\)$/ })
      .boundingBox();
    const region = await page
      .getByLabel("Region (optional)", { exact: true })
      .boundingBox();
    expect(label && region).toBeTruthy();
    expect(
      (region?.y ?? 0) - (label?.y ?? 0) - (label?.height ?? 0),
    ).toBeLessThanOrEqual(10);
    for (const name of ["Display name"]) {
      const text = await page
        .locator("label", { hasText: new RegExp(`^${name}$`) })
        .boundingBox();
      const input = await page.getByLabel(name, { exact: true }).boundingBox();
      expect(
        (input?.y ?? 0) - (text?.y ?? 0) - (text?.height ?? 0),
      ).toBeLessThanOrEqual(10);
    }
    // Refresh actions outside forms keep the secondary treatment.
    const refresh = page.getByRole("button", {
      name: "Refresh privacy requests",
    });
    expect((await refresh.boundingBox())?.height ?? 0).toBeLessThan(46);
    expect(
      await refresh.evaluate((node) => getComputedStyle(node).backgroundColor),
    ).toBe("rgba(0, 0, 0, 0)");
    // Existing multi-field filters retain their stacked action row. The
    // customer order search (LISTS232) shares one row with Search and Filters
    // on wide screens and puts both buttons on one row under it on phones.
    const bars = [
      ["Customer ID", ["Apply filters", "Clear filters"]],
      ["Search game or full order ID", ["Search", "Filters"]],
    ] as const;
    for (const [first, buttons] of bars) {
      const field = await page.getByLabel(first, { exact: true }).boundingBox();
      // The fixture page holds other searches too; the order buttons live in its filter bar.
      const scope =
        first === "Search game or full order ID"
          ? page.locator(".orders-workspace-list .list-filter-toolbar")
          : page.locator("body");
      const boxes = await Promise.all(
        buttons.map((name) =>
          scope.getByRole("button", { name, exact: true }).boundingBox(),
        ),
      );
      expect(field).toBeTruthy();
      if (first === "Search game or full order ID") {
        for (const button of boxes) {
          expect(button).toBeTruthy();
          if (width >= 640) {
            expect(button?.x ?? 0).toBeGreaterThanOrEqual(
              (field?.x ?? 0) + (field?.width ?? 0),
            );
            expect(
              Math.abs(
                (button?.y ?? 0) +
                  (button?.height ?? 0) -
                  ((field?.y ?? 0) + (field?.height ?? 0)),
              ),
            ).toBeLessThan(3);
          } else {
            expect(button?.y ?? 0).toBeGreaterThanOrEqual(
              (field?.y ?? 0) + (field?.height ?? 0),
            );
          }
        }
        const [search, filters] = boxes;
        expect(Math.abs((search?.y ?? 0) - (filters?.y ?? 0))).toBeLessThan(2);
        continue;
      } else {
        expect(Math.abs((boxes[0]?.x ?? 0) - (field?.x ?? 0))).toBeLessThan(2);
        for (const box of boxes)
          expect(box?.y ?? 0).toBeGreaterThanOrEqual(
            (field?.y ?? 0) + (field?.height ?? 0),
          );
      }
      const [a, b] = boxes;
      if (a && b && width >= 640)
        expect(Math.abs(a.y + a.height - b.y - b.height)).toBeLessThan(2);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

test("forms keep guidance and focus during validation and protected editing", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/forms`);
  await page
    .getByRole("button", { name: "Start conversation", exact: true })
    .click();
  await expect(
    page.getByLabel("Conversation subject", { exact: true }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Submit review for moderation" })
    .click();
  const rating = page.getByLabel("Purchase rating", { exact: true });
  await expect(rating).toBeFocused();
  const reviewWidth = await page.locator("#purchase-review").boundingBox();
  const ratingWidth = await rating.boundingBox();
  expect((ratingWidth?.width ?? 0) / (reviewWidth?.width ?? 1)).toBeGreaterThan(
    0.8,
  );
  await page.getByRole("button", { name: "Complete form" }).click();
  await page.getByRole("button", { name: "Send response" }).click();
  const edit = page.getByRole("button", { name: "Edit Access notes" });
  await expect(edit).toBeFocused();
  await expect(edit).toHaveAccessibleDescription(
    /Encrypted; never shown in message previews.*Complete this field/,
  );
  await edit.click();
  const notes = page.getByRole("textbox", {
    name: /Access notes \(required\)/,
  });
  await expect(notes).toBeFocused();
  await notes.fill("Synthetic multiline\nresponse");
  await page.getByRole("button", { name: "Hide Access notes" }).click();
  await expect(notes).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("protected-form.png"),
    fullPage: true,
  });
});

test("account descriptions and complete terms remain readable at enlarged text", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    `${origin}/games/mobile-legends/accounts/00000000-0000-4000-8000-000000000166`,
  );
  await expect(
    page.getByRole("heading", { name: /Mythic account/ }),
  ).toBeVisible();
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  const skins = page.getByRole("region", { name: "Skin collection" });
  const category = skins.locator("details details > summary").first();
  await expect(category).toBeHidden();
  await skins.locator(":scope > details > summary").focus();
  await page.keyboard.press("Enter");
  await expect(category).toBeVisible();
  await category.click();
  await expect(skins.getByText("Aldous", { exact: true })).toBeVisible();
  await page.getByText("Sale agreement", { exact: true }).click();
  await expect(page.locator(".account-conditions")).toContainText(
    "Synthetic sale terms.",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("account-zoom.png"),
    fullPage: true,
  });
});

for (const viewport of [
  { width: 320, height: 800 },
  { width: 1024, height: 600 },
]) {
  test(`SIMPLE234 enlarged purchase review stays reachable at ${String(viewport.width)} by ${String(viewport.height)}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto(
      `${origin}/games/mobile-legends/accounts/00000000-0000-4000-8000-000000000166`,
    );
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    await page.getByRole("button", { name: "Review purchase" }).click();
    const review = page.getByRole("dialog", { name: "Review your order" });
    const heading = review.getByRole("heading", { name: "Review your order" });
    await expect(heading).toBeFocused();

    // Enlarged header and consent content must not consume all the body's
    // height. The complete review participates in the dialog's scroll area.
    expect(
      await review.evaluate((node) => node.scrollHeight > node.clientHeight),
    ).toBe(true);
    expect(
      await review
        .locator(".form-dialog-body, .form-dialog-foot")
        .evaluateAll((nodes) =>
          nodes.every((node) => node.scrollHeight <= node.clientHeight + 1),
        ),
    ).toBe(true);
    const delivery = review.getByRole("heading", {
      name: "Delivery & inspection",
    });
    await delivery.scrollIntoViewIfNeeded();
    await expect(delivery).toBeInViewport();
    const agreement = review.getByText("Sale agreement", { exact: true });
    await agreement.focus();
    await page.keyboard.press("Enter");
    await expect(
      review
        .locator(".payment-policy")
        .filter({ hasText: "Synthetic sale terms." }),
    ).toBeVisible();
    await review.getByText("Ownership transfer", { exact: true }).focus();
    await expect(
      review.getByText("Ownership transfer", { exact: true }),
    ).toBeInViewport();

    const reserve = review.getByRole("button", {
      name: "Reserve and continue to payment",
    });
    await reserve.scrollIntoViewIfNeeded();
    await expect(reserve).toBeInViewport();
    await reserve.click();
    const consent = review.getByRole("checkbox");
    await expect(consent).toBeFocused();
    await expect(consent).toHaveAttribute("aria-invalid", "true");
    await expect(consent).toBeInViewport();
    await heading.scrollIntoViewIfNeeded();
    await expect(
      review.getByRole("button", { name: "Close form" }),
    ).toBeInViewport();
    expect(
      await review.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
    ).toBe(true);
  });
}

for (const width of [320, 768, 1440]) {
  test(`FORMS217 account purchase requires fresh consent after a sale expires at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      `${origin}/games/mobile-legends/accounts/00000000-0000-4000-8000-000000000166?discount=expires${width === 320 ? "&retry=1" : ""}`,
    );
    await page.getByRole("button", { name: "Review purchase" }).click();
    const review = page.getByRole("dialog", {
      name: "Review your order",
    });
    const consent = review.getByRole("checkbox");
    const reserve = review.getByRole("button", {
      name: "Reserve and continue to payment",
    });
    const breakdown = review.getByLabel("Account price breakdown");
    // The footer alone states the total; the breakdown stops at its parts.
    await expect(breakdown.getByText("Total to pay")).toBeHidden();
    await expect(review.locator(".purchase-review-total")).toContainText(
      "94.50",
    );
    await expect(reserve).toBeEnabled();
    await reserve.click();
    await expect(consent).toBeFocused();
    await expect(consent).toHaveAttribute("aria-invalid", "true");
    await consent.check();
    await expect(reserve).toBeEnabled();
    await page.screenshot({
      path: info.outputPath("account-reviewed-sale.png"),
      fullPage: true,
    });
    await reserve.click();
    if (width === 320) {
      const retry = page.getByRole("button", { name: "Try account again" });
      await expect(retry).toBeVisible();
      await expect(reserve).toHaveCount(0);
      await retry.click();
    } else {
      await expect(review.getByRole("alert")).toContainText(
        "We couldn’t reserve this account with the details you reviewed.",
      );
    }
    await expect(review.locator(".purchase-review-total")).not.toContainText(
      "94.50",
    );
    await expect(review.locator(".purchase-review-total")).toContainText(
      "105.00",
    );
    await expect(consent).not.toBeChecked();
    await expect(reserve).toBeEnabled();
    await reserve.click();
    await expect(consent).toBeFocused();
    await expect(consent).toHaveAttribute("aria-invalid", "true");
    await consent.check();
    await expect(review.getByRole("alert")).toHaveCount(0);
    await expect(reserve).toBeEnabled();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("account-reviewed-expired.png"),
      fullPage: true,
    });
  });
}
