import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  test,
  expect,
  type Browser,
  type Page,
  type Request,
  type TestInfo,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { z } from "zod";
import {
  authURL,
  enroll,
  fixture,
  mailCode,
  signIn,
} from "./identity-fixtures";

/**
 * Card #573: the rebuilt admin overview, people and system pages against the
 * real API. Each journey is one page flow; the last tests check axe and fit
 * at 390, 768 and 1440 in English and Arabic. Staff edit from 768 (R-088):
 * the mobile project checks the phone lock, then acts at 768 × 1024.
 */

// One owner and one customer per device project, signed in once per run:
// their sign-in state is kept in the run's own temporary directory, so a
// restarted worker reuses it instead of signing in (and enrolling) again.
async function signedIn(
  browser: Browser,
  info: TestInfo,
  role: "staffowner" | "staffcustomer",
) {
  const directory = process.env.BROWSER_TEST_DIRECTORY;
  if (!directory) throw new Error("Browser identity environment is required");
  const state = join(directory, `${info.project.name}-${role}.json`);
  if (existsSync(state)) {
    const context = await browser.newContext({ storageState: state });
    return { context, page: await context.newPage() };
  }
  const context = await browser.newContext();
  const page = await context.newPage();
  if (role === "staffowner") {
    await signIn(
      page,
      context.request,
      fixture(info.project.name, role),
      "/admin/login",
    );
    await enroll(page);
    await expect(page).toHaveURL(/\/admin$/);
  } else {
    await signIn(page, context.request, fixture(info.project.name, role));
    await expect(
      page.getByRole("heading", { name: "Your wallet", level: 2 }),
    ).toBeVisible();
  }
  await context.storageState({ path: state });
  return { context, page };
}

/** A fresh customer with a live session, for journeys that change access. */
async function freshCustomer(browser: Browser, label: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = `${label}-${randomUUID()}@example.test`;
  await signIn(page, context.request, email);
  await expect(
    page.getByRole("heading", { name: "Your wallet", level: 2 }),
  ).toBeVisible();
  const me = z
    .object({ id: z.string() })
    .parse(await (await page.request.get("/api/v1/me")).json());
  return { context, page, email, id: me.id };
}

/** Staff edit from 768 (R-088): the mobile project acts at 768 × 1024. */
async function editingSize(page: Page, info: TestInfo) {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 768, height: 1024 });
}

const post = (path: string | RegExp) => (request: Request) =>
  request.method() === "POST" &&
  (typeof path === "string"
    ? new URL(request.url()).pathname === path
    : path.test(new URL(request.url()).pathname));

/** One row of an admin table captioned `caption` (card #573). */
function tableRow(page: Page, caption: string, text: string) {
  return page
    .locator("table.staff-t")
    .filter({ has: page.locator("caption", { hasText: caption }) })
    .locator("tbody tr")
    .filter({ hasText: text });
}

/** Search a directory: the filter row's search applies on Enter. */
async function search(page: Page, label: string, value: string) {
  const field = page.getByLabel(label, { exact: true });
  await field.fill(value);
  await field.press("Enter");
}

/** The page has painted its data: no loading line or skeleton is left. */
async function settled(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "");
  await expect(page.locator(".staff-page").first()).toBeVisible();
  await expect(
    page.locator(
      '.staff-panel-line[role="status"], .list-skeleton, [aria-busy="true"]',
    ),
  ).toHaveCount(0);
}

/**
 * Card #573 layout fit for the staff ledger tables (`.staff-t` in
 * `.staff-table-wrap`; tableFitProblems covers the older `.data-table`):
 * nothing scrolls sideways or pokes past the viewport, no table is wider
 * than its wrapper (whose scrollbar is hidden), no cell clips its text, and
 * column heads wrap only between words. Returns every problem found.
 */
function staffFitProblems(page: Page) {
  return page.evaluate(() => {
    const problems: string[] = [];
    const describe = (element: Element) =>
      `${element.tagName.toLowerCase()}.${(element.getAttribute("class") ?? "").trim().split(/\s+/).join(".")}`;
    if (document.documentElement.scrollWidth > innerWidth)
      problems.push("page scrolls sideways");
    for (const wrap of document.querySelectorAll<HTMLElement>(
      ".staff-table-wrap",
    ))
      if (wrap.scrollWidth > wrap.clientWidth + 1)
        problems.push(
          `table wider than its wrapper by ${String(wrap.scrollWidth - wrap.clientWidth)} px`,
        );
    for (const cell of document.querySelectorAll<HTMLElement>(
      "table.staff-t td",
    ))
      if (
        cell.getClientRects().length &&
        cell.scrollWidth > cell.clientWidth + 1
      )
        problems.push(
          `cell "${cell.dataset.label ?? ""}" clips "${cell.textContent.trim().slice(0, 40)}"`,
        );
    for (const head of document.querySelectorAll("table.staff-t thead th")) {
      if (!head.getClientRects().length) continue;
      const walker = document.createTreeWalker(head, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const match of (node.textContent ?? "").matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const lines = new Set(
            [...range.getClientRects()].map((rect) => Math.round(rect.top)),
          );
          if (lines.size > 1) problems.push(`"${match[0]}" breaks mid-word`);
        }
      }
    }
    for (const element of document.querySelectorAll("main *")) {
      // Tab rows and table wrappers scroll on purpose; captions are clipped.
      if (element.closest(".staff-tabs, .staff-table-wrap, caption")) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (rect.right > innerWidth + 1 || rect.left < -1)
        problems.push(`${describe(element)} spills past the viewport`);
    }
    return [...new Set(problems)];
  });
}

const overviewSchema = z.object({
  cards: z.array(
    z.object({ key: z.string(), label: z.string(), count: z.number() }),
  ),
  jobs: z.array(z.unknown()),
  sessions: z.array(z.unknown()),
});
const submittedSchema = z.object({
  orders: z.array(z.object({ id: z.string() })),
});
const usersSchema = z.object({
  users: z.array(z.object({ id: z.string() })),
  next: z.string(),
});

test.describe.configure({ mode: "default" });

test("overview draws the queues, oldest requests and next sessions from the API", async ({
  browser,
}, info) => {
  const { context, page } = await signedIn(browser, info, "staffowner");
  try {
    const operations = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/admin/operations",
    );
    const submitted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/admin/orders" &&
        new URL(response.url()).searchParams.get("state") === "submitted",
    );
    await page.goto("/admin");
    const board = overviewSchema.parse(await (await operations).json());
    const requests = submittedSchema.parse(await (await submitted).json());
    await settled(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Overview", exact: true }),
    ).toBeVisible();
    // The owner's overview views are two link tabs.
    const views = page.getByRole("navigation", {
      name: "Overview views",
      exact: true,
    });
    await expect(
      views.getByRole("link", { name: "Operations overview", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    // The warning counts the failed tasks the API reports (R-083).
    if (board.jobs.length)
      await expect(
        page.getByText(
          board.jobs.length === 1
            ? "1 background task needs attention"
            : `${String(board.jobs.length)} background tasks need attention`,
          { exact: true },
        ),
      ).toBeVisible();
    // The board's own queues show the API's counts, each a link.
    const queues = page.getByRole("region", { name: "Queues", exact: true });
    for (const key of ["requests", "completion", "unassigned"]) {
      const card = board.cards.find((item) => item.key === key);
      if (!card) throw new Error(`Missing ${key} queue`);
      if (board.cards.every((item) => item.count === 0)) continue;
      await expect(
        queues.getByRole("link").filter({ hasText: card.label }),
      ).toContainText(String(card.count));
    }
    // Up to five oldest submitted orders, oldest first, each opening its order.
    const oldest = page.getByRole("region", {
      name: "Oldest requests to review",
      exact: true,
    });
    const shown = requests.orders.slice(0, 5);
    if (shown.length) {
      const rows = oldest.locator("tbody tr");
      await expect(rows).toHaveCount(shown.length);
      await expect(rows.first().getByRole("link")).toHaveAttribute(
        "href",
        `/admin/orders/${shown[0]?.id ?? ""}`,
      );
      await expect(rows.first()).toContainText("Review request");
    } else
      await expect(
        oldest.getByText("No submitted orders are waiting for review.", {
          exact: true,
        }),
      ).toBeVisible();
    const sessions = page.getByRole("region", {
      name: "Next confirmed sessions",
      exact: true,
    });
    if (board.sessions.length)
      await expect(sessions.locator("li.staff-row")).toHaveCount(
        Math.min(5, board.sessions.length),
      );
    else
      await expect(
        sessions.getByText("No confirmed sessions start in this window.", {
          exact: true,
        }),
      ).toBeVisible();
    // Refresh reads both again.
    const again = Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/v1/admin/operations",
      ),
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/v1/admin/orders",
      ),
    ]);
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    for (const response of await again) expect(response.ok()).toBe(true);
  } finally {
    await context.close();
  }
});

test("owner filters the audit and approves a reviewed account recovery", async ({
  browser,
}, info) => {
  test.setTimeout(90000);
  const customer = await freshCustomer(browser, "recover");
  const { context, page } = await signedIn(browser, info, "staffowner");
  const visitor = await browser.newContext();
  try {
    // The customer has lost their mailbox: recovery to a new address.
    const lost = await visitor.newPage();
    const destination = `recovered-${randomUUID()}@example.test`;
    await lost.goto("/login");
    await lost
      .getByRole("button", { name: "Lost access to your email?" })
      .click();
    const recovery = lost.getByRole("dialog", { name: "Recover your account" });
    await recovery
      .getByLabel("Current account email", { exact: true })
      .fill(customer.email);
    await recovery
      .getByLabel("New email address", { exact: true })
      .fill(destination);
    await recovery
      .getByRole("button", { name: "Send recovery verification code" })
      .click();
    await recovery
      .getByLabel("Email verification code")
      .fill(await mailCode(visitor.request, destination));
    const verified = lost.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        /\/email\/verify$/.test(new URL(response.url()).pathname),
    );
    await recovery.getByRole("button", { name: "Verify email code" }).click();
    expect((await verified).ok()).toBe(true);

    await editingSize(page, info);
    await page.goto("/admin?view=audit");
    await settled(page);
    await expect(
      page
        .getByRole("navigation", { name: "Overview views", exact: true })
        .getByRole("link", { name: /^Audit & recovery review/ }),
    ).toHaveAttribute("aria-current", "page");
    const request = page
      .locator(".staff-recovery")
      .filter({ hasText: customer.id });
    await expect(request).toContainText(destination);
    await request
      .getByRole("group", { name: "Decision", exact: true })
      .getByRole("button", {
        name: "Approve after independent review",
        exact: true,
      })
      .click();
    const reference = `CASE-573-${randomUUID().slice(0, 8)}`;
    await request
      .getByLabel("Independent support case reference", { exact: true })
      .fill(reference);
    await request
      .getByRole("checkbox", {
        name: "I reviewed ownership evidence and recorded the case",
      })
      .check();
    const resolve = page.waitForRequest(
      post(/^\/api\/v1\/admin\/recoveries\/[^/]+\/resolve$/),
    );
    await request
      .getByRole("button", { name: "Resolve recovery", exact: true })
      .click();
    const sent = await resolve;
    expect(sent.postDataJSON()).toEqual({
      approve: true,
      case_reference: reference,
    });
    expect((await sent.response())?.ok()).toBe(true);
    await expect(
      page.getByText(`Recovery for ${customer.id} approved.`, { exact: true }),
    ).toBeVisible();
    await expect(request).toHaveCount(0);
    // Approval moved the account to the new address and signed it out.
    const account = z
      .object({ email: z.string() })
      .parse(
        await (
          await page.request.get(`/api/v1/admin/users/${customer.id}`)
        ).json(),
      );
    expect(account.email).toBe(destination);
    expect((await customer.page.request.get("/api/v1/me")).status()).toBe(401);
    // The audit filter finds the approval by exact action and target.
    await page
      .getByLabel("Exact audit action", { exact: true })
      .fill("recovery.approved");
    await page.getByLabel("Exact target ID", { exact: true }).fill(customer.id);
    await page.getByRole("button", { name: "Filter audit" }).click();
    await expect(page).toHaveURL(/[?&]action=recovery\.approved(&|$)/);
    await expect(
      tableRow(page, "Audit", customer.id).getByText("recovery.approved", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator("table.staff-t tbody tr")).toHaveCount(1);
  } finally {
    await visitor.close();
    await customer.context.close();
    await context.close();
  }
});

test("customer directory pages, profile sections and managed access", async ({
  browser,
}, info) => {
  test.setTimeout(90000);
  const customer = await freshCustomer(browser, "access");
  const { context, page } = await signedIn(browser, info, "staffowner");
  try {
    // The pager walks the API's cursor: Next, then Previous.
    const first = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/admin/users" &&
        !new URL(response.url()).searchParams.get("after"),
    );
    await page.goto("/admin/customers");
    const listing = usersSchema.parse(await (await first).json());
    expect(listing.users).toHaveLength(50);
    expect(listing.next).not.toBe("");
    const pages = page.getByRole("navigation", {
      name: "Directory pages",
      exact: true,
    });
    await expect(
      pages.getByRole("button", { name: "Previous", exact: true }),
    ).toBeDisabled();
    const second = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/v1/admin/users" &&
        new URL(response.url()).searchParams.get("after") === listing.next,
    );
    await pages
      .getByRole("link", { name: "Next customers", exact: true })
      .click();
    expect((await second).ok()).toBe(true);
    await expect(page).toHaveURL(/[?&]after=/);
    await pages.getByRole("link", { name: "Previous", exact: true }).click();
    await expect(page).not.toHaveURL(/[?&]after=/);

    await search(
      page,
      "Search email, display name or full user ID",
      customer.email,
    );
    await expect(page).toHaveURL(/[?&]search=/);
    const row = tableRow(page, "Customer directory", customer.email);
    await expect(row).toHaveCount(1);
    await expect(row.getByText("Active", { exact: true })).toBeVisible();
    await row.locator("a.staff-name").click();
    await expect(page).toHaveURL(`/admin/customers/${customer.id}`);
    await settled(page);
    // Each profile section is a link tab with its own content.
    const sections = page.getByRole("navigation", {
      name: "Profile sections",
      exact: true,
    });
    for (const [tab, query, region] of [
      ["Wallet", "?section=wallet", null],
      ["Conversations", "?section=conversations", "Conversations"],
      ["Orders", "?section=orders", "Orders"],
      [
        "Accounts offered for sale",
        "?section=offered",
        "Accounts offered for sale",
      ],
      ["Account", "", "Account"],
    ] as const) {
      await sections.getByRole("link", { name: tab, exact: true }).click();
      await expect(page).toHaveURL(`/admin/customers/${customer.id}${query}`);
      await expect(
        sections.getByRole("link", { name: tab, exact: true }),
      ).toHaveAttribute("aria-current", "page");
      if (region)
        await expect(
          page.getByRole("region", { name: region, exact: true }),
        ).toBeVisible();
      else
        await expect(
          page.getByText("Available cash", { exact: true }),
        ).toBeVisible();
    }

    const manage = page.getByRole("link", {
      name: "Manage access and sessions",
      exact: true,
    });
    const dialog = page.getByRole("dialog", {
      name: "Manage access",
      exact: true,
    });
    if (info.project.name === "mobile") {
      // On a phone the record reads but does not change (R-088).
      await manage.click();
      await expect(
        dialog.getByText("Editing needs a larger screen.", { exact: true }),
      ).toBeVisible();
      await expect(
        dialog.getByRole("button", {
          name: "Revoke all active sessions",
          exact: true,
        }),
      ).toBeHidden();
      await dialog
        .getByRole("button", { name: "Close", exact: true })
        .last()
        .click();
      await editingSize(page, info);
    }
    await manage.click();
    await expect(page).toHaveURL(new RegExp(`[?&]access=${customer.id}`));
    await expect(dialog).toContainText(customer.email);
    await expect(dialog.getByText(/^Signed in /).first()).toBeVisible();
    await dialog
      .getByRole("button", { name: "Revoke all active sessions", exact: true })
      .click();
    const revoke = page.waitForRequest(
      post(`/api/v1/admin/users/${customer.id}/sessions/revoke`),
    );
    await dialog
      .getByRole("button", {
        name: "Confirm sign-out on all devices",
        exact: true,
      })
      .click();
    expect((await (await revoke).response())?.ok()).toBe(true);
    await expect(
      dialog.getByText("No active sessions.", { exact: true }),
    ).toBeVisible();
    expect((await customer.page.request.get("/api/v1/me")).status()).toBe(401);

    for (const [action, suspended, pill] of [
      ["Suspend account", true, "Suspended"],
      ["Restore account", false, "Active"],
    ] as const) {
      await dialog.getByRole("button", { name: action, exact: true }).click();
      const change = page.waitForRequest(
        post(`/api/v1/admin/users/${customer.id}/suspension`),
      );
      await dialog
        .getByRole("button", {
          name: "Confirm account access change",
          exact: true,
        })
        .click();
      const sent = await change;
      expect(sent.postDataJSON()).toEqual({ suspended });
      expect((await sent.response())?.ok()).toBe(true);
      await expect(
        page.locator(".customer-identity").getByText(pill, { exact: true }),
      ).toBeVisible();
    }
    await expect(
      page.getByText(`${customer.email}: Account access restored.`, {
        exact: true,
      }),
    ).toBeVisible();
  } finally {
    await customer.context.close();
    await context.close();
  }
});

test("owner adds an administrator, changes their role and manages their access", async ({
  browser,
}, info) => {
  test.setTimeout(90000);
  const { context, page } = await signedIn(browser, info, "staffowner");
  const staff = await browser.newContext();
  try {
    const email = `admin573-${randomUUID()}@example.test`;
    const name = `Role check ${randomUUID().slice(0, 8)}`;
    await page.goto("/admin/team/staff");
    await settled(page);
    const add = page.getByRole("link", {
      name: "Add staff access",
      exact: true,
    });
    if (info.project.name === "mobile") {
      // Edit entries are hidden on a phone (R-088).
      await expect(add).toBeHidden();
      await expect(
        page.getByRole("link", { name: /^Change role for / }).first(),
      ).toBeHidden();
      await editingSize(page, info);
    }
    await add.click();
    const invitation = page.getByRole("dialog", {
      name: "Add a staff account",
      exact: true,
    });
    await invitation
      .getByLabel("Staff email address", { exact: true })
      .fill(email);
    await invitation
      .getByLabel("Display name (optional)", { exact: true })
      .fill(name);
    // Opened from Staff, the admin workspace is preselected.
    await expect(
      invitation
        .getByRole("group", { name: "Workspace", exact: true })
        .getByRole("button", { name: "Admin workspace", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    const created = page.waitForRequest(
      post("/api/v1/admin/staff/invitations"),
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
    const invited = await created;
    expect(invited.postDataJSON()).toEqual({
      email,
      portal: "admin",
      role: "administrator",
      display_name: name,
    });
    const response = await invited.response();
    expect(response?.status()).toBe(201);
    const account = z
      .object({ id: z.string(), portal: z.literal("admin") })
      .parse(await response?.json());
    await expect(
      invitation.getByText("Admin account ready for first sign-in", {
        exact: true,
      }),
    ).toBeVisible();
    await invitation
      .getByRole("button", { name: "Close", exact: true })
      .last()
      .click();

    // A role applies to a verified identity: the new administrator signs in
    // with their email code and stops at the authenticator step.
    const newcomer = await staff.newPage();
    await signIn(newcomer, staff.request, email, "/admin/login");
    await expect(
      newcomer.getByRole("button", {
        name: "Set up authenticator",
        exact: true,
      }),
    ).toBeVisible();

    await search(page, "Search email, display name or full user ID", email);
    const row = tableRow(page, "Staff directory", email);
    await expect(row).toHaveCount(1);
    await expect(row.getByText("Administrator", { exact: true })).toBeVisible();
    const manage = row.getByRole("link", {
      name: `Manage access for ${name}`,
      exact: true,
    });
    const access = page.getByRole("dialog", {
      name: "Manage access",
      exact: true,
    });
    await manage.click();
    await expect(access.getByText(/^Signed in /)).toHaveCount(1);
    await access
      .getByRole("button", { name: "Close", exact: true })
      .last()
      .click();
    await expect(access).toHaveCount(0);
    for (const [role, pill] of [
      ["owner", "Owner"],
      ["administrator", "Administrator"],
    ] as const) {
      await row
        .getByRole("link", { name: `Change role for ${name}`, exact: true })
        .click();
      await expect(page).toHaveURL(new RegExp(`[?&]change-role=${account.id}`));
      const dialog = page.getByRole("dialog", {
        name: "Change role",
        exact: true,
      });
      await expect(dialog).toContainText(account.id);
      await dialog
        .getByRole("combobox", { name: "Role", exact: true })
        .selectOption(role);
      const change = page.waitForRequest(
        post(`/api/v1/admin/users/${account.id}/role`),
      );
      await dialog
        .getByRole("button", {
          name: "Apply this role and revoke their sessions",
          exact: true,
        })
        .click();
      const sent = await change;
      expect(sent.postDataJSON()).toEqual({ role });
      expect((await sent.response())?.ok()).toBe(true);
      await expect(dialog).toHaveCount(0);
      await expect(row.getByText(pill, { exact: true })).toBeVisible();
    }
    await expect(
      page.getByText(`${name}: Role updated and active sessions revoked.`, {
        exact: true,
      }),
    ).toBeVisible();

    // Applying a role revoked the newcomer's session.
    await manage.click();
    await expect(
      access.getByText("No active sessions.", { exact: true }),
    ).toBeVisible();
    for (const [action, suspended, pill] of [
      ["Suspend account", true, "Suspended"],
      ["Restore account", false, "Active"],
    ] as const) {
      await access.getByRole("button", { name: action, exact: true }).click();
      const change = page.waitForRequest(
        post(`/api/v1/admin/users/${account.id}/suspension`),
      );
      await access
        .getByRole("button", {
          name: "Confirm account access change",
          exact: true,
        })
        .click();
      const sent = await change;
      expect(sent.postDataJSON()).toEqual({ suspended });
      expect((await sent.response())?.ok()).toBe(true);
      await expect(row.getByText(pill, { exact: true })).toBeVisible();
    }
  } finally {
    await staff.close();
    await context.close();
  }
});

test("media filters find an unattached upload and staff remove it", async ({
  browser,
}, info) => {
  test.setTimeout(90000);
  const customer = await signedIn(browser, info, "staffcustomer");
  const { context, page } = await signedIn(browser, info, "staffowner");
  try {
    // The customer opens a pre-sales conversation and starts an upload in it
    // that is never sent: an unattached upload staff may remove.
    await customer.page.goto("/account");
    const session = z
      .object({ csrf_token: z.string() })
      .parse(
        await (
          await customer.page.request.get(authURL(customer.page, "session"))
        ).json(),
      );
    const headers = {
      Origin: "http://127.0.0.1:4173",
      "X-CSRF-Token": session.csrf_token,
    };
    const opened = await customer.page.request.post("/api/v1/conversations", {
      data: {
        request_key: randomUUID(),
        kind: "presales",
        subject: `Media check ${randomUUID()}`,
        order_id: "",
        slug: "",
      },
      headers,
    });
    expect(opened.ok(), `conversation: HTTP ${String(opened.status())}`).toBe(
      true,
    );
    const thread = z.object({ id: z.string() }).parse(await opened.json());
    const intent = await customer.page.request.post("/api/v1/media", {
      data: {
        request_key: randomUUID(),
        conversation_id: thread.id,
        visibility: "public",
        checksum: createHash("sha256").update(randomUUID()).digest("hex"),
        size: 68,
        content_type: "image/png",
      },
      headers,
    });
    expect(intent.ok(), `media intent: HTTP ${String(intent.status())}`).toBe(
      true,
    );
    const file = z
      .object({ id: z.string(), state: z.string() })
      .parse(await intent.json());
    const uploader = fixture(info.project.name, "staffcustomer_id");

    await editingSize(page, info);
    await page.goto("/admin/media");
    await settled(page);
    // An incomplete account ID is never sent; the page says so.
    await search(page, "Uploader account ID", uploader.slice(0, 8));
    await expect(
      page.getByText(
        "Enter a complete account ID, or leave it blank for all accounts.",
        { exact: true },
      ),
    ).toBeVisible();
    await search(page, "Uploader account ID", uploader);
    await expect(page).toHaveURL(new RegExp(`[?&]customer=${uploader}`));
    await page
      .getByRole("search", { name: "Filter this list" })
      .getByRole("combobox", { name: "Status", exact: true })
      .selectOption(file.state);
    await expect(page).toHaveURL(new RegExp(`[?&]state=${file.state}`));
    const short = file.id.slice(0, 8);
    const row = tableRow(page, "Media files", short);
    await expect(row).toContainText("Unattached upload");
    await expect(
      row.getByRole("link", {
        name: "Open authorized conversation",
        exact: true,
      }),
    ).toHaveAttribute("href", `/admin/support/${thread.id}`);
    await row
      .getByRole("button", { name: `Remove upload ${short}`, exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Remove unattached upload",
      exact: true,
    });
    await expect(dialog).toContainText(file.id);
    const remove = page.waitForRequest(
      post(`/api/v1/admin/media/${file.id}/remove`),
    );
    await dialog
      .getByRole("button", {
        name: "Revoke this unattached file and queue object cleanup",
        exact: true,
      })
      .click();
    expect((await (await remove).response())?.ok()).toBe(true);
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(/^Action recorded for /)).toBeVisible();
    await page
      .getByRole("search", { name: "Filter this list" })
      .getByRole("combobox", { name: "Status", exact: true })
      .selectOption("deleted");
    await expect(tableRow(page, "Media files", short)).toContainText(
      /Object purge (pending|confirmed)/,
    );
  } finally {
    await customer.context.close();
    await context.close();
  }
});

test("alerts filter a customer's subscription and staff suppress it", async ({
  browser,
}, info) => {
  const { context, page } = await signedIn(browser, info, "staffowner");
  try {
    const customer = fixture(info.project.name, "staffcustomer_id");
    await editingSize(page, info);
    await page.goto(`/admin/alerts?customer=${customer}&state=active`);
    await settled(page);
    const subscriptions = page.getByRole("table", {
      name: "Availability subscriptions",
    });
    const row = subscriptions.locator("tbody tr");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("staff-alerts");
    await row.getByRole("button", { name: /^Suppress emails for / }).click();
    const dialog = page.getByRole("dialog", {
      name: "Suppress availability emails",
      exact: true,
    });
    const suppress = page.waitForRequest(
      post(/^\/api\/v1\/admin\/availability\/[^/]+\/suppress$/),
    );
    await dialog
      .getByRole("button", {
        name: "Stop future deliveries for this subscription",
        exact: true,
      })
      .click();
    const sent = await suppress;
    expect(sent.postDataJSON()).toEqual({ version: 1 });
    expect((await sent.response())?.ok()).toBe(true);
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByText(/^Future deliveries stopped for staff-alerts/),
    ).toBeVisible();
    await expect(
      page.getByText("No matching subscriptions", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("search", { name: "Filter this list" })
      .getByRole("combobox", { name: "Status", exact: true })
      .selectOption("suppressed");
    await expect(page).toHaveURL(/[?&]state=suppressed/);
    await expect(
      subscriptions
        .locator("tbody tr")
        .getByText("Suppressed", { exact: true }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

/** Every page of the card, with the profile's sections. */
function staffPages(customer: string) {
  return [
    "/admin",
    "/admin?view=audit",
    "/admin/customers",
    `/admin/customers/${customer}`,
    `/admin/customers/${customer}?section=wallet`,
    `/admin/customers/${customer}?section=conversations`,
    `/admin/customers/${customer}?section=orders`,
    `/admin/customers/${customer}?section=offered`,
    "/admin/team/boosters",
    "/admin/team/staff",
    "/admin/media",
    "/admin/alerts",
    "/admin/reports",
    "/admin/jobs",
  ];
}

for (const width of [390, 768, 1440]) {
  test(`staff pages pass axe and fit at ${String(width)} in English and Arabic`, async ({
    browser,
  }, info) => {
    test.setTimeout(240000);
    const { context, page } = await signedIn(browser, info, "staffowner");
    try {
      await page.setViewportSize({ width, height: 900 });
      const problems: string[] = [];
      for (const lang of ["en", "ar"] as const) {
        for (const path of staffPages(
          fixture(info.project.name, "staffcustomer_id"),
        )) {
          const url = `${path}${path.includes("?") ? "&" : "?"}lang=${lang}`;
          await page.goto(url);
          await expect(page.locator("html")).toHaveAttribute("lang", lang);
          await expect(page.locator("html")).toHaveAttribute(
            "dir",
            lang === "ar" ? "rtl" : "ltr",
          );
          await settled(page);
          if (path === "/admin/reports") {
            // A preview, so the report table is checked too.
            const form = page.locator("form.report-form");
            await form.locator("select").first().selectOption("staff");
            await form.locator('input[type="date"]').first().fill("2000-01-01");
            await form.locator('input[type="date"]').last().fill("2100-01-01");
            await form.locator('button[type="submit"]').click();
            await expect(page.locator("table.staff-t")).toBeVisible();
          }
          for (const problem of await staffFitProblems(page))
            problems.push(`${url}: ${problem}`);
          const { violations } = await new AxeBuilder({ page }).analyze();
          for (const violation of violations)
            problems.push(
              `${url}: axe ${violation.id} (${violation.nodes
                .map((node) => node.target.join(" "))
                .slice(0, 3)
                .join(", ")})`,
            );
        }
      }
      expect(problems).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
