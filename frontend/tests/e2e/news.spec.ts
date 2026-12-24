import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, enroll, fixture } from "./identity-fixtures";
async function capture(page: Page, name: string, desktop: boolean) {
  for (const width of desktop ? [1440, 768] : [393, 320]) {
    await page.setViewportSize({ width, height: 900 });
    // A button that has just become enabled fades its colours (controls.css);
    // axe must read the settled frame, not the fade (as shop-purchase.spec.ts).
    await page.waitForFunction(() =>
      document.getAnimations().every((a) => {
        const end = Number(a.effect?.getComputedTiming().endTime ?? 0);
        return a.playState !== "running" || !(end <= 1000);
      }),
    );
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const screenshot = await page.screenshot({
      path: `.cache/di12-news-${name}-${String(width)}.png`,
      fullPage: true,
    });
    const expectedWidth = await page.evaluate(
      () => innerWidth * devicePixelRatio,
    );
    expect(screenshot.readUInt32BE(16)).toBeLessThanOrEqual(
      Math.ceil(expectedWidth) + 1,
    );
    expect(
      await page.evaluate(
        () =>
          Math.max(
            document.body.scrollWidth,
            document.documentElement.scrollWidth,
          ) <= innerWidth,
      ),
    ).toBe(true);
  }
  // R-088 (round 10, H1): below 768 the admin is for reading, so editing
  // continues at 768 (the desktop loop already ends there).
  if (!desktop) await page.setViewportSize({ width: 768, height: 900 });
}
test("staff article draft, exact preview, publication, game reading, correction and unpublish", async ({
  page,
  request,
}, info) => {
  test.setTimeout(180000);
  await signIn(
    page,
    request,
    fixture(info.project.name, "newseditor"),
    "/admin/login",
  );
  await enroll(page);
  const id = fixture(info.project.name, "news_article"),
    slug = fixture(info.project.name, "news_slug"),
    game = fixture(info.project.name, "news_game");
  const source = new URLSearchParams({ game, q: id, state: "draft" });
  await page.goto(`/admin/news?${source.toString()}`);
  // The title search and the article type are URL state that history restores.
  const titleSearch = page.getByLabel("Search article title or reference");
  await titleSearch.fill("Other guide");
  await titleSearch.press("Enter");
  await expect(page).toHaveURL(/q=Other\+guide/);
  const type = page.getByRole("combobox", { name: "Article type" });
  await type.selectOption("patch");
  await expect(page).toHaveURL(/kind=patch/);
  await page.goBack();
  await expect(type).toHaveValue("");
  await expect(titleSearch).toHaveValue("Other guide");
  await page.goBack();
  await expect(titleSearch).toHaveValue(id);
  await page.goForward();
  await page.goForward();
  await expect(titleSearch).toHaveValue("Other guide");
  await expect(type).toHaveValue("patch");
  await page.goBack();
  await page.goBack();
  await expect(titleSearch).toHaveValue(id);
  await page.screenshot({
    path: `.cache/di15-news-filter-history-${info.project.name}.png`,
  });
  await page
    .getByRole("table", { name: "Articles", exact: true })
    .getByRole("link", { name: "Synthetic guide", exact: true })
    .click();
  await expect(page.locator(".news-editor-title")).toContainText(
    "Editorial fixture game",
  );
  if ((page.viewportSize()?.width ?? 1280) < 768) {
    // R-088: on a phone the article editor is read-only.
    await expect(
      page.getByText("Editing needs a larger screen.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("Title", { exact: true })).toBeHidden();
    // One way back on a phone: "News" above the title (#962).
    await expect(
      page.getByRole("link", { name: "Back to articles" }),
    ).toHaveCount(0);
    await expect(
      page
        .getByRole("navigation", { name: "Breadcrumb", exact: true })
        .getByRole("link", { name: "News", exact: true }),
    ).toHaveAttribute(
      "href",
      // In the list's own order.
      `/admin/news?${new URLSearchParams({ q: id, state: "draft", game }).toString()}`,
    );
    await page.setViewportSize({ width: 768, height: 900 });
  }
  await page
    .getByLabel("Title", { exact: true })
    .fill("Synthetic reader guide");
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Synthetic guide", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Write", exact: true }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Synthetic reader guide",
  );
  const cover = page.locator('.artwork-upload[data-purpose="cover"]');
  await cover
    .getByLabel("Replace image", { exact: true })
    .setInputFiles("tests/fixtures/proof.png");
  await cover
    .getByRole("button", { name: "Prepare image versions", exact: true })
    .click();
  await expect(
    cover.getByRole("button", { name: "Use this image", exact: true }),
  ).toBeEnabled();
  await cover
    .getByRole("button", { name: "Use this image", exact: true })
    .click();
  const artworkPath = await page.getByLabel("Cover image path").inputValue();
  expect(artworkPath).toMatch(/^\/api\/v1\/artwork\/[a-f0-9-]{36}\/wide$/);
  expect((await request.get(artworkPath)).status()).toBe(404);
  await page
    .getByLabel("Cover image description", { exact: true })
    .fill("Synthetic browser artwork");
  await page
    .getByLabel(
      "I reviewed accuracy, attribution and all media rights for this revision",
      { exact: true },
    )
    .check();
  await page
    .getByRole("button", { name: "Save draft", exact: true })
    .last()
    .click();
  await expect(page.getByText(/^Saved revision \d+\.$/)).toBeVisible();
  await capture(page, "editor", info.project.name === "desktop");
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  await expect(
    page.getByRole("article").getByRole("heading", {
      name: "Synthetic reader guide",
      exact: true,
    }),
  ).toBeVisible();
  await capture(page, "preview", info.project.name === "desktop");
  await page.getByRole("link", { name: "Publication", exact: true }).click();
  await page
    .getByLabel(
      "I previewed and approve this exact saved revision and publication change",
      { exact: true },
    )
    .check();
  await capture(page, "publication", info.project.name === "desktop");
  await page
    .getByRole("button", { name: "Publish saved revision now", exact: true })
    .click();
  await expect(
    page.getByText("The article is published.", { exact: true }),
  ).toBeVisible();
  // The editor's way back keeps the list's filters.
  await page
    .getByRole("link", { name: "Back to articles", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`q=${id}`));
  await expect(
    page.getByText(
      "No articles match these filters. Clear the filters or create a private draft.",
    ),
  ).toBeVisible();
  await page.goto(`/admin/catalog?game=${game}&section=catalog-offers`);
  await page
    .getByRole("button", { name: "Add featured offer", exact: true })
    .click();
  await page
    .getByLabel("Offer title", { exact: true })
    .fill("Featured editorial guide");
  await page
    .getByLabel("Offer description", { exact: true })
    .fill(
      "Read this reviewed fixture guide. Editorial content has no purchase price.",
    );
  await page.getByLabel("Offer type", { exact: true }).selectOption("news");
  await page.getByLabel("Published article", { exact: true }).selectOption(id);
  await expect(
    page.getByRole("heading", { name: "Synthetic reader guide", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "Read current published article (opens a new tab)",
      exact: true,
    }),
  ).toHaveAttribute("target", "_blank");
  await page
    .getByLabel("Starts at (UTC)", { exact: true })
    .fill(new Date(Date.now() - 3600000).toISOString());
  await page
    .getByLabel("Ends at (UTC)", { exact: true })
    .fill(new Date(Date.now() + 3600000).toISOString());
  await page
    .getByLabel("Include this offer when the catalog is published", {
      exact: true,
    })
    .check();
  await capture(page, "featured-editor", info.project.name === "desktop");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Changes saved.", { exact: true })).toBeVisible();
  const catalogSection = page.getByLabel("Catalog section", { exact: true });
  if (await catalogSection.isVisible())
    await catalogSection.selectOption({ label: "Review & publish" });
  else
    await page
      .getByRole("link", { name: "Review & publish", exact: true })
      .click();
  await page
    .getByLabel(
      "I verified the actual rank/option data, availability, prices and customer promises, including any win-rate terms.",
      { exact: true },
    )
    .check();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Changes saved.", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Preview saved draft", exact: true })
    .click();
  await expect(
    page.getByText("Publication checks passed.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Publish catalog", exact: true })
    .click();
  await expect(
    page.getByText("Catalog published.", { exact: true }),
  ).toBeVisible();
  await page.goto(`/games/${slug}`);
  // Card #560 (canvas GameHub, owner removal list): the hub's featured
  // offers are boosting, shop and accounts only, so a featured guide is
  // not among them. Card #641: the News tab shows a single one as its
  // highlight, without a price, below the News list.
  await expect(
    page.getByRole("heading", {
      name: "Featured editorial guide",
      exact: true,
    }),
  ).toHaveCount(0);
  await page
    .locator(".game-services")
    .getByRole("link", { name: /^News/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/games/${slug}/news`));
  const highlights = page.getByRole("region", { name: "News highlights" });
  await expect(
    highlights.getByRole("heading", {
      name: "Featured editorial guide",
      exact: true,
    }),
  ).toBeVisible();
  await expect(highlights.locator(".featured-row-price")).toHaveCount(0);
  if (info.project.name === "desktop") {
    // A lone highlight keeps one grid track; it never spans the row.
    const card = await highlights.locator("li").boundingBox();
    expect(card?.width ?? Infinity).toBeLessThan(400);
  }
  await capture(page, "featured-public", info.project.name === "desktop");
  await page
    .getByLabel("Search articles", { exact: true })
    .fill("Synthetic reader");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/q=Synthetic\+reader/);
  await capture(page, "index", info.project.name === "desktop");
  await page
    .getByRole("link", { name: "Synthetic reader guide", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Synthetic reader guide", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", {
      name: "Synthetic patch comparison",
      exact: true,
    }),
  ).toBeVisible();
  expect((await request.get(artworkPath)).status()).toBe(200);
  const delivered = await request.get(artworkPath);
  const etag = delivered.headers()["etag"];
  expect(etag).toBeTruthy();
  expect(
    (
      await request.get(artworkPath, {
        headers: { "If-None-Match": etag ?? "" },
      })
    ).status(),
  ).toBe(304);
  await capture(page, "article", info.project.name === "desktop");
  await page
    .getByRole("link", { name: "Back to news & guides", exact: false })
    .click();
  await expect(page.getByLabel("Search articles", { exact: true })).toHaveValue(
    "Synthetic reader",
  );
  await page.goto(`/admin/news/${id}`);
  await page
    .getByLabel("Article URL slug", { exact: true })
    .fill("synthetic-corrected-guide");
  await page
    .getByLabel(
      "I reviewed accuracy, attribution and all media rights for this revision",
      { exact: true },
    )
    .check();
  await page
    .getByRole("button", { name: "Save draft", exact: true })
    .last()
    .click();
  await expect(page.getByText(/^Saved revision \d+\.$/)).toBeVisible();
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  await expect(
    page.getByRole("article").getByRole("heading", {
      name: "Synthetic reader guide",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Publication", exact: true }).click();
  await page
    .getByLabel(
      "I previewed and approve this exact saved revision and publication change",
      { exact: true },
    )
    .check();
  await page
    .getByRole("button", { name: "Publish saved revision now", exact: true })
    .click();
  await expect(
    page.getByText("The article is published.", { exact: true }),
  ).toBeVisible();
  expect(
    (
      await request.get(artworkPath, {
        headers: { "If-None-Match": etag ?? "" },
      })
    ).status(),
  ).toBe(304);
  await page.goto(`/games/${slug}/news/synthetic-guide?q=Synthetic`);
  await expect(page).toHaveURL(
    new RegExp("synthetic-corrected-guide\\?q=Synthetic"),
  );
  await page.goto(`/admin/catalog?game=${game}&section=catalog-offers`);
  await expect(
    page.getByText(
      "This article has changed. The old featured revision is no longer shown. Review the current article before replacing it.",
      { exact: true },
    ),
  ).toBeVisible();
  await capture(page, "featured-revised", info.project.name === "desktop");
  await page.goto(`/games/${slug}/news/synthetic-corrected-guide?q=Synthetic`);
  await page.route("**/catalog-assets/game-placeholder.svg", async (route) => {
    await route.abort();
  });
  await page.reload();
  // R-073: shared key art is never an article's own picture, so an article
  // on the game placeholder shows no cover (and so no failed-art fallback).
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.locator('article.news-article img[src*="game-placeholder"]'),
  ).toHaveCount(0);
  await expect(
    page.getByText("Artwork unavailable", { exact: true }),
  ).toHaveCount(0);
  await capture(page, "fallback", info.project.name === "desktop");
  await page.goto(`/admin/news/${id}?section=publication`);
  await page
    .getByLabel(
      "I previewed and approve this exact saved revision and publication change",
      { exact: true },
    )
    .check();
  await page
    .getByRole("button", { name: "Unpublish article", exact: true })
    .click();
  await page
    .getByRole("alertdialog", { name: "Unpublish this article?" })
    .getByRole("button", { name: "Unpublish article", exact: true })
    .click();
  await expect(
    page.getByText("The article is unpublished.", { exact: true }),
  ).toBeVisible();
  expect(
    (
      await request.get(artworkPath, {
        headers: { "If-None-Match": etag ?? "" },
      })
    ).status(),
  ).toBe(404);
  await page.goto(`/games/${slug}/news/synthetic-guide?q=Synthetic`);
  await expect(
    page.getByRole("heading", {
      name: "This article is unavailable",
      exact: true,
    }),
  ).toBeVisible();
  await capture(page, "unavailable", info.project.name === "desktop");
  await page
    .getByRole("link", { name: "Back to news & guides", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "No matching articles", exact: true }),
  ).toBeVisible();
  // Schedule, cancel, archive and restore: each state offers only its own
  // changes (card #563).
  await page.goto(`/admin/news/${id}?section=preview`);
  await expect(
    page.getByText(
      "Saved revision preview checked; no publication validation issues.",
      { exact: true },
    ),
  ).toBeVisible();
  await page.getByRole("link", { name: "Publication", exact: true }).click();
  await page.getByRole("button", { name: "Schedule", exact: true }).click();
  await page
    .getByLabel("Publish at · UTC", { exact: true })
    .fill(new Date(Date.now() + 86_400_000).toISOString().slice(0, 16));
  const approve = page.getByLabel(
    "I previewed and approve this exact saved revision and publication change",
    { exact: true },
  );
  await approve.check();
  await page
    .getByRole("button", { name: "Schedule saved revision", exact: true })
    .click();
  await expect(
    page.getByText(/^Scheduled for .+ UTC · revision [a-f0-9]{8}\./),
  ).toBeVisible();
  await capture(page, "scheduled", info.project.name === "desktop");
  await expect(
    page.getByRole("button", { name: "Unpublish article", exact: true }),
  ).toHaveCount(0);
  await approve.check();
  await page
    .getByRole("button", { name: "Cancel scheduled publication", exact: true })
    .click();
  await expect(
    page.getByText("The schedule is cancelled.", { exact: true }),
  ).toBeVisible();
  await approve.check();
  await page
    .getByRole("button", { name: "Archive article", exact: true })
    .click();
  await page
    .getByRole("alertdialog", { name: "Archive this article?" })
    .getByRole("button", { name: "Archive article", exact: true })
    .click();
  await expect(
    page.getByText("The article is archived.", { exact: true }),
  ).toBeVisible();
  await approve.check();
  await page
    .getByRole("button", { name: "Restore as private draft", exact: true })
    .click();
  await expect(
    page.getByText("Restored as a private draft.", { exact: true }),
  ).toBeVisible();
  // An old revision opens under the history and returns to its row.
  await page.getByRole("link", { name: "History", exact: true }).click();
  const old = page.getByRole("button", { name: /^Preview revision \d+$/ });
  await old.last().click();
  await expect(
    page.getByRole("heading", { name: /^Revision \d+ · / }),
  ).toBeFocused();
  await capture(page, "old-revision", info.project.name === "desktop");
  await page
    .getByRole("button", { name: "Close preview", exact: true })
    .click();
  await expect(old.last()).toBeFocused();
});
