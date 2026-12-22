import { integratedCapture } from "./integrated-capture";
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { z } from "zod";
import {
  fixture,
  signIn,
  enroll,
  accountDestination,
  signOut,
} from "./identity-fixtures";

/** One row of an admin table captioned `name` (card #573): a table from 1280, label/value cards below. */
function directoryRow(page: Page, name: string, text: string) {
  return page
    .locator("table.staff-t")
    .filter({ has: page.locator("caption", { hasText: name }) })
    .locator("tbody tr")
    .filter({ hasText: text });
}

/** Card #573: an active account shows the Active pill, never Suspended or Erased profile. */
async function expectActiveRow(page: Page, name: string, target: string) {
  const row = directoryRow(page, name, target);
  await expect(row).toBeVisible();
  await expect(row.getByText("Active", { exact: true })).toBeVisible();
  await expect(row.getByText(/^(Suspended|Erased profile)$/)).toHaveCount(0);
}

/** The overview (card #573): its "Operations overview" h2 under the "Overview" h1. */
async function expectOverview(page: Page) {
  await expect(
    page.getByRole("heading", { level: 1, name: "Overview", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "Operations overview",
      exact: true,
    }),
  ).toBeVisible();
}

test("email signup, profile, sessions, MFA enrollment and logout", async ({
  page,
  request,
}) => {
  const email = "signup-" + randomUUID() + "@example.test";
  await signIn(page, request, email);
  await expect(
    page.getByRole("heading", { name: "Your account", level: 1 }),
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
      header.getByRole("button", { name: "Your account", exact: true }),
    ).toBeVisible();
  } else {
    // Below 1024 the "Open menu" sheet carries the account (DESIGN §7.2);
    // its account row is named by the display name, or "Your account".
    await header
      .getByRole("button", { name: "Open menu", exact: true })
      .click();
    const sheet = page.getByRole("dialog", { name: "Menu" });
    await expect(sheet.locator('a[href="/account"]')).toBeVisible();
    await expect(
      sheet.getByRole("button", { name: "Sign out", exact: true }),
    ).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Sign in" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  }
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Your account", level: 1 }),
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
  await accountDestination(page, "Sessions");
  // R-013: no standing Refresh; the list re-reads on return and after
  // actions, so it shows this device once it has loaded.
  await expect(page.getByText("This device", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Refresh sessions" }),
  ).toHaveCount(0);
  await enroll(page);
  await accountDestination(page, "Recovery codes");
  await page
    .getByRole("button", { name: "Replace recovery codes", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Replace recovery codes?" })
    .getByRole("button", { name: "Replace recovery codes", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recovery codes ready" }),
  ).toBeVisible();
  expect((await page.request.get("/api/v1/me")).status()).toBe(200);
  await page
    .getByRole("checkbox", { name: "I saved my recovery codes" })
    .check();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await signOut(page);
  await expect(
    page.getByRole("button", { name: "Continue with email" }),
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
      // Board ProToday: a new booster has no assignments, so Today shows one
      // empty block. The pay card comes with the first assignment.
      await expect(
        page.getByRole("heading", { name: "No active assignments.", level: 2 }),
      ).toBeVisible();
      await expect(
        page
          .getByRole("main")
          .getByRole("link", { name: "My availability", exact: true }),
      ).toHaveAttribute("href", "/booster/calendar");
      await expect(
        page.getByRole("link", { name: /Pick up where you left off/ }),
      ).toHaveAttribute("href", "/booster/orders");
    } else {
      await expectOverview(page);
      // The warning's title counts the failed tasks (R-083).
      await expect(
        page.getByText(
          /^(1 background task needs|\d+ background tasks need) attention$/,
        ),
      ).toBeVisible();
      await page.screenshot({
        path: `.cache/operations-${info.project.name}-${role}.png`,
        fullPage: true,
      });
      await page.goto("/admin/team/staff");
      // The search applies on Enter (card #573 filter row).
      await page
        .getByLabel("Search email, display name or full user ID")
        .fill(email);
      await page
        .getByLabel("Search email, display name or full user ID")
        .press("Enter");
      await expect(page).toHaveURL(/[?&]search=/);
      // Staff have no record page: the row's Manage access opens their access.
      await directoryRow(page, "Staff directory", email)
        .getByRole("link", { name: `Manage access for ${email}`, exact: true })
        .click();
      await expect(
        page.getByRole("dialog", { name: "Manage access", exact: true }),
      ).toContainText(email);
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
        await page
          .getByLabel("Search email, display name or full user ID")
          .press("Enter");
        await expect(page).toHaveURL(/[?&]search=/);
        // A customer's row opens their profile (#527) and has its own
        // "Manage access" link; the mobile run takes the profile's
        // "Manage access and sessions" so both entry points stay covered.
        const customerRow = directoryRow(page, "Customer directory", target);
        if (info.project.name === "mobile") {
          await customerRow.locator("a.staff-name").click();
          await expect(page).toHaveURL(/\/admin\/customers\/[0-9a-f-]{36}$/);
          await page
            .getByRole("link", { name: "Manage access and sessions" })
            .click();
        } else {
          await customerRow
            .getByRole("link", { name: /^Manage access for / })
            .click();
        }
        const card = page.getByRole("dialog", {
          name: "Manage access",
          exact: true,
        });
        // The dialog first, so the absence below is checked inside it: a
        // customer's access has no role control.
        await expect(card).toContainText(target);
        await expect(
          card.getByRole("combobox", { name: "Role", exact: true }),
        ).toHaveCount(0);
        await expect(
          card.getByRole("button", {
            name: "Revoke all active sessions",
            exact: true,
          }),
        ).toBeVisible();
        await page.goto(
          "/admin/team/boosters?search=" + encodeURIComponent(target),
        );
        await page
          .getByRole("link", { name: "Add staff access", exact: true })
          .click();
        const invitation = page.getByRole("dialog", {
          name: "Add a staff account",
          exact: true,
        });
        await invitation
          .getByLabel("Staff email address", { exact: true })
          .fill(target);
        await invitation
          .getByLabel("Display name (optional)", { exact: true })
          .fill("Independent booster");
        // Opened from Boosters, the booster workspace is preselected.
        await expect(
          invitation
            .getByRole("group", { name: "Workspace", exact: true })
            .getByRole("button", { name: "Booster workspace", exact: true }),
        ).toHaveAttribute("aria-pressed", "true");
        const response = page.waitForResponse(
          (response) =>
            response.url().endsWith("/api/v1/admin/staff/invitations") &&
            response.request().method() === "POST",
        );
        // The kept confirmation, then the submit (card #573 engineer review).
        await invitation
          .getByRole("checkbox", {
            name: "Create this independent staff account",
            exact: true,
          })
          .check();
        await invitation
          .getByRole("button", { name: "Create staff access", exact: true })
          .click();
        const createdResponse = await response;
        expect(createdResponse.request().postDataJSON()).toEqual({
          email: target,
          portal: "booster",
          role: "booster",
          display_name: "Independent booster",
        });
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
          invitation.getByText(
            "Staff access created. No invitation email was sent.",
            { exact: true },
          ),
        ).toBeVisible();
        await invitation
          .getByRole("button", { name: "Close", exact: true })
          .last()
          .click();
        await expect(invitation).toHaveCount(0);
        await expectActiveRow(page, "Booster directory", target);
        await page.goto(
          "/admin/customers?search=" + encodeURIComponent(target),
        );
        await expectActiveRow(page, "Customer directory", target);
        // The audit review lives on Overview (owner view), not in the
        // directories.
        await page.goto("/admin?view=audit");
        await page.getByLabel("Exact target ID").fill(created.id);
        await page.getByRole("button", { name: "Filter audit" }).click();
        await expect(page).toHaveURL(
          new RegExp(`[?&]target=${created.id}(&|$)`),
        );
        await expect(
          directoryRow(page, "Audit", created.id).getByText("staff.invited", {
            exact: true,
          }),
        ).toBeVisible();
        if (phone) await page.setViewportSize(phone);
      }
    }
    if (role !== "booster") {
      // The staff access record opened above is a modal; close it first.
      const access = page.getByRole("dialog");
      if (await access.isVisible())
        await access
          .getByRole("button", { name: "Close", exact: true })
          .first()
          .click();
      const navigation = page.getByRole("navigation", {
        name: "Admin navigation",
        exact: true,
      });
      if (info.project.name === "mobile") {
        // Below 1024 the staff menu is a modal sheet behind "Open
        // navigation" (DESIGN §7.3); Escape returns focus to the button.
        const menu = page.getByRole("button", {
          name: "Open navigation",
          exact: true,
        });
        await menu.click();
        await expect(navigation).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(navigation).not.toBeVisible();
        await expect(menu).toBeFocused();
        await menu.click();
        await navigation
          .getByRole("link", { name: "Orders", exact: true })
          .click();
        // A new page closes the sheet.
        await expect(navigation).not.toBeVisible();
      } else {
        await navigation
          .getByRole("link", { name: "Orders", exact: true })
          .click();
      }
      await expect(page).toHaveURL(/\/admin\/orders$/);
      // The header search finds modules (Ctrl/⌘ K) at every width; orders
      // are searched on the queue itself.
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
        page.getByRole("button", { name: "Continue with email" }),
      ).toBeVisible();
      await page.goto("/admin");
      await expectOverview(page);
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
        page.getByRole("heading", { name: "Your account", level: 1 }),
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
      await expectOverview(page);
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
