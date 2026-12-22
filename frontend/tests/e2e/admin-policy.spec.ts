import { secondaryCapture } from "./secondary-capture";
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { z } from "zod";
import { fixture, signIn, enroll } from "./identity-fixtures";
async function homeSection(page: Page, key: string, label: string) {
  const picker = page.getByRole("combobox", {
    name: "Homepage section",
    exact: true,
  });
  if (await picker.isVisible()) await picker.selectOption(key);
  else
    await page
      .getByRole("navigation", {
        name: "Homepage editing sections",
        exact: true,
      })
      .getByRole("button", { name: label, exact: true })
      .click();
}
async function openHomeService(page: Page, kind: string) {
  const group = page
    .locator(".home-service-disclosure")
    .filter({ has: page.getByLabel(`${kind} section title`, { exact: true }) });
  if ((await group.getAttribute("data-open")) === null)
    await group.locator(":scope > .disclosure-trigger").click();
}
async function publish(page: Page, label: string, device: string) {
  await secondaryCapture(
    page,
    `content-${new URL(page.url()).searchParams.get("kind") ?? "home"}-write`,
    device,
  );
  await page
    .getByRole("button", { name: "Save private draft", exact: true })
    .click();
  await expect(
    page.getByText("Request completed.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Preview & publish", exact: true })
    .click();
  await page
    .getByLabel("I reviewed this saved content preview", { exact: true })
    .check();
  await secondaryCapture(
    page,
    `content-${new URL(page.url()).searchParams.get("kind") ?? "home"}-preview`,
    device,
  );
  await page.getByLabel("Unique published version").fill(label);
  await page
    .getByLabel("I reviewed the complete content and approve publication.")
    .check();
  const response = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.startsWith("/api/v1/admin/site/") &&
      r.request().method() === "POST",
  );
  await page
    .getByRole("button", { name: "Publish reviewed content", exact: true })
    .click();
  expect((await response).status()).toBe(200);
  await expect(
    page.getByText("Reviewed content published.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "History", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Published history", exact: true }),
  ).toBeVisible();
  await secondaryCapture(
    page,
    `content-${new URL(page.url()).searchParams.get("kind") ?? "home"}-history`,
    device,
  );
}
async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
/** R-084: the content editor's kind is a segmented control, group "Editor". */
async function editorKind(page: Page, label: string) {
  const button = page
    .getByRole("group", { name: "Editor", exact: true })
    .getByRole("button", { name: label, exact: true });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

test("@global-policy owner publishes content and retention, customer exports data and reviews deletion", async ({
  page,
  request,
  browser,
}, info) => {
  // Publication, export/deletion review and responsive/print captures reached
  // the last recovery page at the former 180s overall limit on the bounded VPS.
  // Preserve individual assertion deadlines and allow the complete journey.
  test.setTimeout(300000);
  await signIn(
    page,
    request,
    fixture(info.project.name, "contentowner"),
    "/admin/login",
  );
  await enroll(page);
  await page.goto("/admin/content");
  if ((page.viewportSize()?.width ?? 1280) < 768) {
    // R-088 (round 10, H1): below 768 the admin is for reading; content is
    // edited from 768.
    await expect(
      page.getByText("Editing needs a larger screen.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("Headline", { exact: true })).toBeHidden();
    await page.setViewportSize({ width: 768, height: 1024 });
  }
  await expect(page.getByLabel("Headline", { exact: true })).toBeVisible();
  await page.getByLabel("Headline", { exact: true }).fill("YOUR NEXT\nLEVEL.");
  await homeSection(page, "contact", "Contact");
  await page
    .getByLabel("Support hours and timezone")
    .fill("Synthetic test support · UTC");

  await homeSection(page, "services", "Service introductions");
  await page.getByLabel("Use reviewed service introductions").check();
  await page
    .getByRole("button", { name: "Save private draft", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Review the content fields" }),
  ).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Fields to check" }),
  ).toBeVisible();
  await page
    .getByRole("list", { name: "Fields to check" })
    .getByRole("link")
    .first()
    .click();
  await expect(page.getByLabel("boost section title")).toBeFocused();
  await page
    .getByRole("region", {
      name: "Homepage service introductions",
      exact: true,
    })
    .screenshot({ path: info.outputPath("di03-content-validation.png") });
  for (const kind of ["boost", "accounts", "shop", "payment", "news"]) {
    await openHomeService(page, kind);
    await page.getByLabel(`${kind} section title`).fill(`Reviewed ${kind}`);
    await page
      .getByLabel(`${kind} section description`)
      .fill(`Approved synthetic ${kind} service description.`);
  }
  await page.getByLabel("Use reviewed service introductions").uncheck();
  await page.getByLabel("Use reviewed service introductions").check();
  await expect(page.getByLabel("boost section title")).toHaveValue(
    "Reviewed boost",
  );
  await homeSection(page, "statistics", "Public statistics");
  await page
    .getByLabel("Allow source-based public statistics after publication")
    .check();
  const viewport = page.viewportSize();
  // R-088: the editor's fields show from 768, the mobile project's width.
  for (const width of info.project.name === "desktop" ? [1280, 768] : [768]) {
    await page.setViewportSize({ width, height: 900 });
    await accessible(page);
    await page
      .getByRole("region", {
        name: "Public statistics policy",
        exact: true,
      })
      .screenshot({
        path: info.outputPath(`di03-content-${String(width)}.png`),
      });
  }
  await homeSection(page, "services", "Service introductions");
  await openHomeService(page, "boost");
  await page.getByLabel("boost section title").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: info.outputPath(`di03-content-viewport-${info.project.name}.png`),
    scale: "css",
  });
  if (viewport) await page.setViewportSize(viewport);
  await publish(page, "home-" + randomUUID(), info.project.name);
  await page.goto("/");
  await accessible(page);
  // Support hours are published on Contact (04 §11), not the homepage.
  await page.goto("/contact");
  await expect(
    page.getByText("Support hours: Synthetic test support · UTC", {
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/admin/content");
  // R-084: the editor choice is a segmented control (was a select).
  await editorKind(page, "Deletion retention policy (owner)");
  for (const label of [
    "Financial records",
    "Closed disputes",
    "Security audit history",
    "Resolved ordinary support",
    "Grace period after request",
  ]) {
    await page.getByLabel(label + " (days)", { exact: true }).fill("0");
  }
  await page
    .getByLabel("Customer-facing retention and retained-evidence policy")
    .fill(
      "Synthetic test policy: remove eligible profiles and ordinary private content. Preserve financial agreements, dispute evidence, anonymized reviews and audit history. No real customer data.",
    );
  await page
    .getByLabel("Backup retention and deletion policy")
    .fill(
      "Synthetic isolated database with no production backups. No production erasure is asserted.",
    );
  await page
    .getByLabel(
      "I approve preserving financial, dispute and audit evidence as described above.",
    )
    .check();
  await page
    .getByLabel("Enable customer deletion requests under this published policy")
    .check();
  await publish(page, "retention-" + randomUUID(), info.project.name);
  await accessible(page);
  await page.screenshot({
    path: info.outputPath("retention-policy.png"),
    fullPage: true,
  });
  const customerContext = await browser.newContext({
    baseURL: "http://127.0.0.1:4173",
    // The customer keeps the project's own size (staff edit from 768).
    viewport: info.project.use.viewport ?? null,
    isMobile: info.project.use.isMobile ?? false,
    hasTouch: info.project.use.hasTouch ?? false,
  });
  const customer = await customerContext.newPage();
  try {
    await signIn(
      customer,
      request,
      "privacy-" + randomUUID() + "@example.test",
    );
    await expect(
      customer.getByRole("heading", { name: "Your account", level: 1 }),
    ).toBeVisible();
    await customer.goto("/privacy");
    await expect(
      customer.getByRole("button", {
        name: "Request account deletion",
        exact: true,
      }),
    ).toBeVisible();
    const download = customer.waitForEvent("download");
    await customer
      .getByRole("button", { name: "Download selected category", exact: true })
      .click();
    expect((await download).suggestedFilename()).toBe(
      "playora-personal-profile.json",
    );
    await customer
      .getByLabel(
        "I read the current retention policy and request removal of my profile and eligible private content, subject to its retained-evidence and backup rules.",
      )
      .check();
    const requested = customer.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/v1/privacy/requests" &&
        r.request().method() === "POST",
    );
    await customer
      .getByRole("button", { name: "Request account deletion", exact: true })
      .click();
    const body = z
      .object({ id: z.string() })
      .parse(await (await requested).json());
    // Card #564: "Your requests" is a table; the status is the row's pill.
    await expect(
      // Lists show the id's first 8 characters; the detail keeps it whole.
      customer.getByRole("row").filter({ hasText: body.id.slice(0, 8) }),
    ).toContainText("Requested");
    await accessible(customer);
    await customer.screenshot({
      path: info.outputPath("customer-privacy.png"),
      fullPage: true,
    });
    await page.goto("/admin/privacy");
    // Card #564: a request list beside the selected request's detail.
    await page
      .getByRole("button")
      .filter({ hasText: body.id.slice(0, 8) })
      .click();
    const card = page.locator("section").filter({
      has: page.getByRole("heading", {
        name: "Review privacy request",
        exact: true,
      }),
    });
    await expect(card).toContainText(body.id);
    await card
      .getByLabel(
        "I reviewed this action, current policy and retained records.",
      )
      .check();
    await card
      .locator('button[type="submit"]')
      .filter({ hasText: "Recheck holds and retention" })
      .click();
    await expect(card.getByText(/Status: Reviewed$/)).toBeVisible();
    await card
      .getByRole("group", { name: "Action", exact: true })
      .getByRole("button", { name: "Erase eligible data", exact: true })
      .click();
    await expect(
      card.getByLabel(
        "I reviewed this action, current policy and retained records.",
      ),
    ).not.toBeChecked();
    await secondaryCapture(page, "privacy-erase", info.project.name);
    await card
      .getByLabel(
        "I reviewed this action, current policy and retained records.",
      )
      .check();
    await card
      .locator('button[type="submit"]')
      .filter({ hasText: "Erase eligible profile and private data" })
      .click();
    await expect(card.getByText(/Status: Erased pending files$/)).toBeVisible();
    await card
      .getByRole("group", { name: "Action", exact: true })
      .getByRole("button", { name: "Confirm file purge", exact: true })
      .click();
    await expect(
      card.getByLabel(
        "I reviewed this action, current policy and retained records.",
      ),
    ).not.toBeChecked();
    await secondaryCapture(page, "privacy-finalize", info.project.name);
    await card
      .getByLabel(
        "I reviewed this action, current policy and retained records.",
      )
      .check();
    await card
      .locator('button[type="submit"]')
      .filter({ hasText: "Confirm private files have been purged" })
      .click();
    await expect(card.getByText(/Status: Completed$/)).toBeVisible();
    await customer.reload();
    await expect(
      customer.getByLabel("Email address", { exact: true }),
    ).toBeVisible();
    await accessible(page);
  } finally {
    await customerContext.close();
  }
  for (const route of ["/admin/customers", "/admin/media", "/admin/alerts"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await accessible(page);
  }
  await page.goto("/admin/reports");
  await page
    .getByRole("combobox", { name: "Report", exact: true })
    .selectOption("receipts");
  // The filters read "From" and "Until"; one note states the UTC rule
  // (Round 9 reports). The button is "Apply".
  await expect(
    page.getByText(/Dates are UTC: From is included, Until is not\./),
  ).toBeVisible();
  await page.getByLabel("From", { exact: true }).fill("2000-01-01");
  await page.getByLabel("Until", { exact: true }).fill("2100-01-01");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.getByText(/Receipts first recorded/)).toBeVisible();
  await accessible(page);
  await page.goto("/admin/content");
  // R-084: the editor choice is a segmented control (was a select).
  await editorKind(page, "Activity and availability email copy");
  await page
    .getByLabel("Email footer", { exact: true })
    .fill("Synthetic browser support contact hours");
  await publish(page, "notifications-" + randomUUID(), info.project.name);
  await accessible(page);
  await page.goto("/admin/content");
  // R-084: the editor choice is a segmented control (was a select).
  await editorKind(page, "Account terms and privacy (owner)");
  await page
    .getByLabel("Approved account terms and privacy text")
    .fill(
      "Synthetic published legal terms for isolated browser qualification. This text does not authorize a production launch.",
    );
  await page
    .getByRole("button", { name: "Add policy section", exact: true })
    .click();
  await page.getByLabel("Policy kind").focus();
  await page.getByLabel("Policy kind").selectOption("privacy");
  await expect(page.getByLabel("Policy kind")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Policy section title")).toBeFocused();
  await page
    .getByLabel("Policy section title")
    .fill("Reviewed privacy details");
  await page
    .getByLabel("Policy section text")
    .fill("Synthetic approved privacy details for an isolated test only.");
  const version = "legal-" + randomUUID();
  await publish(page, version, info.project.name);
  await page.goto("/how-it-works");
  await expect(
    page.getByRole("heading", { name: "How PLAYORA works", exact: true }),
  ).toBeVisible();
  await secondaryCapture(page, "how-it-works", info.project.name);
  await page.goto("/terms?version=" + version);
  const publishedPrivacyLink = page
    .getByRole("navigation", { name: "Policy contents" })
    .getByRole("link", {
      name: "Reviewed privacy details",
      exact: true,
    });
  await expect(publishedPrivacyLink).toBeVisible();
  await expect(publishedPrivacyLink).toHaveAttribute(
    "href",
    `/policies/privacy?version=${version}`,
  );
  await page.screenshot({
    path: info.outputPath("di03-historical-policy.png"),
    fullPage: true,
  });
  await expect(
    page.getByText("Version: " + version, { exact: true }),
  ).toBeVisible();
  await secondaryCapture(page, "policy-version", info.project.name);
  await page
    .getByRole("link", { name: "Reviewed privacy details", exact: true })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/policies/privacy\\?version=${version}`),
  );
  await expect(
    page.getByRole("heading", {
      name: "Reviewed privacy details",
      exact: true,
    }),
  ).toBeVisible();
  await secondaryCapture(page, "policy-section", info.project.name);
  await page.emulateMedia({ media: "print" });
  await expect(
    page.getByRole("region", { name: "Page motion" }),
  ).not.toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Policy contents" }),
  ).not.toBeVisible();
  await page.screenshot({
    path: `.cache/di13-policy-print-${info.project.name}.png`,
    fullPage: true,
  });
  await page.emulateMedia({ media: "screen" });

  await page
    .getByRole("link", {
      name: "Read the current published version",
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(/\/policies\/privacy$/);
  await page.goto("/policies/refunds?version=" + version);
  await expect(
    page.getByRole("heading", {
      name: "This policy isn’t available",
      exact: true,
    }),
  ).toBeVisible();
  await secondaryCapture(page, "policy-unavailable", info.project.name);
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`/policies/refunds\\?version=${version}`),
  );

  await accessible(page);
});
