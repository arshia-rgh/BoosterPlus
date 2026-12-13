import { integratedCapture } from "./integrated-capture";
import { randomUUID } from "node:crypto";
import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { z } from "zod";
import {
  fixture,
  signIn,
  enroll,
  accountDestination,
  signOut,
} from "./identity-fixtures";

/** An admin directory: the table's region from 1280, its card list below (R-089, card #555). */
function directory(page: Page, name: string) {
  return page
    .getByRole("region", { name, exact: true })
    .or(page.getByRole("list", { name, exact: true }));
}

/** R-004: an active account shows no status; only Suspended or Profile erased do. */
async function expectActiveRow(page: Page, name: string, target: string) {
  const dir = directory(page, name);
  const row = dir
    .getByRole("row")
    .or(dir.getByRole("listitem"))
    .filter({ hasText: target });
  await expect(row).toBeVisible();
  await expect(row.getByText(/^(Suspended|Profile erased)$/)).toHaveCount(0);
}

/** R-082: sidebar groups other than the current one start collapsed. */
async function openGroup(navigation: Locator, name: string) {
  const group = navigation.getByRole("button", { name, exact: true });
  // The 768–1279 rail lists module links directly, with no group buttons.
  if (
    (await group.count()) > 0 &&
    (await group.getAttribute("aria-expanded")) !== "true"
  )
    await group.click();
}
test("email signup, profile, sessions, MFA enrollment and logout", async ({
  page,
  request,
}) => {
  const email = "signup-" + randomUUID() + "@example.test";
  await signIn(page, request, email);
  await expect(
    page.getByRole("heading", { name: "Your wallet", level: 2 }),
  ).toBeVisible();
  // Round 31: a brand-new customer's storefront header shows the signed-in
  // controls (wallet chip and account menu), never "Sign in".
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "");
  const header = page.getByRole("banner");
  await expect(
    header.getByRole("button", { name: /^Wallet, cash USD [\d,.]+/ }),
  ).toBeVisible();
  await expect(header.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  if ((page.viewportSize()?.width ?? 1280) >= 1024) {
    await expect(
      header.getByRole("button", { name: "Account menu", exact: true }),
    ).toBeVisible();
  } else {
    // Below 1024 the Menu sheet carries the account (DESIGN §7.1).
    await header.getByRole("button", { name: "Menu", exact: true }).click();
    const sheet = page.getByRole("dialog");
    await expect(
      sheet.getByRole("link", { name: "Your account", exact: true }),
    ).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Sign in" })).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Your wallet", level: 2 }),
  ).toBeVisible();
  await accountDestination(page, "Profile");
  await expect(
    page.getByRole("button", { name: "Save profile" }),
  ).toBeVisible();
  await page
    .getByLabel("Display name", { exact: true })
    .fill("Test <script>alert(1)</script>");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(
    page
      .getByRole("button", { name: "Save profile" })
      .locator("..")
      .locator("..")
      .getByRole("status"),
  ).toContainText("Profile saved.");
  await page.reload();
  await expect(page.getByLabel("Display name", { exact: true })).toHaveValue(
    "Test <script>alert(1)</script>",
  );
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(
    page
      .getByRole("button", { name: "Save profile" })
      .locator("..")
      .locator("..")
      .getByRole("status"),
  ).toContainText("Profile saved.");
  await accountDestination(page, "Security");
  await page
    .getByText("Active sessions and sign-out options", { exact: true })
    .click();
  // R-013: no standing Refresh; the list re-reads on return and after
  // actions, so it shows this device once it has loaded.
  await expect(
    page.getByRole("heading", { name: "This device" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Refresh sessions" }),
  ).toHaveCount(0);
  await enroll(page);
  await accountDestination(page, "Recovery codes");
  await page
    .getByRole("checkbox", { name: "Replace my existing recovery codes" })
    .check();
  await page
    .getByRole("button", { name: "Replace recovery codes", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Save your recovery codes" }),
  ).toBeVisible();
  expect((await page.request.get("/api/v1/me")).status()).toBe(200);
  await page
    .getByRole("checkbox", { name: "I saved my recovery codes" })
    .check();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await signOut(page);
  await expect(
    page.getByRole("button", { name: "Send verification code" }),
  ).toBeVisible();
  const me = await page.request.get("/api/v1/me");
  expect(me.status()).toBe(401);
});
for (const role of ["booster", "administrator", "owner"] as const) {
  test(`${role} requires authenticator before portal access`, async ({
    page,
    request,
  }, info) => {
    // The owner also provisions independent staff, checks audit and exercises
    // customer/admin cookie coexistence. Traced QR capture alone took 14s;
    // preserve every factor and accessibility check within this scoped budget.
    if (role === "owner") test.setTimeout(45000);
    const email = fixture(info.project.name, role);
    const portal = role === "booster" ? "booster" : "admin";
    await signIn(page, request, email, `/${portal}/login`);
    await expect(
      page.getByText("Enter your authenticator code to finish signing in."),
    ).toBeVisible();
    expect((await page.request.get("/api/v1/admin/users")).status()).toBe(
      portal === "admin" ? 403 : 401,
    );
    expect((await page.request.get("/api/v1/admin/jobs")).status()).toBe(
      portal === "admin" ? 403 : 401,
    );
    expect(
      (
        await page.request.get("/api/v1/me/sessions", {
          headers: { "X-Playora-Portal": portal },
        })
      ).status(),
    ).toBe(403);
    expect((await page.request.get("/api/v1/me/overview")).status()).toBe(401);
    await integratedCapture(
      page,
      `portal-mfa-${role}-${info.project.name}`,
      page.getByRole("button", { name: "Set up authenticator", exact: true }),
    );
    await enroll(page);
    expect((await page.request.get("/api/v1/me/overview")).status()).toBe(401);
    expect((await page.request.get("/api/v1/admin/users")).status()).toBe(
      role === "booster" ? 401 : 200,
    );
    expect((await page.request.get("/api/v1/admin/audit")).status()).toBe(
      role === "owner" ? 200 : role === "booster" ? 401 : 403,
    );
    await expect(page).toHaveURL(new RegExp(`/${portal}$`));
    if (role === "booster") {
      await expect(
        page.getByRole("heading", { name: "Today", level: 1 }),
      ).toBeVisible();
      await expect(
        // The booster home's rail heading is "Next session" (copy review).
        page.getByRole("heading", { name: "Next session", level: 2 }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Next confirmed session" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "All orders", exact: true }),
      ).toHaveAttribute("href", "/booster/orders");
    } else {
      // The overview's h1 is "Overview"; its region keeps the name
      // "Operations overview".
      await expect(
        page.getByRole("heading", { level: 1, name: "Overview", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Operations overview", exact: true }),
      ).toBeVisible();
      // The alert heading counts the failed tasks (R-083).
      await expect(
        page.getByRole("heading", {
          name: /^(1 background task needs|\d+ background tasks need) attention$/,
        }),
      ).toBeVisible();
      await page.screenshot({
        path: `.cache/operations-${info.project.name}-${role}.png`,
        fullPage: true,
      });
      await page.goto("/admin/team/staff");
      await page
        .getByLabel("Search email, display name or full user ID")
        .fill(email);
      await page.getByRole("button", { name: "Search", exact: true }).click();
      // Staff have no record page: the row's one link opens their access.
      await directory(page, "Staff").getByRole("link").first().click();
      await expect(
        page
          .getByRole("dialog")
          .getByRole("heading", { name: email, exact: true }),
      ).toBeVisible();
      if (role === "owner") {
        // R-088: access changes are made from 768. On the mobile project the
        // owner's edits run at 768 × 1024 and the phone size returns after.
        const phone = page.viewportSize();
        if (info.project.name === "mobile")
          await page.setViewportSize({ width: 768, height: 1024 });
        const target = fixture(info.project.name, "target");
        await page.goto("/admin/customers");
        await page
          .getByLabel("Search email, display name or full user ID")
          .fill(target);
        await page.getByRole("button", { name: "Search", exact: true }).click();
        // A customer's row opens their profile (#527). From 1024 access is
        // in the row menu; below it a card has one link (G6), so access is
        // the profile's "Manage access and sessions".
        if (info.project.name === "mobile") {
          await directory(page, "Customers")
            .getByRole("listitem")
            .filter({ hasText: target })
            .getByRole("link")
            .click();
          await expect(page).toHaveURL(/\/admin\/customers\/[0-9a-f-]{36}$/);
          await page
            .getByRole("link", { name: "Manage access and sessions" })
            .click();
        } else {
          await page
            .getByRole("region", { name: "Customers", exact: true })
            .getByRole("button", { name: /^Actions for / })
            .first()
            .click();
          await page
            .getByRole("link", { name: "Manage access", exact: true })
            .click();
        }
        const card = page.getByRole("dialog").filter({
          has: page.getByRole("heading", { name: target, exact: true }),
        });
        // The dialog first, so the absence below is checked inside it.
        await expect(card).toContainText("customer account");
        await expect(
          card.getByRole("combobox", { name: "Role", exact: true }),
        ).toHaveCount(0);
        await page.goto(
          "/admin/team/boosters?search=" + encodeURIComponent(target),
        );
        await page.getByText("Add staff access", { exact: true }).click();
        await page
          .getByLabel("Staff email address", { exact: true })
          .fill(target);
        await page
          .getByLabel("Display name (optional)", { exact: true })
          .fill("Independent booster");
        const invitation = page.getByRole("region", {
          name: "Create staff access",
          exact: true,
        });
        await invitation
          .getByRole("combobox", { name: "Workspace", exact: true })
          .selectOption("booster");
        await invitation
          .getByRole("checkbox", {
            name: "Create this independent staff account",
            exact: true,
          })
          .check();
        const response = page.waitForResponse(
          (response) =>
            response.url().endsWith("/api/v1/admin/staff/invitations") &&
            response.request().method() === "POST",
        );
        await invitation
          .getByRole("button", { name: "Create staff access", exact: true })
          .click();
        const createdResponse = await response;
        expect(createdResponse.status()).toBe(201);
        const created = z
          .object({
            id: z.string(),
            portal: z.literal("booster"),
            role: z.literal("booster"),
            email: z.literal(target),
          })
          .parse(await createdResponse.json());
        expect(created.id).not.toBe(fixture(info.project.name, "target_id"));
        await expect(
          page.getByText(
            "Staff access created. No invitation email was sent.",
            { exact: true },
          ),
        ).toBeVisible();
        await expectActiveRow(page, "Boosters", target);
        await page.goto(
          "/admin/customers?search=" + encodeURIComponent(target),
        );
        await expectActiveRow(page, "Customers", target);
        // The audit review lives on Overview (owner view), not in the
        // directories.
        await page.goto("/admin?view=audit");
        await page.getByLabel("Exact target ID").fill(created.id);
        await page.getByRole("button", { name: "Filter audit" }).click();
        await expect(
          page
            .locator(".audit-list li")
            .filter({ hasText: created.id })
            .getByText("staff.invited"),
        ).toBeVisible();
        if (phone) await page.setViewportSize(phone);
      }
    }
    if (role !== "booster") {
      // The staff access record opened above is a modal; close it first.
      const access = page.getByRole("dialog");
      if (await access.isVisible())
        await access.getByRole("button", { name: /^Close Access/ }).click();
      const navigation = page.getByRole("navigation", {
        name: "Staff navigation",
      });
      if (info.project.name === "mobile") {
        // Below 768 the sidebar is a menu panel behind "Menu" (aria-expanded).
        const menu = page.getByRole("button", { name: "Menu", exact: true });
        await menu.click();
        await expect(navigation).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(navigation).not.toBeVisible();
        await expect(menu).toBeFocused();
        await menu.click();
        await openGroup(navigation, "Work");
        await navigation
          .getByRole("link", { name: "Orders", exact: true })
          .click();
        await expect(navigation).not.toBeVisible();
      } else {
        await openGroup(navigation, "Work");
        await navigation
          .getByRole("link", { name: "Orders", exact: true })
          .click();
      }
      await expect(page).toHaveURL(/\/admin\/orders$/);
      // The header search finds modules (Ctrl/⌘ K); orders are searched on
      // the queue itself.
      // Below 768 the finder is a row behind its "Find a module" toggle.
      const toggle = page.getByRole("button", {
        name: "Find a module",
        exact: true,
      });
      if (await toggle.isVisible()) await toggle.click();
      const finder = page.getByRole("searchbox", { name: "Find a module" });
      await finder.fill("support inbox");
      await finder.press("Enter");
      await expect(page).toHaveURL(/\/admin\/support$/);
      await page.goBack();
      await page
        .getByLabel("Search game or full order ID")
        .fill("Mobile Legends");
      await page.getByRole("button", { name: "Search", exact: true }).click();
      await expect(page).toHaveURL(/search=Mobile(?:\+|%20)Legends/);
      await expect(page.getByLabel("Search game or full order ID")).toHaveValue(
        "Mobile Legends",
      );
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.screenshot({
        path: `test-results/admin-queue-${info.project.name}-${role}.png`,
        fullPage: true,
      });
      // The admin session never silently authenticates the customer portal.
      await page.goto("/account");
      await expect(page).toHaveURL(/\/login\?returnTo=/);
      await expect(
        page.getByRole("button", { name: "Send verification code" }),
      ).toBeVisible();
      await page.goto("/admin");
      // The overview's h1 is "Overview"; its region keeps the name
      // "Operations overview".
      await expect(
        page.getByRole("heading", { level: 1, name: "Overview", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Operations overview", exact: true }),
      ).toBeVisible();
    }
    if (role === "owner") {
      // Real cookie coexistence in one browser: a new customer sign-in must not
      // overwrite the previously verified admin session or borrow its role.
      await signIn(
        page,
        request,
        `portal-coexist-${info.project.name}-${String(Date.now())}@example.test`,
      );
      await expect(
        page.getByRole("heading", { name: "Your wallet", level: 2 }),
      ).toBeVisible();
      expect((await page.request.get("/api/v1/me/overview")).status()).toBe(
        200,
      );
      expect((await page.request.get("/api/v1/admin/users")).status()).toBe(
        200,
      );
      expect(
        (
          await page.request.get("/api/v1/admin/users", {
            headers: { "X-Playora-Portal": "customer" },
          })
        ).status(),
      ).toBe(403);
      await signOut(page);
      expect((await page.request.get("/api/v1/me/overview")).status()).toBe(
        401,
      );
      expect((await page.request.get("/api/v1/admin/users")).status()).toBe(
        200,
      );
      await page.goto("/admin");
      // The overview's h1 is "Overview"; its region keeps the name
      // "Operations overview".
      await expect(
        page.getByRole("heading", { level: 1, name: "Overview", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Operations overview", exact: true }),
      ).toBeVisible();
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}
test("production page has nonce CSP and rejects cross-origin mutations", async ({
  page,
}) => {
  const response = await page.goto("/account");
  const csp = response?.headers()["content-security-policy"];
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toMatch(/script-src 'self' 'nonce-/);
  expect(csp).not.toContain("unsafe-inline");
  await expect(page.getByLabel("Email address", { exact: true })).toBeVisible();
  const state = z
    .object({ csrf_token: z.string() })
    .parse(await (await page.request.get("/api/v1/auth/session")).json());
  const denied = await page.request.post("/api/v1/auth/logout", {
    headers: {
      Origin: "https://evil.example",
      "X-CSRF-Token": state.csrf_token,
    },
    data: {},
  });
  expect(denied.status()).toBe(403);
});
