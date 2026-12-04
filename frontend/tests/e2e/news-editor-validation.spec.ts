import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import { everySectionAxe } from "./section-axe";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import {
  emptyDefinition,
  articleDefaults,
  type Definition,
  type Draft,
} from "../../app/news/model";
import { fixtureSession } from "../fixtures/seller-offer/data";

let server: ViteDevServer;
let origin: string;
const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5XkAAAAASUVORK5CYII=",
  "base64",
);
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // Own dependency cache per spec and worker: a shared optimizer would
    // reload other specs' pages mid-test.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-news-editor-validation-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/news-editor", import.meta.url)),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    server: {
      host: "127.0.0.1",
      port: 0,
      fs: { allow: [fileURLToPath(new URL("../../../", import.meta.url))] },
    },
    logLevel: "error",
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string")
    throw new Error("Missing fixture server");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

async function open(
  page: Page,
  options: {
    width?: number;
    blank?: boolean;
    fail?: boolean;
    errors?: boolean;
    rejectSave?: boolean;
  } = {},
) {
  let row: Draft = {
    id,
    game_id: "synthetic-game",
    game_name: "Mobile Legends",
    schedule_state: "",
    version: 1,
    state: "draft",
    revision_id: "first",
    current_revision: "",
    scheduled_revision: "",
    scheduled_at: null,
    published_at: null,
    updated_at: "2026-10-26T00:00:00Z",
    definition: {
      ...emptyDefinition,
      title: "MLBB: New Hero Guide",
      slug: options.blank ? "" : "mlbb-new-hero-guide",
      author: options.blank
        ? ""
        : options.errors
          ? "x".repeat(121)
          : "Named editor",
      summary: "An original PLAYORA guide to the new hero.",
      source: options.errors ? "" : "Original PLAYORA article.",
      reviewed: !options.blank,
      blocks: [
        {
          kind: "paragraph",
          text: "Synthetic article for isolated verification.",
          level: 0,
          url: "",
          alt: "",
          source: "",
          items: [],
          headers: [],
          rows: [],
        },
      ],
    },
  };
  let publications = 0;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      endpoint = url.pathname;
    const send = (json: unknown, status = 200) =>
      route.fulfill({ status, json });
    if (endpoint.endsWith("/session")) return send(fixtureSession);
    if (request.method() === "PUT" && endpoint.includes("/artwork/")) {
      const imageID = endpoint.split("/").at(-2) ?? "";
      return send({
        id: imageID,
        asset: `/api/v1/artwork/${imageID}/wide`,
        purpose: "cover",
        width: 1,
        height: 1,
        focus_x: 50,
        focus_y: 50,
        variants: Object.fromEntries(
          ["wide", "card"].map((name) => [
            name,
            {
              width: 1,
              height: 1,
              size: png.length,
              content_type: "image/png",
              checksum: "synthetic",
            },
          ]),
        ),
      });
    }
    if (endpoint.includes("/artwork/"))
      return route.fulfill({ contentType: "image/png", body: png });
    if (endpoint.endsWith("/preview")) {
      const d = row.definition;
      const issues = [
        ...(!d.source.trim()
          ? [
              {
                path: "source",
                message: "Enter sources and rights before publication.",
              },
            ]
          : []),
        ...(d.author.length > 120
          ? [
              {
                path: "author",
                message:
                  "Author attribution must be 120 characters or fewer (currently 121).",
              },
            ]
          : []),
        ...(d.asset && !d.asset_alt
          ? [
              {
                path: "asset_alt",
                message: "Enter cover image description before publication.",
              },
            ]
          : []),
        ...(d.asset && !d.asset_source
          ? [
              {
                path: "asset_source",
                message:
                  "Enter cover image attribution / rights before publication.",
              },
            ]
          : []),
        ...(!d.reviewed
          ? [
              {
                path: "reviewed",
                message:
                  "Review accuracy, attribution and media rights before publication.",
              },
            ]
          : []),
      ];
      return send({ definition: d, issues });
    }
    if (endpoint.endsWith("/draft") && request.method() === "POST") {
      if (options.fail)
        return send(
          { code: "internal_error", message: "Draft save is unavailable." },
          503,
        );
      if (options.rejectSave) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        return send(
          {
            code: "article_invalid",
            message: "Article validation failed.",
            issues: [
              {
                path: "author",
                message:
                  "Author attribution must be 120 characters or fewer (currently 121).",
              },
            ],
          },
          422,
        );
      }
      const input = request.postDataJSON() as { definition: Definition };
      row = {
        ...row,
        version: row.version + 1,
        revision_id: `revision-${String(row.version + 1)}`,
        definition: articleDefaults(input.definition, id),
      };
      return send(row);
    }
    if (endpoint.endsWith("/publish") && request.method() === "POST") {
      publications++;
      return send({
        ...row,
        state: "published",
        current_revision: row.revision_id,
      });
    }
    if (endpoint.endsWith(`/news/${id}`)) return send(row);
    return send({ items: [], next: "" });
  });
  await page.setViewportSize({ width: options.width ?? 1280, height: 900 });
  await page.goto(`${origin}/admin/news/${id}`);
  // Below 768 the editor form is not shown (R-088); the record header is.
  await expect(
    (options.width ?? 1280) >= 768
      ? page.getByLabel("Title", { exact: true })
      : page.locator("h1.record-title"),
  ).toBeVisible();
  return { row: () => row, publications: () => publications };
}
async function capture(page: Page, name: string) {
  const folder = process.env.NEWS_SHOTS;
  if (!folder) return;
  await mkdir(folder, { recursive: true });
  await page.screenshot({
    path: path.join(folder, `${name}.png`),
    fullPage: true,
  });
}
const review = (page: Page) =>
  page.getByLabel(
    "I reviewed accuracy, attribution and all media rights for this revision",
  );

// Below 768 the admin is for reading (03 §6 breakpoints table; DESIGN §7.4).
// R-088 and Round 10 (H1): the record's header and the "Editing needs a
// larger screen." card stay; the form regions, the section tabs and the
// section content are not shown at all, even from a direct ?section= link,
// so a phone never sees a disabled form and nothing can be sent.
for (const width of [320, 390]) {
  test(`editor is read-only with its saved values and sends nothing at ${String(width)}`, async ({
    page,
  }) => {
    const state = await open(page, { width, errors: true });
    const version = state.row().version;
    await expect(
      page
        .getByRole("note")
        .filter({ hasText: "Editing needs a larger screen." }),
    ).toBeVisible();
    // The record header keeps the saved article readable.
    // Round 12 (L4): the record title is the page's h1.
    await expect(page.locator("h1.record-title")).toHaveText(/^Article/);
    await expect(
      page.locator(".record-shell").getByText("MLBB: New Hero Guide", {
        exact: true,
      }),
    ).toBeVisible();
    // Nothing to edit, save, review or publish is offered.
    await expect(page.getByLabel("Title", { exact: true })).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Save draft", exact: true }),
    ).toBeHidden();
    await expect(review(page)).toBeHidden();
    await expect(
      page.getByRole("link", { name: "Preview", exact: true }),
    ).toBeHidden();
    await expect(
      page.getByRole("link", { name: "Publication", exact: true }),
    ).toBeHidden();
    for (const section of ["preview", "publication"]) {
      const url = new URL(page.url());
      url.searchParams.set("section", section);
      await page.goto(url.toString());
      await expect(
        page
          .getByRole("note")
          .filter({ hasText: "Editing needs a larger screen." }),
      ).toBeVisible();
      await expect(
        page.getByLabel("Sources and rights", { exact: true }),
      ).toBeHidden();
      await expect(
        page.getByRole("button", { name: "Publish saved revision now" }),
      ).toBeHidden();
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await capture(page, `read-only-${String(width)}`);
    expect(state.row().version).toBe(version);
    expect(state.publications()).toBe(0);
  });
}
// D3 (round 12, L4): exactly one h1 per page state, locked below 768 and
// editable from 768. It is the record's title, and route focus lands on it
// after a client-side move into the record.
for (const width of [390, 1024]) {
  test(`the record title is the single h1 and takes route focus at ${String(width)}`, async ({
    page,
  }) => {
    await open(page, { width });
    await page.goto(`${origin}/admin/news`);
    await expect(page.locator("h1")).toHaveText(["News"]);
    await page.getByRole("link", { name: "Open the article" }).click();
    await expect(page).toHaveURL(`${origin}/admin/news/${id}`);
    const heading = page.locator("h1");
    await expect(heading).toHaveCount(1);
    await expect(heading).toHaveText(/^Article /);
    await expect(heading).toHaveClass(/record-title/);
    await expect(heading).toBeFocused();
  });
}

// D2 (round 29): the Write section, with its body blocks, is checked by axe
// at every editing width, so a section heading left at h3 under the record's
// h1 fails here.
for (const width of [768, 1024, 1440]) {
  test(`the Write section with its body blocks passes axe at ${String(width)}`, async ({
    page,
  }) => {
    await open(page, { width });
    await page.goto(`${origin}/admin/news/${id}?section=editor`);
    await expect(page.getByLabel("Title", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Article body", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".news-block").first()).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

for (const width of [768, 1280]) {
  test(`blank defaults are visible, editable and require save and preview at ${String(width)}`, async ({
    page,
  }) => {
    const state = await open(page, { width, blank: true });
    await page
      .locator(".news-editor-group > .disclosure-trigger")
      .filter({ hasText: "Article details" })
      .click();
    await expect(page.getByLabel("Article URL slug")).toHaveValue(
      "mlbb-new-hero-guide",
    );
    await expect(page.getByLabel("Author attribution")).toHaveValue(
      "PLAYORA Editorial Team",
    );
    await expect(review(page)).not.toBeChecked();
    await capture(page, `defaults-${String(width)}`);
    await page.getByLabel("Title", { exact: true }).fill("Updated title");
    await expect(page.getByLabel("Article URL slug")).toHaveValue(
      "mlbb-new-hero-guide",
    );
    await review(page).check();
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(page.getByText("Saved revision 2.")).toBeVisible();
    expect(state.row().definition.author).toBe("PLAYORA Editorial Team");
    await page.getByRole("link", { name: "Publication", exact: true }).click();
    const publish = page.getByRole("button", {
      name: "Publish saved revision now",
    });
    await expect(publish).toBeDisabled();
    await page.getByRole("link", { name: "Preview", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Updated title" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Publication", exact: true }).click();
    await page
      .getByLabel(
        "I previewed and approve this exact saved revision and publication change",
      )
      .check();
    await expect(publish).toBeEnabled();
    expect(state.publications()).toBe(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
  test(`correcting one publication field retains other errors and typing focus at ${String(width)}`, async ({
    page,
  }) => {
    await open(page, { width, errors: true });
    await page.getByRole("link", { name: "Preview", exact: true }).click();
    const source = page.getByLabel("Sources and rights", { exact: true });
    await expect(source).toBeFocused();
    await expect(page.getByLabel("Author attribution")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await capture(page, `errors-${String(width)}`);
    await source.fill("Original PLAYORA article.");
    await expect(source).toBeFocused();
    await expect(source).not.toHaveAttribute("aria-invalid");
    await expect(page.getByLabel("Author attribution")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await page.getByLabel("Author attribution").fill("PLAYORA Editorial Team");
    await expect(page.getByLabel("Author attribution")).toBeFocused();
    await expect(page.getByLabel("Author attribution")).not.toHaveAttribute(
      "aria-invalid",
    );
    await capture(page, `corrected-${String(width)}`);
    await page.getByRole("link", { name: "Publication", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Publish saved revision now" }),
    ).toBeDisabled();
  });
}

test("every news editor section keeps heading order (round 31)", async ({
  page,
}) => {
  await open(page);
  await everySectionAxe(page);
});
test("prepared uploaded cover reports separate description and credit errors", async ({
  page,
}) => {
  // The narrowest editing width; below 768 the editor is read-only.
  await open(page, { width: 768 });
  await page
    .locator(".news-editor-group > .disclosure-trigger")
    .filter({ hasText: "Cover" })
    .click();
  await page
    .getByLabel("Choose a replacement image")
    .setInputFiles({ name: "fixture.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Prepare image versions" }).click();
  await page.getByRole("button", { name: "Use this image" }).click();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Saved revision 2.")).toBeVisible();
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  const description = page.getByLabel("Cover image description");
  await expect(description).toBeFocused();
  await expect(description).toHaveAttribute("aria-invalid", "true");
  await expect(
    page.getByLabel("Cover image attribution / rights"),
  ).toHaveAttribute("aria-invalid", "true");
  await capture(page, "cover-errors-768");
  await description.fill("A synthetic cover for the hero guide.");
  await expect(description).toBeFocused();
  await page
    .getByLabel("Cover image attribution / rights")
    .fill("Original fixture artwork.");
  await review(page).check();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Saved revision 3.")).toBeVisible();
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "MLBB: New Hero Guide" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Check these article details" }),
  ).toHaveCount(0);
  await capture(page, "cover-preview-768");
});

test("save failure preserves edits and does not claim a saved revision", async ({
  page,
}) => {
  await open(page, { fail: true });
  await page
    .locator(".news-editor-group > .disclosure-trigger")
    .filter({ hasText: "Article details" })
    .click();
  await page.getByLabel("Author attribution").fill("Private draft author");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Refresh current article" }),
  ).toBeVisible();
  await expect(page.getByLabel("Author attribution")).toHaveValue(
    "Private draft author",
  );
  await expect(page.getByText("Saved revision 2.")).toHaveCount(0);
  await capture(page, "save-failure-1280");
});

test("delayed save errors focus the newly rejected field without restoring old findings", async ({
  page,
}) => {
  await open(page, { errors: true, rejectSave: true });
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  const source = page.getByLabel("Sources and rights", { exact: true });
  await expect(source).toBeFocused();
  await source.fill("Original PLAYORA article.");
  const author = page.getByLabel("Author attribution");
  await author.fill("z".repeat(121));
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(source).not.toHaveAttribute("aria-invalid");
  await expect(author).toBeFocused();
  await expect(author).toHaveAttribute("aria-invalid", "true");
  await expect(source).not.toHaveAttribute("aria-invalid");
  await capture(page, "delayed-error-focus-1280");
});
