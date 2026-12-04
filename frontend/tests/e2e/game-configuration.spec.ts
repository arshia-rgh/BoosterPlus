import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fixture } from "./identity-fixtures";
import { closePurchaseReview } from "./purchase-review";

// These are isolated published presentation templates, not live offers or prices.
for (const game of ["mlbb", "wow", "lol", "valorant", "dota", "wildrift"]) {
  test(`${game} configuration validates its published fields inside the persistent game shell`, async ({
    page,
  }, info) => {
    const slug = fixture(info.project.name, `discovery_${game}`);
    await page.goto(`/games/${slug}/boosting/custom`);
    const heading = page.getByRole("heading", { level: 1 });
    const identity = await heading.textContent();
    const mode = page.getByLabel("Mode (required)");
    if (game === "wildrift") {
      await expect(
        page.getByText("Ordering is paused for this game."),
      ).toBeVisible();
      await expect(mode).toBeDisabled();
      // D11: Continue is marked unavailable and named by the form's note,
      // like the incomplete climb's; pressing it moves focus to that note.
      const step = page.getByRole("button", { name: "Continue" });
      await expect(step).toHaveAttribute("aria-disabled", "true");
      await expect(step).toHaveAccessibleDescription(
        "This isn’t available to order right now.",
      );
      const url = page.url();
      await step.click({ force: true });
      await expect(
        page
          .getByRole("status")
          .filter({ hasText: "This isn’t available to order right now." }),
      ).toBeFocused();
      expect(page.url()).toBe(url);
    } else {
      await heading.evaluate((element) => {
        element.setAttribute("data-configuration-identity", "original");
      });
      await page.getByRole("button", { name: "Continue" }).click();
      // R-061: an early Continue names each missing Goal answer; a required
      // choice reads "Choose an option." (reviewed in rounds 4, 18 and 20).
      await expect(
        page.getByText("Choose an option.", { exact: true }),
      ).toBeVisible();
      await expect(page).not.toHaveURL(/step=review/);
      await expect(mode).toBeFocused();
      await expect(mode).toHaveAttribute("aria-invalid", "true");
      await expect(
        page.getByRole("link", { name: "Mode: Choose an option." }),
      ).toBeVisible();
      await mode.selectOption("solo");
      await page.getByRole("button", { name: "Continue" }).click();
      // R-062: Goal, then Details (?step=details), then Review.
      await expect(page).toHaveURL(/step=details/);
      await expect(heading).toHaveAttribute(
        "data-configuration-identity",
        "original",
      );
      await expect(heading).toHaveText(identity ?? "");
      await expect(
        page.getByRole("complementary", { name: "Selection summary" }),
      ).toContainText("Solo");
      await page
        .getByRole("button", { name: "Review order", exact: true })
        .click();
      await expect(page).toHaveURL(/step=review/);
      await expect(
        page.getByRole("link", { name: "Sign in to continue" }),
      ).toBeVisible();
      await closePurchaseReview(page);
      await page
        .getByRole("button", { name: "Edit choices", exact: true })
        .click();
      await expect(mode).toHaveValue("solo");
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
