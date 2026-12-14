import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./identity-fixtures";

/**
 * Card #565: the account home, Saved items and Package alerts as their
 * canvas boards draw them, against the real API. Each page is checked for
 * axe violations and sideways scroll at the boards' three widths.
 */
async function qualify(page: Page, name: string) {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `${name} at ${String(width)} px scrolls sideways`,
    ).toBe(true);
    expect(
      (await new AxeBuilder({ page }).analyze()).violations,
      `${name} at ${String(width)} px`,
    ).toEqual([]);
  }
}

test("a new customer's account home, saved items and alerts start empty, and a saved game can be removed", async ({
  page,
  request,
}) => {
  await signIn(page, request, `account-home-${randomUUID()}@example.test`);
  await expect(
    page.getByRole("heading", { name: "Your account", level: 1 }),
  ).toBeVisible();
  // New account board state: one start panel, no wallet card or grid.
  await expect(
    page.getByRole("heading", { name: "Start with a game", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Browse games", exact: true }),
  ).toHaveAttribute("href", "/games");
  await expect(page.getByRole("heading", { name: "Wallet" })).toHaveCount(0);
  await qualify(page, "account home");

  await page.goto("/availability");
  await expect(
    page.getByRole("heading", { name: "No alerts yet.", exact: true }),
  ).toBeVisible();
  await qualify(page, "package alerts");

  await page.goto("/favorites");
  await expect(
    page.getByRole("heading", { name: "No saved offers yet.", exact: true }),
  ).toBeVisible();
  await qualify(page, "saved items (empty)");

  // Save a live game from its hub, then find and remove it here.
  const games = (await (
    await page.request.get("/api/v1/catalog/games")
  ).json()) as { games?: { slug: string; name: string; paused: boolean }[] };
  const game = games.games?.find((item) => !item.paused);
  if (!game) throw new Error("The browser fixture publishes no game");
  await page.goto(`/games/${game.slug}`);
  await page
    .getByRole("button", { name: "Save game to favorites", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Game saved to favorites" }),
  ).toBeDisabled();
  await page.getByRole("link", { name: "View favorites" }).click();
  await expect(
    page.getByRole("heading", { name: "Your saved offers", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: game.name, exact: true }),
  ).toHaveAttribute("href", `/games/${game.slug}`);
  await qualify(page, "saved items");
  await page
    .getByRole("button", { name: `Remove ${game.name}`, exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "No saved offers yet.", exact: true }),
  ).toBeVisible();
});
