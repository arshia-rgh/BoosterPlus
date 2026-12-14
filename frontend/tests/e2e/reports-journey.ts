import { secondaryCapture } from "./secondary-capture";
import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { z } from "zod";
import { exportSchema } from "../../app/reports/model";
export async function reportsJourney(page: Page, device: string) {
  const own = z.object({ id: z.string(), email: z.string() }).parse(
    await (
      await page.request.get("/api/v1/me", {
        headers: { "X-Playora-Portal": "admin" },
      })
    ).json(),
  );
  await page.goto("/admin/reports");
  // Below 1024 the staff menu is a sheet behind "Open navigation" (DESIGN §7.3).
  if (device === "mobile")
    await page
      .getByRole("button", { name: "Open navigation", exact: true })
      .click();
  await expect(
    page
      .getByRole("navigation", { name: "Admin navigation", exact: true })
      .getByRole("link", { name: "Reports", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  if (device === "mobile")
    await page
      .getByRole("button", { name: "Close navigation", exact: true })
      .click();
  // Sign out lives in the header's account menu (04 §1.3).
  await page.getByRole("button", { name: /^Account menu, / }).click();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "Sign out", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Report", { exact: true }).selectOption("staff");
  // The redesign shortened the labels to From, Until and Search; the UTC
  // inclusion rule and the search scope moved to one help line beside them.
  await expect(
    page.getByText(
      "Dates are UTC: From is included, Until is not. Search matches a name, alias, action or exact record ID.",
      { exact: true },
    ),
  ).toBeVisible();
  await page.getByLabel("From", { exact: true }).fill("2000-01-01");
  await page.getByLabel("Until", { exact: true }).fill("2100-01-01");
  await page.getByLabel("Search", { exact: true }).fill(own.id);
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Preview: 1 record", exact: true }),
  ).toBeVisible();
  await secondaryCapture(page, "report-preview", device);
  // Card #573: the preview is a captioned table in its wrapper; a wrapper
  // that scrolls sideways must take keyboard focus and scroll with arrows.
  const table = page.getByRole("table", { name: "Staff report page" });
  await expect(table).toBeVisible();
  const region = page.locator(".staff-table-wrap").filter({ has: table });
  const overflow = await region.evaluate(
    (element) => element.scrollWidth > element.clientWidth,
  );
  if (overflow) {
    await region.focus();
    await expect(region).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(() => region.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0);
  }
  // Actions stay enabled and check on press (forms rule, FLOW231): without a
  // reason nothing is exported, and the reason field is marked and focused.
  let early = 0;
  const count = (request: { url: () => string }) => {
    if (new URL(request.url()).pathname === "/api/v1/admin/reports/export")
      early++;
  };
  page.on("request", count);
  await page
    .getByRole("button", { name: "Download this page (.json)" })
    .click();
  const exportReason = page.getByLabel("Reason for export");
  await expect(exportReason).toHaveAttribute("aria-invalid", "true");
  await expect(exportReason).toBeFocused();
  page.off("request", count);
  expect(early).toBe(0);
  await exportReason.fill("Synthetic staff operational review");
  const waiting = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download this page (.json)" })
    .click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe("playora-operational-report.json");
  const path = await download.path();
  if (!path) throw new Error("Missing report artifact");
  const raw = await readFile(path, "utf8");
  const value = exportSchema.parse(JSON.parse(raw));
  expect(value.report.count).toBe(1);
  expect(value.report.rows[0]?.[0]).toBe(own.id);
  expect(value.audit_id).not.toBe("");
  expect(raw).not.toContain(own.email);
  expect(raw).not.toContain("mfa_secret");
  expect(raw).not.toContain("metadata");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/reports-${device}.png`,
    fullPage: true,
  });
}
