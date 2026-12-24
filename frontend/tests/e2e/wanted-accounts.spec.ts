import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

// Synthetic self-hosted fixtures; no backend, account data or external request.
const servers: ViteDevServer[] = [];
let storefront: string, admin: string;
async function serve(name: string) {
  const server = await createServer({
    configFile: false,
    envDir: false,
    // Concurrent workers must not share one dependency-optimization cache.
    cacheDir: fileURLToPath(
      new URL(
        `../../.cache/wanted-review-${name}-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url)),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    server: {
      host: "127.0.0.1",
      port: 0,
      fs: { allow: [fileURLToPath(new URL("../../../", import.meta.url))] },
    },
    logLevel: "error",
  });
  await server.listen();
  servers.push(server);
  const address = server.httpServer?.address();
  if (!address || typeof address === "string")
    throw new Error("Missing preview address");
  return `http://127.0.0.1:${String(address.port)}`;
}
test.beforeAll(async () => {
  storefront = await serve("wanted-accounts");
  admin = await serve("wanted-admin");
});
test.afterAll(async () => {
  await Promise.all(servers.map((server) => server.close()));
});
const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const width of [320, 390, 768, 1440]) {
  test(`public wanted accounts read as plain text at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${storefront}/games/mobile-legends/accounts`);
    const section = page.getByRole("region", { name: "Wanted accounts" });
    await expect(section).toBeVisible();
    // Inside a game the shell's h1 names the page, so this section is an h2
    // and each wanted item an h3 (DESIGN.md §2.3, 04 §7.1).
    await expect(section.getByRole("heading", { level: 3 })).toHaveCount(3);
    await expect(
      section.getByRole("link", { name: "Sell your account" }),
    ).toHaveAttribute("href", "/sell/new?slug=mobile-legends");
    // Staff text keeps its line breaks and never becomes markup.
    const description = section.locator(".market-wanted p").first();
    await expect(description).toHaveCSS("white-space", "pre-line");
    await expect(
      section.locator("b, strong, script, a:not(.button)"),
    ).toHaveCount(0);
    // The section follows every listing, after the marketplace controls.
    const cards = await page.locator(".market-cards").boundingBox();
    const panel = await section.boundingBox();
    expect((panel?.y ?? 0) > (cards?.y ?? 0) + (cards?.height ?? 0)).toBe(true);
    expect(await noOverflow(page)).toBe(true);
    const results = await new AxeBuilder({ page })
      .include("#wanted-accounts")
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

for (const scenario of ["none", "error"]) {
  test(`${scenario} wanted accounts leave the marketplace unchanged`, async ({
    page,
  }) => {
    await page.goto(
      `${storefront}/games/mobile-legends/accounts?wanted=${scenario}`,
    );
    await expect(page.getByText("3 accounts in this view")).toBeVisible();
    await expect(page.locator("#wanted-accounts")).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Sell an account" }),
    ).toBeVisible();
    await expect(page.locator("[role=alert]")).toHaveCount(0);
    // WANTED174: buyers can still ask for an account without a wanted list.
    // A section heading under the game shell's h1 (DESIGN.md §2.3).
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Looking for a specific account?",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Request an account" }),
    ).toHaveAttribute("href", "/support?account_request=mobile-legends");
  });
}

for (const width of [320, 390, 768, 1440]) {
  test(`the alert and the request stand under the list at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      `${storefront}/games/mobile-legends/accounts?wanted=one&delay=wanted`,
    );
    const alert = page.getByRole("button", { name: "Save account alert" });
    const request = page.getByRole("link", { name: "Request an account" });
    // They don't wait for the wanted list.
    await expect(request).toBeVisible();
    await expect(page.locator("#wanted-accounts")).toHaveCount(0);
    const [list, bell, ask] = await Promise.all([
      page.locator(".market-cards").boundingBox(),
      alert.boundingBox(),
      request.boundingBox(),
    ]);
    const end = (list?.y ?? 0) + (list?.height ?? 0);
    expect((bell?.y ?? 0) > end).toBe(true);
    if (width >= 768) {
      expect(Math.abs((bell?.y ?? 0) - (ask?.y ?? 0))).toBeLessThan(2);
      expect((ask?.x ?? 0) > (bell?.x ?? 0)).toBe(true);
    } else expect((ask?.y ?? 0) > (bell?.y ?? 0)).toBe(true);
    for (const box of [bell, ask]) expect((box?.height ?? 0) >= 44).toBe(true);
    expect(await noOverflow(page)).toBe(true);
    await expect(
      page.getByRole("region", { name: "Wanted accounts" }),
    ).toBeVisible({ timeout: 8000 });
    await expect(request).toHaveCount(1);
  });
}

for (const width of [390, 1440]) {
  test(`request link opens a prefilled support start at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${storefront}/games/mobile-legends/accounts?wanted=none`);
    await page.getByRole("link", { name: "Request an account" }).click();
    await expect(page).toHaveURL(/\/support\?account_request=mobile-legends$/);
    const subject = page.getByLabel("Conversation subject");
    await expect(subject).toHaveValue("Account request — Mobile Legends");
    await expect(subject).toBeFocused();
    await expect(subject).toBeInViewport();
    // Card #568: the request opens the shared start dialog; the account is
    // described in its first message, under the no-passwords warning.
    const form = page.getByRole("group", { name: "Request an account" });
    await expect(form.getByLabel("Conversation subject")).toBeVisible();
    await expect(
      page
        .getByRole("group", { name: "First message" })
        .getByLabel("Message", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Never send passwords in messages.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/Questions before you order/)).toHaveCount(0);
    await expect(page.getByText(/use its Messages tab/)).toHaveCount(0);
    expect(await noOverflow(page)).toBe(true);
    await page.getByRole("button", { name: "Start conversation" }).click();
    await expect(page.getByTestId("created")).toBeVisible();
    const created = JSON.parse(
      (await page.getByTestId("created").textContent()) ?? "{}",
    ) as Record<string, unknown>;
    expect(created).toMatchObject({
      kind: "presales",
      subject: "Account request — Mobile Legends",
      slug: "mobile-legends",
    });
    expect(Object.keys(created).sort()).toEqual(
      ["kind", "order_id", "request_key", "slug", "subject"].sort(),
    );
  });
}

test("request mode keeps the subject in view above a long inbox and falls back safely", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto(
    `${storefront}/support?account_request=mobile-legends&inbox=long`,
  );
  const subject = page.getByLabel("Conversation subject");
  await expect(subject).toBeFocused();
  await expect(subject).toBeInViewport();
  for (const query of [
    "account_request=unknown-game",
    "account_request=%3Cscript%3E",
    "account_request=mobile-legends&game=error",
  ]) {
    await page.goto(`${storefront}/support?${query}`);
    // An invalid slug is the plain page: the start form stays collapsed.
    if (query.includes("%3C"))
      await page.getByText("New conversation", { exact: true }).click();
    await expect(page.getByLabel("Conversation subject")).toHaveValue("");
    await expect(
      page.getByRole("group", { name: "Start a conversation" }),
    ).toBeVisible();
    await expect(page.locator("body")).not.toContainText("script");
  }
});

test("admin manages wanted accounts by keyboard with announcements", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${admin}/admin/wanted-accounts`);
  await expect(page).toHaveURL(/game=mobile-legends/);
  await expect(page.getByText("2 of 6 shown")).toBeVisible();
  const live = page.locator(".wanted-live");

  await page.getByRole("button", { name: "Add wanted account" }).click();
  const title = page.getByLabel(/^Title/);
  await expect(title).toBeFocused();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(title).toBeFocused();
  await expect(title).toHaveAttribute("aria-invalid", "true");
  await page.keyboard.type("Epic account with 50 skins");
  await page.getByLabel(/^Description/).fill("Any region.\n<b>Plain</b> text.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(live).toHaveText("Saved.");
  const created = page.getByText("Epic account with 50 skins", { exact: true });
  await expect(created).toBeFocused();
  await expect(page.getByText("3 of 6 shown")).toBeVisible();
  await expect(page.locator(".wanted-row-description").last()).toHaveText(
    "Any region.\n<b>Plain</b> text.",
  );

  const up = page.getByRole("button", {
    name: "Move up: Epic account with 50 skins",
  });
  await up.click();
  await expect(live).toHaveText("Moved to position 3 of 4.");
  await expect(up).toBeFocused();

  const hide = page.getByRole("button", {
    name: "Hide: Epic account with 50 skins",
  });
  await hide.click();
  await expect(live).toHaveText("Hidden.");
  await expect(
    page.getByRole("button", { name: "Show: Epic account with 50 skins" }),
  ).toBeFocused();

  await page
    .getByRole("button", { name: "Delete: Epic account with 50 skins" })
    .click();
  const keep = page.getByRole("button", { name: "Keep" });
  await expect(keep).toBeFocused();
  await expect(
    page.getByText(
      "Delete “Epic account with 50 skins”? This can’t be undone.",
    ),
  ).toBeVisible();
  await keep.press("Enter");
  await expect(
    page.getByRole("button", { name: "Delete: Epic account with 50 skins" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(live).toHaveText("Deleted.");
  await expect(created).toHaveCount(0);
  const results = await new AxeBuilder({ page })
    .include(".wanted-admin")
    .analyze();
  expect(results.violations).toEqual([]);
});

test("admin limits, closed games and conflicts keep drafts", async ({
  page,
}) => {
  // Editing is offered from 768 up (DESIGN §7.4); the read-only phone view
  // is covered by "admin row actions wrap flush left …".
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${admin}/admin/wanted-accounts?stage=full`);
  await expect(
    page.getByRole("button", { name: "Add wanted account" }),
  ).toBeDisabled();
  await expect(
    page.getByText("Up to 20 per game. Delete one to add another."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Show: Synthetic request 7" }),
  ).toBeDisabled();
  // W2-03: the limit hint sits directly under the checkbox text.
  await page.getByRole("button", { name: "Edit: Synthetic request 8" }).click();
  const gap = await page.locator(".wanted-form").evaluate((element) => {
    const label = element.querySelector(".catalog-check");
    const hint = element.querySelector(".check-hint");
    if (!label || !hint) return -1;
    const range = document.createRange();
    range.selectNodeContents(label);
    const text = Math.max(
      ...[...range.getClientRects()]
        .filter((rect) => rect.width > 20)
        .map((rect) => rect.bottom),
    );
    return hint.getBoundingClientRect().top - text;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThanOrEqual(8);
  await page.getByRole("button", { name: "Cancel" }).click();

  await page.goto(`${admin}/admin/wanted-accounts?stage=closed`);
  await expect(
    page.getByText(
      "Not shown on the site: this game isn't accepting account sales.",
    ),
  ).toBeVisible();

  await page.goto(`${admin}/admin/wanted-accounts?stage=empty`);
  await expect(
    page.getByText("No wanted accounts for Mobile Legends yet."),
  ).toBeVisible();

  await page.goto(`${admin}/admin/wanted-accounts?stage=conflict`);
  await page.getByRole("button", { name: /^Edit: Mythical Glory/ }).click();
  await page.getByLabel(/^Title/).fill("My unsaved title");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText("This list changed in another session."),
  ).toBeVisible();
  // W1-04: keyboard users land on the recovery action, then back in the form.
  await expect(page.getByRole("button", { name: "Reload list" })).toBeFocused();
  await expect(page.getByLabel(/^Title/)).toHaveValue("My unsaved title");
  await page.keyboard.press("Enter");
  await expect(page.locator(".wanted-live")).toHaveText("List reloaded.");
  await expect(page.getByLabel(/^Title/)).toBeFocused();
  await expect(
    page.getByText("This list changed in another session."),
  ).toHaveCount(0);
  await expect(page.getByLabel(/^Title/)).toHaveValue("My unsaved title");
  expect(await noOverflow(page)).toBe(true);

  // A server-side shown limit focuses the checkbox it concerns.
  await page.goto(`${admin}/admin/wanted-accounts?stage=race`);
  await page.getByRole("button", { name: "Add wanted account" }).click();
  await page.getByLabel(/^Title/).fill("Race");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByLabel("Show on the site")).toBeFocused();
  await expect(page.getByLabel("Show on the site")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  // W2-01/W2-02: the real validation message follows the form's legend.
  // DESIGN §8.1: with field issues the summary carries the message once,
  // followed by a link to each field to check.
  const form = page.locator(".wanted-new");
  const summary = form.getByRole("alert");
  await expect(summary).toHaveCount(1);
  await expect(summary.locator(".catalog-issues-title")).toHaveText(
    "Check the highlighted fields before continuing.",
  );
  await expect(
    summary.getByRole("list", { name: "Fields to check" }).getByRole("link", {
      name: "Show on the site: Up to 6 can be shown. Hide another first.",
    }),
  ).toBeVisible();
  await expect(page.getByText("The service is unavailable")).toHaveCount(0);
  const order = await form.evaluate((element) =>
    ["legend", ".catalog-issues", ".catalog-label"].map((selector) => {
      const box = element.querySelector(selector)?.getBoundingClientRect();
      return [Math.round(box?.x ?? -1), Math.round(box?.y ?? -1)] as const;
    }),
  );
  expect(new Set(order.map(([x]) => x)).size).toBe(1);
  expect(order.map(([, y]) => y)).toEqual(
    [...order.map(([, y]) => y)].sort((a, b) => a - b),
  );
});

test("admin row actions wrap flush left and the form has no frame", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto(`${admin}/admin/wanted-accounts`);
  const actions = page.locator(".wanted-row-actions").first();
  const starts = await actions.evaluate((element) =>
    [...element.children].map((child) => {
      const box = child.getBoundingClientRect();
      return [Math.round(box.x), Math.round(box.y)] as const;
    }),
  );
  const lines = new Map<number, number>();
  for (const [x, y] of starts) lines.set(y, Math.min(lines.get(y) ?? x, x));
  expect(new Set(lines.values()).size).toBe(1);
  // Admin editors are read-only below 768 (DESIGN §7.4, 04 §14.1 C): adding
  // is offered from 768 up, with a note saying so here. Round 11 (J2): the
  // entry point is not offered at all below 768 (`data-edit-entry`), rather
  // than shown disabled.
  await expect(page.getByRole("note")).toHaveText(
    "Editing needs a larger screen. Open this page on a computer to make changes.",
  );
  await expect(
    page.getByRole("button", { name: "Add wanted account" }),
  ).toBeHidden();
  expect(await noOverflow(page)).toBe(true);
  await page.setViewportSize({ width: 768, height: 900 });
  await page.getByRole("button", { name: "Add wanted account" }).click();
  const fieldset = page.getByRole("group", { name: "Add wanted account" });
  await expect(fieldset).toHaveCSS("border-top-width", "0px");
  expect(await noOverflow(page)).toBe(true);
});
