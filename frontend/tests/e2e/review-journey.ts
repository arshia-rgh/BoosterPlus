import { secondaryCapture } from "./secondary-capture";
import { expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { everySectionAxe } from "./section-axe";
export async function reviewJourney(
  admin: Page,
  buyer: Page,
  orderID: string,
  slug: string,
  device: string,
) {
  await buyer.goto(`/orders/${orderID}?section=progress`);
  await expect(buyer.getByLabel("Purchase rating")).toHaveValue("");
  await buyer.getByLabel("Purchase rating").selectOption("1");
  await buyer
    .getByLabel("Purchase feedback", { exact: true })
    .fill("Communication needs improvement. This is my honest experience.");
  await buyer.getByLabel("I accept this review publication policy").check();
  await buyer
    .getByRole("button", { name: "Submit review", exact: true })
    .click();
  await expect(
    buyer.getByText("Pending moderation · 1/5", { exact: true }),
  ).toBeVisible();
  const reviewHref = await buyer
    .getByRole("link", { name: "Review revision history", exact: true })
    .getAttribute("href");
  expect(reviewHref).toBeTruthy();
  await buyer.goto(`/games/${slug}/reviews`);
  await expect(
    buyer.getByText(
      "Communication needs improvement. This is my honest experience.",
      { exact: true },
    ),
  ).toHaveCount(0);
  await admin.goto("/admin/reviews");
  await admin
    .getByRole("link", { name: /Fulfillment journey game · 1\/5/ })
    .click();
  await admin
    .getByLabel("Internal moderation explanation")
    .fill("Private review note: constructive criticism complies with policy.");
  await secondaryCapture(admin, "review-draft", device);
  await admin.getByRole("link", { name: "History", exact: true }).click();
  await secondaryCapture(admin, "review-history", device);
  await admin
    .getByRole("link", { name: "Accepted policy", exact: true })
    .click();
  await secondaryCapture(admin, "review-policy", device);
  await admin
    .getByRole("link", { name: "Overview & moderation", exact: true })
    .click();
  await admin
    .getByLabel(
      "I checked this content against its accepted publication policy",
    )
    .check();
  await admin
    .getByRole("button", { name: "Publish customer review", exact: true })
    .click();
  await expect(
    admin.getByRole("button", { name: "Hide customer review", exact: true }),
  ).toBeVisible();
  await admin
    .getByLabel("Public PLAYORA response")
    .fill("Thank you for the feedback. We will improve communication.");
  await admin
    .getByLabel(
      "I checked this content against its accepted publication policy",
    )
    .check();
  await admin
    .getByRole("button", { name: "Publish staff response", exact: true })
    .click();
  await expect(
    admin.getByText(
      "Thank you for the feedback. We will improve communication.",
      { exact: true },
    ),
  ).toBeVisible();
  expect((await new AxeBuilder({ page: admin }).analyze()).violations).toEqual(
    [],
  );
  await everySectionAxe(admin);
  const publicResponse = await buyer.goto(`/games/${slug}/reviews`);
  expect(publicResponse?.status()).toBe(200);
  const html = await publicResponse?.text();
  expect(html).not.toContain(orderID);
  expect(html).not.toContain("Private review note:");
  await expect(
    buyer.getByText(
      "Communication needs improvement. This is my honest experience.",
      { exact: true },
    ),
  ).toBeVisible();
  // Staff responses sit in a disclosure on the review card (04 §8.3).
  await buyer
    .getByRole("button", { name: "PLAYORA response", exact: true })
    .click();
  await expect(
    buyer.getByText(
      "Thank you for the feedback. We will improve communication.",
      { exact: true },
    ),
  ).toBeVisible();
  expect((await new AxeBuilder({ page: buyer }).analyze()).violations).toEqual(
    [],
  );
  expect(
    await buyer.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await buyer.screenshot({
    path: `test-results/reviews-${device}.png`,
    fullPage: true,
  });
  await buyer.goto("/reviews");
  await buyer
    .getByRole("link", { name: /Fulfillment journey game · 1\/5/ })
    .click();
  expect((await new AxeBuilder({ page: buyer }).analyze()).violations).toEqual(
    [],
  );
  await everySectionAxe(buyer);
  await expect(buyer.getByText(/Private review note:/)).toHaveCount(0);
  await buyer.goto(`/orders/${orderID}?section=progress`);
  await buyer
    .getByRole("button", { name: "Edit and resubmit my review", exact: true })
    .click();
  await buyer
    .getByLabel("Purchase feedback", { exact: true })
    .fill("Updated honest feedback after the response.");
  await buyer.getByLabel("I accept this review publication policy").check();
  await buyer
    .getByRole("button", { name: "Submit review", exact: true })
    .click();
  await expect(
    buyer.getByText("Pending moderation · 1/5", { exact: true }),
  ).toBeVisible();
  await buyer
    .getByRole("button", { name: "Withdraw my review", exact: true })
    .click();
  // J7 (round 11): withdrawing asks first, in an alert dialog whose heading
  // takes focus; "Keep my review" is the primary.
  const confirmWithdraw = buyer.getByRole("alertdialog", {
    name: "Withdraw your review?",
  });
  await expect(confirmWithdraw.getByRole("heading")).toBeFocused();
  await confirmWithdraw
    .getByRole("button", { name: "Withdraw my review", exact: true })
    .click();
  await expect(confirmWithdraw).toHaveCount(0);
  await expect(
    buyer.getByText("Withdrawn · 1/5", { exact: true }),
  ).toBeVisible();
  await admin.goto(`/admin${reviewHref ?? "/reviews"}`);
  await expect(
    admin.getByText(
      "The customer withdrew this review. Staff cannot republish it.",
    ),
  ).toBeVisible();
  // R-088 (round 10, H1): below 768 an admin row's action menu is hidden;
  // staff act from 768, so a phone run checks the source links there.
  const phone = admin.viewportSize();
  if (phone && phone.width < 768)
    await admin.setViewportSize({ width: 768, height: 1024 });
  await admin.goto("/admin/media?state=ready");
  await expect(admin.getByRole("table", { name: "Media files" })).toBeVisible();
  await secondaryCapture(admin, "media-directory", device);
  // Card #573: the source record is a link in the row's Attachment cell;
  // pick a row whose file came from a conversation (the first row may be
  // an order's file).
  const fileRow = admin
    .locator("tr")
    .filter({
      has: admin.locator("a", { hasText: "Open authorized conversation" }),
    })
    .first();
  const conversation = fileRow.getByRole("link", {
    name: "Open authorized conversation",
    exact: true,
  });
  await expect(conversation).toBeVisible();
  await conversation.click();
  // Card #686: since the conversation rebuild (#568) the back link is named
  // "Media directory" (no arrow in its text); it still returns to the list.
  await expect(
    admin.getByRole("link", { name: "Media directory", exact: true }),
  ).toBeVisible();
  await secondaryCapture(admin, "media-conversation", device);
  await admin
    .getByRole("link", { name: "Media directory", exact: true })
    .click();
  await expect(admin).toHaveURL(/\/admin\/media\?state=ready$/);
  if (phone && phone.width < 768) await admin.setViewportSize(phone);
  await buyer.goto(`/games/${slug}/reviews`);
  await expect(
    buyer.getByText("Updated honest feedback after the response.", {
      exact: true,
    }),
  ).toHaveCount(0);
}
