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
    // Own dependency cache per spec and worker: a shared optimizer would
    // reload other specs' pages mid-test.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-readability-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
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
      name: "What’s included",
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
    // Card #560: the delivery details open in a dialog from "Continue".
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "Your delivery details" }),
    ).toBeVisible();
    // The delivery group asks "Where you play" (region and server in one
    // choice) beside "Your timezone".
    const region = page.getByLabel("Where you play (required)", {
      exact: true,
    });
    const serverInput = page.getByLabel("Your timezone (required)", {
      exact: true,
    });
    // The group is one column at every width: its fields share one left
    // edge and stack in order.
    {
      const a = await region.boundingBox(),
        b = await serverInput.boundingBox();
      expect(a).not.toBeNull();
      expect(b).not.toBeNull();
      expect(Math.abs((a?.x ?? 0) - (b?.x ?? 0))).toBeLessThan(2);
      expect(b?.y ?? 0).toBeGreaterThan((a?.y ?? 0) + (a?.height ?? 0));
    }
    await page.getByRole("button", { name: "Review order" }).click();
    await expect(region).toBeFocused();
    await expect(region).toHaveAttribute("aria-invalid", "true");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath("package-details.png"),
      fullPage: true,
    });
    // Card #560: a package page has no FAQ (canvas Package); the game's FAQ
    // is on the hub and the boosting list.
    await expect(page.locator(".game-faq")).toHaveCount(0);
    await page.goto(`${origin}/games/mobile-legends`);
    const faq = page.locator(".game-faq-item").first();
    const summary = faq.locator(".game-faq-trigger");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(summary).toHaveAttribute("aria-expanded", "true");
    // FAQ items are frameless in a divided list (DESIGN §6): the answer
    // starts on the question's text edge, never flush against a frame, and
    // keeps space above the next divider.
    const question = await faq.locator(".game-faq-trigger bdi").boundingBox(),
      answer = await faq.locator('[role="region"] p').boundingBox(),
      divider = await page.locator(".game-faq-item").nth(1).boundingBox();
    expect(question).not.toBeNull();
    expect(answer).not.toBeNull();
    expect(divider).not.toBeNull();
    expect(
      Math.abs((answer?.x ?? 0) - (question?.x ?? -99)),
    ).toBeLessThanOrEqual(1);
    expect(
      (divider?.y ?? 0) - (answer?.y ?? 0) - (answer?.height ?? 0),
    ).toBeGreaterThanOrEqual(16);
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
    // R-013: no Refresh controls; lists re-read when the visitor returns.
    await expect(
      page.getByRole("button", { name: "Refresh privacy requests" }),
    ).toHaveCount(0);
    // Actions outside forms keep the secondary treatment ("Complete form"
    // on the protected-response card): a --surface-1 fill (DESIGN §6.1).
    const refresh = page.getByRole("button", { name: "Complete form" });
    expect((await refresh.boundingBox())?.height ?? 0).toBeLessThan(46);
    expect(
      await refresh.evaluate((node) => getComputedStyle(node).backgroundColor),
    ).toBe("rgb(12, 26, 21)");
    // ListFilters (§6.9) share one row with Search and Filters on wide
    // screens and put both buttons on one row under the field on phones. The
    // fixture's account-ID filter stands in for every bar that uses them.
    const customer = page.getByLabel("Customer ID", { exact: true });
    const bar = page.locator(".list-filter-toolbar", { has: customer });
    const field = await customer.boundingBox();
    const boxes = await Promise.all(
      ["Search", "Filters"].map((name) =>
        bar.getByRole("button", { name, exact: true }).boundingBox(),
      ),
    );
    // The Orders filters (card #566, §6.9): the search field, then the status
    // select, on one row on wide screens and stacked on phones. The Search
    // button shows only on keyboard focus, but it must stay.
    const orders = page.getByRole("search", { name: "Filter orders" });
    await expect(
      orders.getByRole("button", { name: "Search", exact: true }),
    ).toHaveCount(1);
    const search = await orders
      .getByLabel("Search game or full order ID", { exact: true })
      .boundingBox();
    const status = await orders
      .getByLabel("Order status", { exact: true })
      .boundingBox();
    for (const [first, controls] of [
      [field, boxes],
      [search, [status]],
    ] as const) {
      expect(first).toBeTruthy();
      for (const control of controls) {
        expect(control).toBeTruthy();
        if (width >= 640) {
          expect(control?.x ?? 0).toBeGreaterThanOrEqual(
            (first?.x ?? 0) + (first?.width ?? 0),
          );
          expect(
            Math.abs(
              (control?.y ?? 0) +
                (control?.height ?? 0) -
                ((first?.y ?? 0) + (first?.height ?? 0)),
            ),
          ).toBeLessThan(3);
        } else {
          expect(control?.y ?? 0).toBeGreaterThanOrEqual(
            (first?.y ?? 0) + (first?.height ?? 0),
          );
        }
      }
    }
    const [submit, filters] = boxes;
    expect(Math.abs((submit?.y ?? 0) - (filters?.y ?? 0))).toBeLessThan(2);
    // Stacked fields share both edges.
    if (width < 640) {
      expect(Math.abs((search?.x ?? 0) - (status?.x ?? -9))).toBeLessThan(2);
      expect(
        Math.abs((search?.width ?? 0) - (status?.width ?? -9)),
      ).toBeLessThan(2);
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
  await page.getByRole("button", { name: "Submit review" }).click();
  // The five stars (ReviewDetail board): the first takes focus, each is a
  // full touch target.
  const star = page.getByRole("radio", { name: "1 star", exact: true });
  await expect(star).toBeFocused();
  const target = await page
    .locator(".review-rating > label")
    .first()
    .boundingBox();
  expect(target?.width).toBeGreaterThanOrEqual(44);
  expect(target?.height).toBeGreaterThanOrEqual(44);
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
  const skins = page.locator("section.account-skin-collection");
  const category = skins
    .locator(".disclosure .disclosure > .disclosure-trigger")
    .first();
  await expect(category).toBeHidden();
  await skins
    .locator(":scope .disclosure-heading > .disclosure-trigger")
    .focus();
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
  { width: 320, height: 450 },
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
    await page
      .getByRole("button", { name: "Continue", exact: true })
      .first()
      .click();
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
    // D8: below 768 the header scrolls away with the body and only the pay
    // footer stays, so the body always has at least half the viewport.
    if (viewport.width < 768) {
      const space = await review.evaluate((node) => {
        const foot = node.querySelector(".form-dialog-foot");
        const head = node.querySelector(".form-dialog-head");
        if (!foot || !head) throw new Error("Missing review parts");
        return {
          foot: getComputedStyle(foot).position,
          head: getComputedStyle(head).position,
          body: innerHeight - foot.getBoundingClientRect().height,
          half: innerHeight / 2,
        };
      });
      expect(space.head).not.toBe("sticky");
      if (viewport.height < 600) {
        // D16: below 600 px tall the footer scrolls with the sheet too.
        expect(space.foot).toBe("static");
      } else {
        expect(space.foot).toBe("sticky");
        expect(space.body).toBeGreaterThanOrEqual(space.half);
      }
    }
    const delivery = review.getByRole("heading", {
      name: "Delivery & inspection",
    });
    await delivery.scrollIntoViewIfNeeded();
    await expect(delivery).toBeInViewport();
    // DESIGN §6.9: the complete terms sit in a scrollable box above the
    // consent tick, never in a disclosure.
    const terms = review.getByRole("region", {
      name: "Sale agreement and buyer terms",
    });
    await terms.focus();
    await expect(terms).toBeInViewport();
    await expect(terms).toContainText("Synthetic sale terms.");
    await expect(
      terms.getByRole("heading", { name: "Ownership transfer" }),
    ).toBeAttached();

    const reserve = review.getByRole("button", {
      name: "Continue to payment",
    });
    await reserve.scrollIntoViewIfNeeded();
    await expect(reserve).toBeInViewport();
    await reserve.click();
    const consent = review.getByRole("checkbox");
    await expect(consent).toBeFocused();
    await expect(consent).toHaveAttribute("aria-invalid", "true");
    await expect(consent).toBeInViewport();
    // D16 (WCAG 2.4.11): nothing covers the focused checkbox.
    expect(
      await consent.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const hit = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        );
        return hit === node || node.contains(hit);
      }),
    ).toBe(true);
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
    await page
      .getByRole("button", { name: "Continue", exact: true })
      .first()
      .click();
    const review = page.getByRole("dialog", {
      name: "Review your order",
    });
    const consent = review.getByRole("checkbox");
    const reserve = review.getByRole("button", {
      name: "Continue to payment",
    });
    const breakdown = review.getByLabel("Account price breakdown");
    // DESIGN §6.8: the review breakdown is Base · PLAYORA fee · Total.
    await expect(breakdown.getByText("Total", { exact: true })).toBeVisible();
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
