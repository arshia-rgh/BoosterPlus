import { expect, type Page } from "@playwright/test";

/** The purchase review modal covers the page: close it before using the form behind. */
export async function closePurchaseReview(page: Page) {
  const review = page.locator("dialog.purchase-review[open]");
  await review.getByRole("button", { name: "Close form", exact: true }).click();
  await expect(review).toHaveCount(0);
}
