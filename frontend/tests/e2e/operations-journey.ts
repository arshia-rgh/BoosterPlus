import { secondaryCapture } from "./secondary-capture";
import { expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
export async function operationsJourney(
  page: Page,
  taskID: string,
  device: string,
) {
  // The overview's h1 is "Overview"; its board's h2 is "Operations
  // overview" (card #573).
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
  await expect(
    page.getByRole("heading", {
      name: "Account and staff administration",
      exact: true,
    }),
  ).toHaveCount(0);
  // The warning's title counts the failed tasks (R-083).
  await expect(
    page.getByText(
      /^(1 background task needs|\d+ background tasks need) attention$/,
    ),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `test-results/operations-${device}.png`,
    fullPage: true,
  });
  const response = await page.request.get(
    "/api/v1/admin/jobs?kind=system.ping",
  );
  expect(response.ok()).toBe(true);
  const raw = await response.text();
  expect(raw).not.toContain("Synthetic task payload");
  expect(raw).not.toContain("idempotency_key");
  expect(raw).not.toContain('"payload"');
  expect(raw).not.toContain('"owner"');
  // Jobs are a queue table (04 §14.1 A); a task opens from its row and its
  // URL keeps the open task.
  await page.goto("/admin/jobs?kind=system.ping");
  await expect(
    page.getByRole("table", { name: "Background tasks", exact: true }),
  ).toBeVisible();
  await page.goto(`/admin/jobs?kind=system.ping&task=${taskID}`);
  const card = page.getByRole("region", {
    name: `Task ${taskID}`,
    exact: true,
  });
  // R-088: the retry is an edit entry, hidden below 768; staff retry from
  // 768, so a phone run checks it is hidden and retries at 768 × 1024.
  const retryHeading = card.getByRole("heading", {
    name: "Review and retry this task",
    exact: true,
  });
  const phone = page.viewportSize();
  if (phone && phone.width < 768) {
    await expect(card).toBeVisible();
    await expect(retryHeading).toBeHidden();
    await page.setViewportSize({ width: 768, height: 1024 });
  }
  await expect(retryHeading).toBeVisible();
  // Actions stay enabled and check on press (forms rule, FLOW231): without a
  // reason nothing is sent, and the reason field is marked and focused.
  let early = 0;
  const count = (request: { url: () => string; method: () => string }) => {
    if (
      new URL(request.url()).pathname === `/api/v1/admin/jobs/${taskID}/retry`
    )
      early++;
  };
  page.on("request", count);
  await card
    .getByRole("button", { name: "Queue another attempt", exact: true })
    .click();
  const reason = card.getByLabel("Reason for retry", { exact: true });
  await expect(reason).toHaveAttribute("aria-invalid", "true");
  await expect(reason).toBeFocused();
  page.off("request", count);
  expect(early).toBe(0);
  await card
    .getByLabel("Reason for retry", { exact: true })
    .fill("Connectivity checked; retrying the synthetic worker check.");
  const retry = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === `/api/v1/admin/jobs/${taskID}/retry` &&
      r.request().method() === "POST",
  );
  await card
    .getByRole("button", { name: "Queue another attempt", exact: true })
    .click();
  expect((await retry).status()).toBe(200);
  await expect(card).toHaveCount(0);
  if (phone && phone.width < 768) await page.setViewportSize(phone);
  // The filter row (card #573): a select applies as soon as it changes.
  await page
    .getByRole("search", { name: "Filter jobs" })
    .getByLabel("Task state", { exact: true })
    .selectOption("complete");
  await expect(page).toHaveURL(/[?&]state=complete(&|$)/);
  await expect(async () => {
    await page.goto(
      `/admin/jobs?state=complete&kind=system.ping&task=${taskID}`,
    );
    await expect(
      page.getByRole("region", { name: `Task ${taskID}`, exact: true }),
    ).toBeVisible();
  }).toPass({ timeout: 15000 });
  await expect(
    page
      .getByRole("region", { name: `Task ${taskID}`, exact: true })
      .getByText("Review and retry this task"),
  ).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/job-recovery-${device}.png`,
    fullPage: true,
  });
  await expect(
    card.getByRole("heading", { name: "Recorded task attempts", exact: true }),
  ).toBeVisible();
  const attempt = card
    .locator(".attempt-row")
    .filter({ hasText: "Run 2 · Attempt 1" });
  await expect(attempt).toBeVisible();
  await expect(attempt).toContainText("Completed");
  await secondaryCapture(page, "job-attempts", device);
}
