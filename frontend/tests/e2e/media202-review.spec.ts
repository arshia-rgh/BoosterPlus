import {
  expect,
  test,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type Plugin, type ViteDevServer } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import { BROKEN_SLOT, LIGHT_SLOT, V_PUBLIC } from "../fixtures/media202/ids";

// MEDIA202 rendered review: synthetic fixture, in-page API, no backend,
// account data, live upload, message or payment. Captures go to
// MEDIA202_CAPTURE_DIR (or the test output directory) for the senior designer.
const fixture = fileURLToPath(new URL("../fixtures/media202", import.meta.url));
const sample = readFileSync(
  fileURLToPath(new URL("../fixtures/media/sample-h264.mp4", import.meta.url)),
);

/** Answers HTTP Range like the production video route (206 + Content-Range). */
function sendVideo(request: IncomingMessage, response: ServerResponse) {
  const size = sample.length;
  response.setHeader("Accept-Ranges", "bytes");
  response.setHeader("Content-Type", "video/mp4");
  response.setHeader("Cache-Control", "no-store");
  let start = 0,
    end = size - 1;
  const range = request.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const from = match?.[1] ?? "",
      to = match?.[2] ?? "";
    if (from) {
      start = Number(from);
      if (to) end = Math.min(Number(to), size - 1);
    } else if (to) start = Math.max(0, size - Number(to));
    if (!match || (!from && !to) || start > end || start >= size) {
      response.statusCode = 416;
      response.setHeader("Content-Range", `bytes */${String(size)}`);
      response.end();
      return;
    }
    response.statusCode = 206;
    response.setHeader(
      "Content-Range",
      `bytes ${String(start)}-${String(end)}/${String(size)}`,
    );
  }
  response.setHeader("Content-Length", String(end - start + 1));
  if (request.method === "HEAD") response.end();
  else response.end(sample.subarray(start, end + 1));
}

/**
 * Deterministic synthetic screenshot per URL (portrait or landscape). Seller
 * uploads are portrait 1080 × 2400-style screenshots (R1-05 contain check);
 * `light` renders a pale picture (Video chip contrast).
 */
function picture(path: string, label: string, light = false) {
  let hash = 7;
  for (const char of path) hash = (hash * 31 + char.charCodeAt(0)) % 100003;
  const hue = 100 + (hash % 80),
    portrait = path.includes("/media/") || hash % 2 === 0;
  const [w, h] = portrait ? [540, 1200] : [1200, 675];
  const tail = path.replace(/[^a-z0-9]/gi, "").slice(-4);
  const [from, to, ink] = light
    ? [
        `hsl(${String(hue)} 40% 92%)`,
        `hsl(${String(hue + 30)} 45% 80%)`,
        "#16301f",
      ]
    : [
        `hsl(${String(hue)} 45% 16%)`,
        `hsl(${String(hue + 30)} 50% 34%)`,
        "#f1f7f2",
      ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(w)}" height="${String(h)}" viewBox="0 0 ${String(w)} ${String(h)}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><rect x="4%" y="3%" width="92%" height="6%" rx="12" fill="#e7c78a" opacity="0.55"/><rect x="4%" y="91%" width="92%" height="6%" rx="12" fill="#e7c78a" opacity="0.55"/><circle cx="${String(w * 0.72)}" cy="${String(h * 0.3)}" r="${String(Math.min(w, h) * 0.18)}" fill="#e7c78a" opacity="0.35"/><text x="50%" y="52%" fill="${ink}" font-family="sans-serif" font-size="${String(Math.round(w / 14))}" text-anchor="middle">${label} · ${tail}</text></svg>`;
}

// Media are element requests (img/video), not fetch calls: serve them here.
const media: Plugin = {
  name: "media202-media",
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      if (request.method !== "GET" && request.method !== "HEAD") {
        next();
        return;
      }
      const path = new URL(request.url ?? "/", "http://review").pathname;
      const video =
        /^\/api\/v1\/(?:videos\/([0-9a-f-]{36})|(?:admin\/)?media\/videos\/([^/]+)\/content)$/.exec(
          path,
        );
      const image =
        /^\/api\/v1\/(?:accounts\/[^/]+\/images\/(\d)|admin\/artwork\/[^/]+\/(?:wide|card|thumb)|(?:admin\/)?media\/[^/]+\/content)$/.exec(
          path,
        );
      if (!video && !image) {
        next();
        return;
      }
      if (path.includes("dead") || image?.[1] === String(BROKEN_SLOT)) {
        response.statusCode = 404;
        response.end();
        return;
      }
      if (video) {
        sendVideo(request, response);
        return;
      }
      response.setHeader("Content-Type", "image/svg+xml");
      response.setHeader("Cache-Control", "no-store");
      response.end(
        picture(
          path,
          path.includes("/artwork/")
            ? "Listing picture"
            : path.includes("/media/")
              ? "Seller upload"
              : `Screenshot ${image?.[1] ?? ""}`,
          image?.[1] === String(LIGHT_SLOT),
        ),
      );
    });
  },
};

let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    plugins: [media],
    cacheDir: fileURLToPath(
      new URL(
        `../../.cache/media202-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fixture,
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    // MEDIA211: pre-bundle the lazily imported converter so a mid-run
    // dependency discovery never reloads a fixture page.
    optimizeDeps: { include: ["mediabunny"] },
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
    throw new Error("Missing review address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

/** 390 × 844 runs in the touch (mobile) project; the others on desktop. */
const viewports = [
  { width: 320, height: 640, project: "desktop" },
  { width: 390, height: 844, project: "mobile" },
  { width: 768, height: 1024, project: "desktop" },
  { width: 1280, height: 800, project: "desktop" },
] as const;
type Viewport = (typeof viewports)[number];
function only(info: TestInfo, viewport: Viewport) {
  test.skip(
    info.project.name !== viewport.project,
    `${String(viewport.width)} px belongs to the ${viewport.project} project`,
  );
}

async function load(page: Page, view: string, query = "") {
  await page.goto(`${origin}/?view=${view}${query}`);
  await page.waitForFunction(() => document.body.dataset.ready, undefined, {
    timeout: 60000,
  });
  const state = await page.evaluate(() => [
    document.body.dataset.ready ?? "",
    document.body.dataset.error ?? "",
  ]);
  expect(state, "scripted fixture states").toEqual(["true", ""]);
}
/** Eager pictures finished (loaded or failed) and fonts ready before capture. */
async function settled(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.loading !== "lazy")
      .every((image) => image.complete),
  );
}
const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
async function accessible(page: Page) {
  // Audit the settled page, not a frame of a 150 ms fade (the viewer and
  // each item fade in); mid-fade text blends below 4.5:1.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
}
function capturePath(
  info: TestInfo,
  engine: string,
  name: string,
  width: number,
) {
  const file = `${name}-${String(width)}${engine === "chromium" ? "" : `-${engine}`}.png`;
  const directory = process.env.MEDIA202_CAPTURE_DIR;
  return directory ? `${directory}/${file}` : info.outputPath(file);
}
/**
 * Page capture. Fixed top-layer dialogs (the viewer, the sell dialog) are
 * captured viewport-only (`fullPage: false`): a page-height capture offsets
 * the top layer (round-1 B1).
 */
async function shot(
  page: Page,
  info: TestInfo,
  engine: string,
  name: string,
  width: number,
  { fullPage = true }: { fullPage?: boolean } = {},
) {
  await settled(page);
  await page.screenshot({
    path: capturePath(info, engine, name, width),
    fullPage,
  });
}
/** Capture of one element (finding re-captures), scrolled into view. */
async function shotOf(
  locator: Locator,
  info: TestInfo,
  engine: string,
  name: string,
  width: number,
) {
  await settled(locator.page());
  await locator.scrollIntoViewIfNeeded();
  await locator.screenshot({ path: capturePath(info, engine, name, width) });
}
/** Moves keyboard focus with Tab until `target` has it (focus-visible). */
async function tabTo(page: Page, target: Locator, limit = 30) {
  for (let i = 0; i < limit; i++) {
    if (await target.evaluate((element) => element === document.activeElement))
      return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Keyboard focus never reached the target");
}
/**
 * Rendered text lines of an element (1 = no label wrapping). Only text-node
 * boxes count: a Range over the element also returns its child elements'
 * boxes (e.g. the "×" span), whose tops differ from the glyph line by a few
 * pixels and were miscounted as a second line. Boxes on the same line (tops
 * within half a line) count once; a wrapped line is a full line lower.
 */
const lineCount = (target: Locator) =>
  target.evaluate((element) => {
    const tops: number[] = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent?.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects())
        if (
          rect.width > 0 &&
          !tops.some((top) => Math.abs(top - rect.top) < rect.height / 2)
        )
          tops.push(rect.top);
    }
    return tops.length;
  });
/** Focuses `target` with keyboard modality (so :focus-visible applies). */
async function keyboardFocus(page: Page, target: Locator) {
  await target.focus();
  await page.keyboard.press("Shift+Tab");
  await tabTo(page, target);
}
const focusVisible = (target: Locator) =>
  target.evaluate((element) => element.matches(":focus-visible"));
const loaded = (page: Page, name: string) =>
  expect
    .poll(() =>
      page
        .getByRole("img", { name, exact: true })
        .first()
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
/** Whether this engine decodes the H.264 sample (Playwright Chromium may not). */
const h264 = (page: Page) =>
  page.evaluate(
    () =>
      document
        .createElement("video")
        .canPlayType('video/mp4; codecs="avc1.42E01E"') !== "",
  );

const slot = (page: Page, group: string, index: number) =>
  page.locator(`[data-group="${group}"] .media-slot`).nth(index);

/* ------------------------------------------------------------------------ */
/* Every review surface at every viewport: roles/states, a11y, reflow, capture. */

/** Captures one round-1 finding's screen: `r1-XX-<desc>-<width>.png`. */
type Take = (name: string, target?: Locator) => Promise<void>;
type Surface = {
  view: string;
  check: (page: Page, width: number) => Promise<void>;
  /** Round-1 finding re-captures at the viewport where each was found. */
  findings?: (page: Page, width: number, take: Take) => Promise<void>;
};
const surfaces: Surface[] = [
  {
    view: "detail-pictures",
    async check(page) {
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: "Mythic account · Collector collection",
        }),
      ).toBeVisible();
      // Up to three tiles; every tile opens the viewer at its own picture.
      const gallery = page.getByRole("region", { name: "Account gallery" });
      await expect(gallery.getByRole("button")).toHaveCount(3);
      for (const value of [1, 2, 3])
        await expect(
          gallery.getByRole("button", {
            name: `Open picture ${String(value)} of 3`,
          }),
        ).toBeVisible();
    },
  },
  {
    view: "detail-video",
    async check(page) {
      const gallery = page.getByRole("region", { name: "Account gallery" });
      await expect(gallery.getByRole("button")).toHaveCount(3);
      await expect(
        gallery.getByRole("button", { name: "Open all 5 pictures" }),
      ).toBeVisible();
      await expect(
        gallery.getByRole("button", { name: "Play video" }),
      ).toBeVisible();
      await expect(gallery.getByText("2:41", { exact: true })).toBeVisible();
    },
  },
  {
    view: "detail-video-only",
    async check(page) {
      const gallery = page.getByRole("region", { name: "Account gallery" });
      await expect(gallery.getByRole("button")).toHaveCount(2);
      await expect(
        gallery.getByRole("button", { name: "Play video" }),
      ).toBeVisible();
    },
  },
  {
    view: "detail-none",
    async check(page) {
      await expect(page.getByText("No screenshots provided")).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Account gallery" }),
      ).toHaveCount(0);
    },
  },
  {
    view: "detail-failures",
    async check(page) {
      // R-070 (round 7): a screenshot that fails leaves the gallery (no
      // frame, label, thumbnail or viewer item); the picture that loads and
      // the video remain.
      const gallery = page.getByRole("region", { name: "Account gallery" });
      await expect(gallery.getByRole("button")).toHaveCount(2);
      await expect(
        gallery.getByRole("button", { name: "Open picture 1 of 2" }),
      ).toBeVisible();
    },
  },
  {
    view: "cards",
    async check(page) {
      const cards = page.locator(".account-card");
      await expect(cards).toHaveCount(5);
      // The chip is readable card text, never aria-hidden.
      await expect(page.getByText("Video", { exact: true })).toHaveCount(3);
      await expect(
        cards.nth(4).getByText("Video", { exact: true }),
      ).toBeVisible();
      await expect(
        cards.nth(0).getByText("Video", { exact: true }),
      ).toBeVisible();
      await expect(
        cards.nth(1).getByText("Video", { exact: true }),
      ).toHaveCount(0);
      await expect(
        cards.nth(2).getByText("Video", { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: /View account/ }),
      ).toHaveCount(5);
    },
    async findings(page, width, take) {
      // B4: the Video chip stays readable over a light picture.
      if (width === 390)
        await take(
          "cards-video-chip-light",
          page.locator(".account-card").nth(4),
        );
    },
  },
  {
    view: "slots",
    async check(page) {
      for (let i = 0; i < 4; i++)
        await expect(slot(page, "empty", i)).toHaveAttribute(
          "data-phase",
          "empty",
        );
      await expect(
        page.locator('[data-group="empty"]').getByLabel("Profile: Add picture"),
      ).toBeAttached();
      // Profile and the skins video are both required uploads.
      const required = page
        .locator('[data-group="empty"]')
        .getByText("Required", { exact: true });
      await expect(required).toHaveCount(2);
      for (const tag of await required.all()) await expect(tag).toBeVisible();

      const profile = slot(page, "invalid", 0);
      await expect(profile).toContainText("Add a profile picture.");
      await expect(profile.locator("input[type=file]")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
      // R1-07: each client error shows once, under the title; the status
      // line carries upload state only.
      for (const [index, message] of [
        [1, "Choose a JPEG, PNG or WebP picture."],
        [2, "Picture is larger than 4 MB."],
        [3, "Choose an MP4 or MOV video."],
      ] as const) {
        const card = slot(page, "invalid", index);
        await expect(card.locator(".media-slot-error")).toHaveText(message);
        await expect(card.getByText(message, { exact: true })).toHaveCount(1);
        await expect(card.locator(".media-slot-status")).not.toContainText(
          message,
        );
      }

      const uploading = slot(page, "uploading", 0);
      await expect(uploading).toContainText("Uploading 42%");
      await expect(uploading.getByRole("progressbar")).toHaveAttribute(
        "value",
        "42",
      );
      await expect(
        uploading.getByRole("button", { name: "Cancel", exact: true }),
      ).toBeVisible();
      const replacing = slot(page, "uploading", 1);
      await expect(replacing).toHaveAttribute("data-replacing", "true");
      await expect(replacing).toContainText("Replacing… 30%");
      await expect(
        replacing.getByRole("button", { name: "Cancel replacement" }),
      ).toBeVisible();
      await expect(slot(page, "uploading", 2)).toContainText("Checking file");
      const video = slot(page, "uploading", 3);
      // R1-12: one separator between percent and amount.
      await expect(video.locator(".media-slot-status")).toHaveText(
        "Uploading 42% · 5.3 of 12.5 MB",
      );
      await expect(video.getByRole("button", { name: "Pause" })).toBeVisible();
      // R1-01: without a decodable frame the card shows the video glyph and
      // the file name, never an empty black box.
      await expect(video.locator(".media-slot-placeholder svg")).toBeVisible();
      await expect(video.locator(".media-slot-filename")).toHaveText(
        "elite-skins.mp4",
      );
      await expect(video.locator(".media-slot-preview video")).toBeHidden();

      const paused = slot(page, "interrupted", 0);
      await expect(paused.locator(".media-slot-status")).toHaveText(
        "Paused · 42% · 4 of 9.5 MB",
      );
      await expect(paused.locator(".media-slot-filename")).toBeVisible();
      await expect(
        paused.getByRole("button", { name: "Resume" }),
      ).toBeVisible();
      await expect(slot(page, "interrupted", 1)).toContainText(
        "Waiting for connection · 42%",
      );

      const delayed = slot(page, "checks", 0);
      await expect(delayed).toContainText("Check delayed. We’ll keep trying.");
      await expect(
        delayed.getByRole("button", { name: "Retry check" }),
      ).toBeVisible();
      await expect(slot(page, "checks", 1)).toContainText("Ready ✓");
      const ready = slot(page, "checks", 3);
      await expect(ready).toContainText("2:41");
      // Inline play needs a decodable preview; otherwise the glyph stays.
      if (await h264(page))
        await expect(
          ready.getByRole("button", {
            name: "Play Video of Elite and higher skins",
          }),
        ).toBeVisible();
      else await expect(ready.locator(".media-slot-play")).toBeVisible();

      await expect(slot(page, "problems", 0)).toContainText(
        "Not accepted. Unsupported or damaged file.",
      );
      const uncertain = slot(page, "problems", 1);
      await expect(uncertain).toContainText("Removal not confirmed.");
      // R1-16: the uncertain removal is dimmed like Removing.
      expect(
        Number(
          await uncertain
            .locator(".media-slot-preview img")
            .evaluate((image) => getComputedStyle(image).opacity),
        ),
      ).toBeLessThanOrEqual(0.5);
      await expect(
        uncertain.getByRole("button", { name: "Retry removal" }),
      ).toBeVisible();
      const rejectedVideo = slot(page, "problems", 2);
      await expect(rejectedVideo).toContainText("Too long.");
      // A rejected video carries the warning glyph and its file name too.
      await expect(rejectedVideo.locator(".media-slot-filename")).toHaveText(
        "long-video.mp4",
      );
      const stopped = slot(page, "problems", 3);
      await expect(stopped).toContainText("Upload stopped at 42%.");
      await expect(
        stopped.getByRole("button", { name: "Retry" }),
      ).toBeVisible();

      const reopened = slot(page, "reopened", 0);
      await expect(reopened).toContainText("Upload stopped at 42%.");
      await expect(reopened.getByText("Choose the same file")).toBeVisible();
    },
    async findings(page, width, take) {
      if (width !== 320 && width !== 1280) return;
      await take("r1-01-video-no-frame-slots", slot(page, "uploading", 3));
      await take("r1-01-video-no-frame-paused", slot(page, "interrupted", 0));
      await take("r1-01-video-no-frame-rejected", slot(page, "problems", 2));
      if (width !== 1280) return;
      await take(
        "r1-07-slot-errors-once",
        page.locator('[data-group="invalid"]'),
      );
      await take(
        "r1-12-progress-separator",
        page.locator('[data-group="uploading"]'),
      );
      await take("r1-16-removal-uncertain-dimmed", slot(page, "problems", 1));
    },
  },
  {
    view: "seller-media",
    async check(page) {
      const section = page.getByRole("region", { name: "Seller media" });
      // R1-06: current slots are cards; replaced files sit in one closed
      // disclosure of compact rows.
      await expect(section.locator(".sell-media-card")).toHaveCount(4);
      const replaced = section.locator(".disclosure.sell-replaced");
      await expect(replaced.locator(":scope > .disclosure-trigger")).toHaveText(
        "Replaced files (2)",
      );
      await expect(replaced).not.toHaveAttribute("data-open", /.*/);
      await expect(section).toContainText("PNG · 1.2 MB · 1080 × 2400");
      await expect(section).toContainText("MP4 · 182 MB · 2:41");
      // R1-08: no Ready chips in read-only seller panels.
      await expect(section.getByText("Ready ✓")).toHaveCount(0);
      await expect(
        section.getByRole("button", { name: "View Profile", exact: true }),
      ).toBeVisible();
      await expect(
        replaced.getByRole("button", {
          name: "Download Profile (replaced)",
          includeHidden: true,
        }),
      ).toHaveCount(1);
      // R1-05: seller screenshots are contained, not cropped.
      expect(
        await section
          .getByRole("img", { name: "Profile — seller picture" })
          .evaluate((image) => getComputedStyle(image).objectFit),
      ).toBe("contain");
      // Inline seller video plays, or shows the designed private-video failure.
      if (await h264(page))
        await expect(
          section.getByLabel("Video of Elite and higher skins — seller video"),
        ).toBeVisible();
      else
        await expect(section.getByText("Video can’t play here.")).toBeVisible();
      await loaded(page, "Profile — seller picture");
    },
    async findings(page, width, take) {
      if (width !== 1280) return;
      const section = page.getByRole("region", { name: "Seller media" });
      await take(
        "r1-05-seller-media-contain",
        section.locator(".sell-media-grid"),
      );
      await section
        .locator(".disclosure.sell-replaced > .disclosure-trigger")
        .click();
      const replaced = section.locator(".disclosure.sell-replaced");
      await expect(replaced).toHaveAttribute("data-open", "");
      // A replaced file still being checked shows only "Not ready".
      const checking = replaced.locator(".sell-replaced-row").filter({
        hasText: "Any other",
      });
      await expect(checking).toContainText("Not ready");
      await expect(checking.getByRole("button")).toHaveCount(0);
      await expect(checking.locator("img")).toHaveCount(0);
      await take("r1-06-seller-media-replaced", section);
    },
  },
  {
    view: "seller-media-partial",
    async check(page) {
      const section = page.getByRole("region", { name: "Seller media" });
      await expect(
        section.getByText("Earlier screenshots are in Messages."),
      ).toBeVisible();
      await expect(section.getByText("Not provided")).toBeVisible();
      await expect(section.getByText("Not ready")).toBeVisible();
      await expect(section.getByText("Not accepted")).toBeVisible();
      await expect(
        section.getByRole("button", { name: /^Download/ }),
      ).toHaveCount(1);
    },
  },
  {
    view: "listing-empty",
    async check(page, width) {
      await expect(
        page.getByRole("heading", { name: "Listing media", exact: true }),
      ).toBeVisible();
      await expect(page.getByLabel("Thumbnail: Add picture")).toBeAttached();
      await expect(page.getByLabel("Picture 1: Add picture")).toBeAttached();
      await expect(page.getByLabel("Video: Add video")).toBeAttached();
      if (width >= 1024)
        await expect(
          page.getByRole("complementary", { name: "Seller originals" }),
        ).toBeVisible();
      else
        // R1-06: the count is the current provided files only.
        await expect(
          page.locator(".disclosure.listing-originals > .disclosure-trigger"),
        ).toHaveText("Seller originals (3)");
    },
  },
  {
    view: "listing-full",
    async check(page) {
      await expect(
        page.locator("ol.listing-media-pictures > li[data-picture-id]"),
      ).toHaveCount(4);
      await expect(
        page.getByRole("button", { name: "Move picture 1 up" }),
      ).toBeDisabled();
      await expect(
        page.getByRole("button", { name: "Move picture 4 down" }),
      ).toBeDisabled();
      await expect(page.getByLabel("Replace Thumbnail")).toBeAttached();
      await expect(page.getByLabel("Picture 5: Add picture")).toHaveCount(0);
      const video = page.locator(".listing-media-staff .media-slot").last();
      await expect(video).toContainText("Ready ✓");
      await expect(video).toContainText("2:41");
    },
    async findings(page, width, take) {
      if (width === 1280) {
        await take("r1-04-listing-video", page.locator(".listing-media-video"));
        await take(
          "r1-11-pictures-grid",
          page.locator("ol.listing-media-pictures"),
        );
        const aside = page.getByRole("complementary", {
          name: "Seller originals",
        });
        await take("r1-08-originals-meta", aside);
        await aside
          .locator(".disclosure.sell-replaced > .disclosure-trigger")
          .click();
        await take("r1-06-seller-originals-replaced", aside);
      }
      if (width === 320) {
        await take(
          "r1-11-picture-actions",
          page.locator("ol.listing-media-pictures > li").first(),
        );
        const originals = page.locator(".disclosure.listing-originals");
        // The outer disclosure's own summary (the nested "Replaced files"
        // disclosure has a summary too).
        const summary = originals.locator(":scope > .disclosure-trigger");
        await expect(summary).toHaveText("Seller originals (3)");
        await expect(summary.locator(":scope > .icon")).toBeVisible();
        await take("r1-09-originals-marker", summary);
        await originals.locator(":scope > .disclosure-trigger").click();
        await originals
          .locator(".disclosure.sell-replaced > .disclosure-trigger")
          .click();
        await take("r1-06-seller-originals-replaced", originals);
      }
    },
  },
  {
    view: "listing-legacy",
    async check(page) {
      await expect(
        page.getByRole("heading", { name: "Earlier pictures (6)" }),
      ).toBeVisible();
      // A publish attempt lists the issue and shows it inline at the gallery.
      const link = page
        .getByRole("list", { name: "Fields to check" })
        .getByRole("link", {
          name: "Earlier pictures: Keep up to 4 pictures.",
        });
      await expect(link).toBeVisible();
      await expect(
        page.locator(".listing-media-earlier .field-error"),
      ).toHaveText("Keep up to 4 pictures.");
      // The summary link moves focus to the earlier gallery.
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
      });
      await link.click();
      await expect(
        page.getByRole("region", { name: "Earlier pictures (6)" }),
      ).toBeFocused();
      await expect(
        page.getByRole("button", { name: /^Remove earlier picture/ }),
      ).toHaveCount(6);
      await expect(
        page.getByText("Earlier picture 1 · Card picture"),
      ).toBeVisible();
    },
  },
  {
    view: "listing-blocked",
    async check(page) {
      await expect(
        page.getByRole("link", { name: "Thumbnail: Add a thumbnail." }),
      ).toBeVisible();
      await expect(page.getByLabel("Thumbnail: Add picture")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
    },
  },
  {
    view: "listing-owned",
    async check(page) {
      await expect(page.getByText(/Seller originals/)).toHaveCount(0);
      await expect(
        page.locator("ol.listing-media-pictures > li[data-picture-id]"),
      ).toHaveCount(4);
    },
  },
  {
    view: "listing-codec",
    async check(page) {
      // R1-10: the shorter warning sits inside the Video card, under its title.
      const video = page.getByRole("article", { name: "Video", exact: true });
      await expect(video.locator(".media-slot-warning")).toHaveText(
        "This video isn’t H.264, so some browsers can’t play it. Upload an H.264 MP4.",
      );
      await expect(
        video.getByLabel("Replace Video"),
      ).toHaveAccessibleDescription(/This video isn’t H\.264/);
      await expect(page.getByText(/isn’t H\.264/)).toHaveCount(0);
    },
    async findings(page, width, take) {
      if (width !== 1280) return;
      const video = page.locator(".listing-media-video");
      await take("r1-04-listing-codec-video", video);
      await take("r1-10-codec-warning-in-card", video);
    },
  },
  {
    view: "listing-uploading",
    async check(page) {
      const video = page.locator(".listing-media-staff .media-slot").last();
      await expect(video).toContainText("Uploading 42%");
      await expect(video.getByRole("button", { name: "Pause" })).toBeVisible();
    },
    async findings(page, width, take) {
      if (width === 320)
        await take(
          "r1-01-video-no-frame-listing-uploading",
          page.locator(".listing-media-video"),
        );
    },
  },
  {
    view: "listing-preview",
    async check(page) {
      await expect(
        page.getByRole("heading", { name: "Customer preview · private draft" }),
      ).toBeVisible();
      await expect(
        page.getByText("Account card preview · private"),
      ).toBeVisible();
      await expect(page.locator(".account-video-chip")).toHaveText("Video");
      await expect(
        page
          .getByRole("group", { name: "Choose screenshot" })
          .getByRole("button", { name: "Video", exact: true }),
      ).toBeVisible();
    },
  },
  {
    view: "news-article",
    async check(page) {
      await expect(
        page.getByLabel("Season 34 reward skins shown in the lobby"),
      ).toBeAttached();
      await expect(page.getByText("Video unavailable.").first()).toBeVisible();
      await expect(
        page.locator("figure.news-video figcaption").first(),
      ).toHaveText("Season 34 rewards · PLAYORA Editorial Team");
    },
    async findings(page, width, take) {
      if (width !== 320) return;
      // B5: the article video at 320, playable and unavailable.
      const figures = page.locator("figure.news-video");
      await take("news-article-video-playable", figures.first());
      await take("news-article-video-unavailable", figures.last());
    },
  },
  {
    // MEDIA211 (warnings only): heavy and advisory notes in news blocks.
    view: "news-streaming",
    async check(page) {
      const block = (n: number) =>
        page.locator(`[data-block-index="${String(n)}"]`);
      await expect(block(0).locator(".media-slot-warning")).toHaveText(
        "At about 27 Mbit/s, this video needs a faster connection than many customers have. Export it at 720p and about 2 Mbit/s, then upload it again.",
      );
      await expect(block(1).locator(".media-slot-warning")).toHaveText(
        "At about 4 Mbit/s, this video may buffer on slower connections. For more reliable playback, use 720p at about 2 Mbit/s.",
      );
    },
    async findings(page, width, take) {
      if (width !== 1280 && width !== 390) return;
      const block = (n: number) =>
        page.locator(`[data-block-index="${String(n)}"]`);
      await take("media211-news-heavy", block(0));
      await take("media211-news-advisory", block(1));
    },
  },
  {
    view: "news-editor",
    async check(page) {
      const block = (n: number) =>
        page.locator(`[data-block-index="${String(n)}"]`);
      await expect(
        page.getByRole("link", {
          name: "Video: Upload a video for this block.",
        }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", {
          name: "Video description: Describe this video in 1–300 characters.",
        }),
      ).toBeVisible();
      await expect(block(1)).toContainText("Upload a video for this block.");
      await expect(block(2)).toContainText(
        "Wait for the video to finish, then save.",
      );
      await expect(block(2)).toContainText("Uploading 42%");
      await expect(block(3)).toContainText("Video is still being checked.");
      // One line says it (card #563), not the panel's own line as well.
      await expect(
        block(3).getByText("Checking file", { exact: true }),
      ).toHaveCount(0);
      await expect(block(4)).toContainText("Ready ✓");
      await expect(block(4)).not.toContainText("This video isn’t H.264");
      await expect(block(5).locator(".media-slot-warning")).toHaveText(
        "This video isn’t H.264, so some browsers can’t play it. Upload an H.264 MP4.",
      );
      await expect(block(5).getByLabel("Video description")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
    },
    async findings(page, width, take) {
      if (width !== 1280) return;
      const block = (n: number) =>
        page.locator(`[data-block-index="${String(n)}"]`);
      await take("r1-01-video-no-frame-news", block(2));
      await take("r1-04-news-video", block(1));
      await take("r1-10-news-codec-warning", block(5));
    },
  },
];

for (const viewport of viewports)
  for (const surface of surfaces)
    test(`${surface.view} at ${String(viewport.width)}px`, async ({
      page,
      browserName,
    }, info) => {
      only(info, viewport);
      test.setTimeout(120000);
      await page.setViewportSize(viewport);
      await load(page, surface.view);
      await surface.check(page, viewport.width);
      expect(await noOverflow(page)).toBe(true);
      await accessible(page);
      await shot(page, info, browserName, surface.view, viewport.width);
      if (surface.findings)
        await surface.findings(page, viewport.width, async (name, target) => {
          if (target)
            await shotOf(target, info, browserName, name, viewport.width);
          else await shot(page, info, browserName, name, viewport.width);
        });
    });

/* ------------------------------------------------------------------------ */
/* The account page's own viewer (AccountDetail board, card #562). */

for (const viewport of viewports)
  test(`account viewer steps, zooms and gives the focus back at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    await page.setViewportSize(viewport);
    await load(page, "detail-video");
    const gallery = page.getByRole("region", { name: "Account gallery" });
    const first = gallery.getByRole("button", { name: "Open picture 1 of 5" });
    await keyboardFocus(page, first);
    expect(await focusVisible(first)).toBe(true);
    await page.keyboard.press("Enter");
    const viewer = page.getByRole("dialog", { name: "Account media" });
    const status = viewer.getByRole("status");
    const previous = viewer.getByRole("button", { name: "Previous" });
    const next = viewer.getByRole("button", { name: "Next" });
    await expect(status).toHaveText("Picture 1 of 5");
    await expect(viewer.getByText("1 of 5", { exact: true })).toBeVisible();
    await expect(previous).toBeDisabled();
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await shot(page, info, browserName, "account-viewer", viewport.width, {
      fullPage: false,
    });

    const picture = viewer.locator(".media-viewer-item img");
    await page.keyboard.press("=");
    await expect(picture).toHaveAttribute("style", /scale\(1\.5\)/);
    await page.keyboard.press("0");
    await expect(picture).toHaveAttribute("style", /scale\(1\)/);
    if (viewport.project === "desktop") {
      await picture.click();
      await expect(picture).toHaveAttribute("style", /scale\(2\)/);
      await picture.click();
      await expect(picture).toHaveAttribute("style", /scale\(1\)/);
    }

    await tabTo(page, next);
    expect(await focusVisible(next)).toBe(true);
    // The video is second, as on the page; stepping to it doesn't start it.
    await page.keyboard.press("Enter");
    await expect(status).toHaveText("Video, 2 of 5");
    expect(
      await viewer.evaluate(
        (dialog) => dialog.querySelector("video")?.paused ?? true,
      ),
    ).toBe(true);
    await accessible(page);
    await page.keyboard.press("End");
    await expect(status).toHaveText("Picture 5 of 5");
    await expect(next).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(first).toBeFocused();

    const all = gallery.getByRole("button", { name: "Open all 5 pictures" });
    await all.click();
    await expect(status).toHaveText("Picture 3 of 5");
    await viewer.getByRole("button", { name: "Close" }).click();
    await expect(viewer).toBeHidden();
    await expect(all).toBeFocused();
    const play = gallery.getByRole("button", { name: "Play video" });
    await play.click();
    await expect(status).toHaveText("Video, 2 of 5");
    await page.keyboard.press("Escape");
    await expect(play).toBeFocused();
  });

/* ------------------------------------------------------------------------ */
/* Viewer interactions, on the full-screen viewer that staff and sellers use. */

for (const viewport of viewports) {
  test(`viewer keyboard, zoom and focus return at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    await page.setViewportSize(viewport);
    await load(page, "gallery-video");
    const opener = page.getByRole("button", {
      name: "Open picture 1 in viewer",
    });
    await opener.click();
    const viewer = page.getByRole("dialog", { name: "Account media" });
    await expect(viewer).toBeVisible();
    await expect(
      viewer.getByRole("group", { name: "Picture 1 of 5" }),
    ).toBeFocused();
    const status = viewer.getByRole("status");
    await expect(status).toHaveText("Picture 1 of 5");
    await expect(
      viewer.getByRole("button", { name: "Previous" }),
    ).toBeDisabled();
    await expect(viewer.getByRole("button", { name: "Next" })).toBeEnabled();
    await expect(viewer.getByText("1 / 5")).toBeVisible();
    const strip = viewer.getByRole("group", { name: "Choose item" });
    await expect(strip.getByRole("button")).toHaveCount(5);
    await expect(
      strip.getByRole("button", { name: "Picture 1" }),
    ).toHaveAttribute("aria-current", "true");
    await expect(strip.getByRole("button", { name: "Video" })).toBeVisible();
    if (viewport.width === 320)
      expect(
        await strip.evaluate((e) => e.scrollWidth > e.clientWidth),
        "thumbnail strip scrolls inside itself",
      ).toBe(true);
    // Page scroll is locked while the viewer is open.
    expect(
      await page.evaluate(() => document.documentElement.style.overflow),
    ).toBe("hidden");
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await shot(page, info, browserName, "viewer-picture", viewport.width, {
      fullPage: false,
    });

    await page.keyboard.press("ArrowRight");
    await expect(status).toHaveText("Picture 2 of 5");
    await expect(
      strip.getByRole("button", { name: "Picture 2" }),
    ).toHaveAttribute("aria-current", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(status).toHaveText("Picture 1 of 5");
    await page.keyboard.press("End");
    await expect(status).toHaveText("Video, 5 of 5");
    await expect(viewer.getByRole("button", { name: "Next" })).toBeDisabled();
    await expect(
      viewer.getByRole("button", { name: "Previous" }),
    ).toBeEnabled();
    await expect(viewer.getByRole("group", { name: "Zoom" })).toHaveCount(0);
    // Arriving at the video by navigation never autoplays it.
    expect(
      await viewer.evaluate(
        (dialog) => dialog.querySelector("video")?.paused ?? true,
      ),
    ).toBe(true);
    await page.keyboard.press("Home");
    await expect(status).toHaveText("Picture 1 of 5");

    const picture = viewer.locator(".media-viewer-item img");
    await page.keyboard.press("=");
    await expect(picture).toHaveAttribute("style", /scale\(1\.5\)/);
    await page.keyboard.press("=");
    await expect(picture).toHaveAttribute("style", /scale\(2\)/);
    await expect(
      viewer.getByRole("button", { name: "Fit to screen" }),
    ).toBeEnabled();
    await shot(page, info, browserName, "viewer-zoom2", viewport.width, {
      fullPage: false,
    });
    for (let i = 0; i < 4; i++) await page.keyboard.press("=");
    await expect(picture).toHaveAttribute("style", /scale\(4\)/);
    await expect(
      viewer.getByRole("button", { name: "Zoom in" }),
    ).toBeDisabled();
    await shot(page, info, browserName, "viewer-zoom4", viewport.width, {
      fullPage: false,
    });
    await page.keyboard.press("-");
    await expect(picture).toHaveAttribute("style", /scale\(3\.5\)/);
    await page.keyboard.press("0");
    await expect(picture).toHaveAttribute("style", /scale\(1\)/);
    await expect(
      viewer.getByRole("button", { name: "Fit to screen" }),
    ).toBeDisabled();
    await expect(
      viewer.getByRole("button", { name: "Zoom out" }),
    ).toBeDisabled();
    if (viewport.project === "desktop") {
      // Desktop click toggles Fit ↔ 2×; the buttons reach 4×.
      await picture.click();
      await expect(picture).toHaveAttribute("style", /scale\(2\)/);
      await picture.click();
      await expect(picture).toHaveAttribute("style", /scale\(1\)/);
    }
    // Zoom resets when the item changes.
    await viewer.getByRole("button", { name: "Zoom in" }).click();
    await viewer.getByRole("button", { name: "Next" }).click();
    await expect(status).toHaveText("Picture 2 of 5");
    await expect(picture).toHaveAttribute("style", /scale\(1\)/);

    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(opener).toBeFocused();
    // The scroll lock goes just after focus is back, so wait for it.
    await expect
      .poll(() => page.evaluate(() => document.documentElement.style.overflow))
      .toBe("");

    const full = page.getByRole("button", { name: "View full screen" });
    await full.click();
    await expect(viewer).toBeVisible();
    await viewer.getByRole("button", { name: "Close viewer" }).click();
    await expect(viewer).toBeHidden();
    await expect(full).toBeFocused();
  });

  test(`viewer video playback or designed failure at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    await page.setViewportSize(viewport);
    await load(page, "gallery-video");
    const gallery = page.getByRole("region", { name: "Account screenshots" });
    await gallery.getByRole("button", { name: "Video", exact: true }).click();
    const play = gallery.getByRole("button", { name: "Play video" });
    await expect(play).toBeVisible();
    await expect(gallery.locator("figcaption")).toHaveText("Video · 2:41");
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await shot(
      page,
      info,
      browserName,
      "detail-video-selected",
      viewport.width,
    );

    await play.click();
    const viewer = page.getByRole("dialog", { name: "Account media" });
    await expect(viewer).toBeVisible();
    await expect(viewer.getByRole("status")).toHaveText("Video, 5 of 5");
    await expect(viewer.getByRole("button", { name: "Next" })).toBeDisabled();
    const playable = await h264(page);
    info.annotations.push({
      type: "h264",
      description: playable
        ? "engine decodes H.264: playback asserted"
        : "engine lacks H.264: designed failure asserted",
    });
    if (playable) {
      const video = viewer.getByLabel(
        "Mythic account · Collector collection — video",
      );
      await expect(video).toBeFocused();
      await expect
        .poll(() =>
          video.evaluate((element: HTMLVideoElement) => element.readyState),
        )
        .toBeGreaterThanOrEqual(2);
      // Opening by activating the video starts it (a user gesture).
      await expect
        .poll(
          () =>
            video.evaluate(
              (element: HTMLVideoElement) =>
                element.currentTime > 0 || element.ended,
            ),
          { timeout: 10000 },
        )
        .toBe(true);
    } else {
      await expect(viewer.getByRole("alert")).toContainText(
        "Video can’t play here.",
      );
      await expect(
        viewer.getByRole("button", { name: "Try again" }),
      ).toBeVisible();
    }
    await shot(page, info, browserName, "viewer-video", viewport.width, {
      fullPage: false,
    });
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(play).toBeFocused();
  });

  test(`viewer picture and video failures at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    await page.setViewportSize(viewport);
    await load(page, "gallery-failures");
    await page.getByRole("button", { name: "View full screen" }).click();
    const viewer = page.getByRole("dialog", { name: "Account media" });
    await page.keyboard.press("End");
    // R-070: the failed picture is not a viewer item.
    await expect(viewer.getByRole("status")).toHaveText("Video, 2 of 2");
    const failure = viewer.getByRole("alert");
    await expect(failure).toContainText("Video can’t play here.");
    await accessible(page);
    await shot(
      page,
      info,
      browserName,
      "viewer-video-failure",
      viewport.width,
      {
        fullPage: false,
      },
    );
    await viewer.getByRole("button", { name: "Try again" }).click();
    // The same unavailable stream fails again with the same designed state,
    // and focus stays in the viewer on the new Try again button.
    await expect(failure).toContainText("Video can’t play here.");
    await expect(
      viewer.getByRole("button", { name: "Try again" }),
    ).toBeFocused();
    // R-070: the picture that failed in the gallery is not offered here.
    const choose = viewer.getByRole("group", { name: "Choose item" });
    await expect(choose.getByRole("button")).toHaveCount(2);
    await expect(choose.getByRole("button", { name: "Picture 2" })).toHaveCount(
      0,
    );
    await choose.getByRole("button", { name: "Picture 1" }).click();
    await expect(viewer.getByRole("status")).toHaveText("Picture 1 of 2");
    await shot(
      page,
      info,
      browserName,
      "viewer-picture-failure",
      viewport.width,
      { fullPage: false },
    );
  });
}

for (const viewport of viewports.filter((v) => [390, 1280].includes(v.width)))
  test(`viewer under reduced motion at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(viewport);
    await load(page, "gallery-video");
    await page
      .getByRole("button", { name: "Open picture 1 in viewer" })
      .click();
    const viewer = page.getByRole("dialog", { name: "Account media" });
    await expect(viewer).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("=");
    const item = viewer.locator(".media-viewer-item");
    expect(await item.evaluate((e) => getComputedStyle(e).animationName)).toBe(
      "none",
    );
    expect(
      await item
        .locator("img")
        .evaluate((e) => getComputedStyle(e).transitionDuration),
    ).toBe("0s");
    await shot(
      page,
      info,
      browserName,
      "viewer-reduced-motion",
      viewport.width,
      { fullPage: false },
    );
  });

/* ------------------------------------------------------------------------ */
/* Admin seller media: viewer, one-click download, preparing and failure. */

for (const viewport of viewports)
  test(`seller media viewer and downloads at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    await page.setViewportSize(viewport);
    await load(page, "seller-media");
    const section = page.getByRole("region", { name: "Seller media" });
    const view = section.getByRole("button", {
      name: "View Profile",
      exact: true,
    });
    await view.click();
    const viewer = page.getByRole("dialog", {
      name: "My Mythic account seller media",
    });
    await expect(viewer).toBeVisible();
    await expect(viewer.getByRole("status")).toHaveText("Picture 1 of 5");
    await expect(
      viewer.getByRole("group", { name: "Choose item" }).getByRole("button"),
    ).toHaveCount(5);
    // accessible() audits the settled viewer: the video thumb's duration is
    // now --text-muted (champagne is money-only, D1) and fails mid-fade.
    await accessible(page);
    await shot(page, info, browserName, "seller-media-viewer", viewport.width, {
      fullPage: false,
    });
    await page.keyboard.press("Escape");
    await expect(view).toBeFocused();

    const download = page.waitForEvent("download");
    await section
      .getByRole("button", { name: "Download Profile", exact: true })
      .click();
    await download;
    await expect(
      section.getByRole("button", { name: "Download Profile", exact: true }),
    ).toBeEnabled();

    await load(page, "seller-media", "&download=hang");
    await page
      .getByRole("button", { name: "Download Video of Elite and higher skins" })
      .click();
    const preparing = page.getByRole("button", { name: "Preparing…" });
    await expect(preparing).toBeDisabled();
    await expect(preparing).toHaveAttribute("aria-busy", "true");
    await shot(
      page,
      info,
      browserName,
      "seller-media-download-preparing",
      viewport.width,
    );

    await load(page, "seller-media", "&download=fail");
    const video = page.getByRole("button", {
      name: "Download Video of Elite and higher skins",
    });
    await video.click();
    await expect(page.getByRole("alert")).toHaveText(
      "Download failed. Try again.",
    );
    await expect(video).toBeEnabled();
    await shot(
      page,
      info,
      browserName,
      "seller-media-download-failed",
      viewport.width,
    );
  });

/* ------------------------------------------------------------------------ */
/* Listing media: ordering keeps focus; seller originals column vs disclosure. */

for (const viewport of viewports)
  test(`listing media ordering and seller originals at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    await page.setViewportSize(viewport);
    await load(page, "listing-full");
    const items = page.locator(
      "ol.listing-media-pictures > li[data-picture-id]",
    );
    const second = await items.nth(1).getAttribute("data-picture-id");
    await page.getByRole("button", { name: "Move picture 2 up" }).click();
    await expect(items.first()).toHaveAttribute(
      "data-picture-id",
      second ?? "",
    );
    // The moved picture is now first: focus stays on its remaining move action.
    await expect(
      page.getByRole("button", { name: "Move picture 1 down" }),
    ).toBeFocused();
    await shot(page, info, browserName, "listing-reordered", viewport.width);

    if (viewport.width >= 1024) {
      const column = page.getByRole("complementary", {
        name: "Seller originals",
      });
      await expect(column).toBeVisible();
      await expect(column.getByText("Not provided")).toBeVisible();
      return;
    }
    const disclosure = page.locator(".disclosure.listing-originals");
    await expect(disclosure).not.toHaveAttribute("data-open", /.*/);
    // Its own summary: the nested "Replaced files" disclosure has one too.
    await disclosure.locator(":scope > .disclosure-trigger").click();
    await expect(disclosure).toHaveAttribute("data-open", "");
    const replaced = disclosure.locator(".disclosure.sell-replaced");
    await expect(replaced.locator(":scope > .disclosure-trigger")).toHaveText(
      "Replaced files (3)",
    );
    await expect(replaced).not.toHaveAttribute("data-open", /.*/);
    await expect(disclosure.getByText("Not provided")).toBeVisible();
    await expect(
      disclosure.getByRole("button", { name: /^Download / }).first(),
    ).toBeVisible();
    // Every View names its slot, matching the submission panel.
    await expect(
      disclosure.getByRole("button", { name: "View Profile", exact: true }),
    ).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await shot(
      page,
      info,
      browserName,
      "listing-originals-open",
      viewport.width,
    );
  });

/* ------------------------------------------------------------------------ */
/* News article video and the review server's Range support. */

for (const viewport of viewports.filter((v) => [390, 1280].includes(v.width)))
  test(`news video playback or designed failure at ${String(viewport.width)}px`, async ({
    page,
  }, info) => {
    only(info, viewport);
    await page.setViewportSize(viewport);
    await load(page, "news-article");
    const video = page.getByLabel("Season 34 reward skins shown in the lobby");
    if (await h264(page)) {
      await expect
        .poll(() =>
          video.evaluate((element: HTMLVideoElement) => element.readyState),
        )
        .toBeGreaterThanOrEqual(1);
      // Muted only for this check; the article player itself is never muted.
      await video.evaluate(async (element: HTMLVideoElement) => {
        element.muted = true;
        await element.play();
      });
      await expect
        .poll(() =>
          video.evaluate(
            (element: HTMLVideoElement) =>
              element.readyState >= 2 &&
              (element.currentTime > 0 || element.ended),
          ),
        )
        .toBe(true);
      await expect(page.getByText("Video unavailable.")).toHaveCount(1);
    } else {
      info.annotations.push({
        type: "h264",
        description: "engine lacks H.264: designed failure asserted",
      });
      await expect(page.getByText("Video unavailable.")).toHaveCount(2);
    }
  });

test("review server answers video Range requests with 206", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "one server check is enough");
  const url = `${origin}/api/v1/videos/${V_PUBLIC}`;
  const part = await page.request.get(url, {
    headers: { Range: "bytes=0-99" },
  });
  expect(part.status()).toBe(206);
  expect(part.headers()["content-range"]).toBe(
    `bytes 0-99/${String(sample.length)}`,
  );
  expect((await part.body()).length).toBe(100);
  const whole = await page.request.get(url);
  expect(whole.status()).toBe(200);
  expect(whole.headers()["accept-ranges"]).toBe("bytes");
  expect((await whole.body()).equals(sample)).toBe(true);
  const tail = await page.request.get(url, { headers: { Range: "bytes=-10" } });
  expect(tail.status()).toBe(206);
  expect((await tail.body()).equals(sample.subarray(sample.length - 10))).toBe(
    true,
  );
});

/* ------------------------------------------------------------------------ */
/* Round 2 evidence (DESIGN_REVIEW_ROUND1 B1–B5). */

for (const viewport of viewports)
  test(`viewer keyboard focus on every control at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    test.setTimeout(120000);
    await page.setViewportSize(viewport);
    await load(page, "gallery-video");
    const opener = page.getByRole("button", {
      name: "Open picture 1 in viewer",
    });
    // Opened from the keyboard, so every control shows :focus-visible.
    await keyboardFocus(page, opener);
    await page.keyboard.press("Enter");
    const viewer = page.getByRole("dialog", { name: "Account media" });
    await expect(viewer).toBeVisible();
    const strip = viewer.getByRole("group", { name: "Choose item" });
    const focus = async (target: Locator, name: string) => {
      await tabTo(page, target);
      await expect(target).toBeFocused();
      expect(await focusVisible(target), `${name} shows focus`).toBe(true);
      await shot(page, info, browserName, name, viewport.width, {
        fullPage: false,
      });
    };
    await focus(
      viewer.getByRole("button", { name: "Zoom in" }),
      "viewer-focus-zoom-in",
    );
    await page.keyboard.press("Enter");
    await expect(viewer.locator(".media-viewer-item img")).toHaveAttribute(
      "style",
      /scale\(1\.5\)/,
    );
    await focus(
      viewer.getByRole("button", { name: "Zoom out" }),
      "viewer-focus-zoom-out",
    );
    await focus(
      viewer.getByRole("button", { name: "Fit to screen" }),
      "viewer-focus-fit",
    );
    await focus(
      viewer.getByRole("button", { name: "Close viewer" }),
      "viewer-focus-close",
    );
    await page.keyboard.press("ArrowRight");
    await expect(viewer.getByRole("status")).toHaveText("Picture 2 of 5");
    await focus(
      viewer.getByRole("button", { name: "Previous" }),
      "viewer-focus-previous",
    );
    await focus(
      strip.getByRole("button", { name: "Picture 3" }),
      "viewer-focus-thumbnail",
    );
    await focus(
      viewer.getByRole("button", { name: "Next" }),
      "viewer-focus-next",
    );
    if (viewport.width === 320) {
      // The strip scrolls inside itself; the page never scrolls sideways.
      await strip.evaluate((element) => {
        element.scrollLeft = element.scrollWidth;
      });
      expect(await strip.evaluate((e) => e.scrollLeft > 0)).toBe(true);
      expect(await noOverflow(page)).toBe(true);
      await shot(page, info, browserName, "viewer-strip-overflow", 320, {
        fullPage: false,
      });
    }
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(opener).toBeFocused();
    expect(await focusVisible(opener)).toBe(true);
    await shot(
      page,
      info,
      browserName,
      "viewer-closed-focus-return",
      viewport.width,
      { fullPage: false },
    );
  });

/** Dialog scenes: step 2 slot states inside the real sell dialog (B2). */
const dialogScenes: {
  scene: string;
  check: (dialog: Locator) => Promise<void>;
}[] = [
  {
    scene: "uploading",
    async check(dialog) {
      const profile = dialog.getByRole("article", { name: "Profile" });
      await expect(profile.locator(".media-slot-status")).toHaveText(
        "Uploading 42%",
      );
      await expect(profile.getByRole("progressbar")).toHaveAttribute(
        "value",
        "42",
      );
      const seasons = dialog.getByRole("article", {
        name: "All seasons match & win rate",
      });
      await expect(seasons).toHaveAttribute("data-replacing", "true");
      await expect(seasons).toContainText("Replacing… 30%");
      await expect(
        seasons.getByRole("button", { name: "Cancel replacement" }),
      ).toBeVisible();
      await expect(
        dialog.getByRole("article", { name: "Any other" }),
      ).toContainText("Checking file");
      const video = dialog.getByRole("article", {
        name: "Video of Elite and higher skins",
      });
      await expect(video.locator(".media-slot-status")).toHaveText(
        "Uploading 42% · 5.3 of 12.5 MB",
      );
      await expect(video.locator(".media-slot-filename")).toHaveText(
        "elite-skins.mp4",
      );
      await expect(video.getByRole("button", { name: "Pause" })).toBeVisible();
    },
  },
  {
    scene: "interrupted",
    async check(dialog) {
      const seasons = dialog.getByRole("article", {
        name: "All seasons match & win rate",
      });
      await expect(seasons).toContainText("Check delayed. We’ll keep trying.");
      await expect(
        seasons.getByRole("button", { name: "Retry check" }),
      ).toBeVisible();
      await expect(
        dialog.getByRole("article", { name: "Any other" }),
      ).toContainText("Not accepted.");
      const video = dialog.getByRole("article", {
        name: "Video of Elite and higher skins",
      });
      await expect(video.locator(".media-slot-status")).toHaveText(
        "Paused · 42% · 4 of 9.5 MB",
      );
      await expect(video.getByRole("button", { name: "Resume" })).toBeVisible();
    },
  },
  {
    scene: "waiting",
    async check(dialog) {
      const seasons = dialog.getByRole("article", {
        name: "All seasons match & win rate",
      });
      await expect(seasons).toContainText("Removal not confirmed.");
      await expect(
        seasons.getByRole("button", { name: "Retry removal" }),
      ).toBeVisible();
      await expect(
        dialog.getByRole("article", {
          name: "Video of Elite and higher skins",
        }),
      ).toContainText("Waiting for connection · 42%");
    },
  },
  {
    scene: "stopped",
    async check(dialog) {
      const video = dialog.getByRole("article", {
        name: "Video of Elite and higher skins",
      });
      await expect(video).toContainText("Upload stopped at 42%.");
      await expect(video.getByRole("button", { name: "Retry" })).toBeVisible();
    },
  },
  {
    scene: "throttled",
    async check(dialog) {
      await expect(
        dialog
          .getByRole("article", { name: "Video of Elite and higher skins" })
          .locator(".media-slot-status"),
      ).toHaveText(
        "Too many uploads. Continuing shortly · 42% · 5.3 of 12.5 MB",
      );
    },
  },
  {
    scene: "rejected",
    async check(dialog) {
      const other = dialog.getByRole("article", { name: "Any other" });
      await expect(
        other.getByText("Choose a JPEG, PNG or WebP picture.", {
          exact: true,
        }),
      ).toHaveCount(1);
      const video = dialog.getByRole("article", {
        name: "Video of Elite and higher skins",
      });
      await expect(video).toContainText("Not accepted. Too long.");
      await expect(video.getByText("Choose another")).toBeVisible();
    },
  },
  {
    scene: "ready",
    async check(dialog) {
      await expect(
        dialog.locator(".media-slot-chip", { hasText: "Ready ✓" }),
      ).toHaveCount(4);
      await expect(
        dialog.getByRole("article", {
          name: "Video of Elite and higher skins",
        }),
      ).toContainText("2:41");
    },
  },
  {
    scene: "reopened",
    async check(dialog) {
      await expect(
        dialog.getByLabel(
          "Choose the same file for Video of Elite and higher skins",
        ),
      ).toBeEnabled();
      await expect(
        dialog.getByRole("article", {
          name: "Video of Elite and higher skins",
        }),
      ).toContainText("Upload stopped at 42%.");
    },
  },
  {
    scene: "reopened-resumed",
    async check(dialog) {
      const video = dialog.getByRole("article", {
        name: "Video of Elite and higher skins",
      });
      // The same file continues from the confirmed offset, not from 0 %.
      await expect(video.locator(".media-slot-status")).toHaveText(
        "Uploading 52% · 5 of 9.5 MB",
      );
      await expect(video).not.toContainText("different file");
    },
  },
  {
    scene: "needs-information",
    async check(dialog) {
      const profile = dialog.getByRole("article", { name: "Profile" });
      await expect(profile.getByText("Replace", { exact: true })).toBeVisible();
      await expect(profile.getByLabel("Replace Profile")).toBeEnabled();
      await expect(profile.getByRole("button", { name: "Remove" })).toHaveCount(
        0,
      );
      await expect(
        dialog.locator(".sell-requested-compact > .disclosure-trigger"),
      ).toContainText("Requested changes");
    },
  },
];

for (const width of [320, 1280] as const)
  for (const { scene, check } of dialogScenes)
    test(`sell dialog ${scene} slots at ${String(width)}px`, async ({
      page,
      browserName,
    }, info) => {
      test.skip(info.project.name !== "desktop", "desktop widths");
      test.setTimeout(120000);
      await page.setViewportSize({ width, height: 800 });
      await load(page, "sell-dialog", `&scene=${scene}`);
      const dialog = page.getByRole("dialog", {
        name: "Sell your Mobile Legends account",
      });
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole("heading", { name: "Photos & video", exact: true }),
      ).toBeAttached();
      await check(dialog);
      // Measure the settled frame, not a frame of the dialog's open motion.
      await dialog.evaluate((element) =>
        Promise.all(
          element
            .getAnimations({ subtree: true })
            .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
            .map((a) => a.finished),
        ),
      );
      // R1-02: compact sticky header and footer; Close on the title row.
      const head = await dialog.locator(".form-dialog-head").boundingBox();
      const foot = await dialog.locator(".form-dialog-foot").boundingBox();
      const title = await dialog.locator(".form-dialog-title h2").boundingBox();
      const close = await dialog
        .getByRole("button", { name: "Close form" })
        .boundingBox();
      if (!head || !foot || !title || !close)
        throw new Error("Missing dialog frame");
      if (width === 320)
        expect(head.height + foot.height).toBeLessThanOrEqual(200);
      expect(close.y).toBeLessThan(title.y + title.height);
      expect(close.height).toBeGreaterThanOrEqual(44);
      // Close sits at the header's top-right.
      expect(head.x + head.width - (close.x + close.width)).toBeLessThan(32);
      const back = await dialog
        .getByRole("button", { name: "Back", exact: true })
        .boundingBox();
      const next = await dialog
        .getByRole("button", { name: "Review submission", exact: true })
        .boundingBox();
      if (!back || !next) throw new Error("Missing footer actions");
      expect(Math.abs(back.y - next.y)).toBeLessThan(2);
      if (width === 320) expect(next.width).toBeGreaterThan(back.width);
      expect(await noOverflow(page)).toBe(true);
      await accessible(page);
      await shot(page, info, browserName, `sell-dialog-${scene}`, width, {
        fullPage: false,
      });
      if (scene === "uploading" && width === 320)
        await shot(page, info, browserName, "r1-02-sell-dialog-compact", 320, {
          fullPage: false,
        });
      if (scene === "uploading" && width === 1280)
        await shotOf(
          dialog.locator(".form-dialog-head"),
          info,
          browserName,
          "r1-02-sell-dialog-close",
          1280,
        );
      if (scene !== "uploading") return;

      // Closing while bytes are still being sent asks first.
      await dialog.getByRole("button", { name: "Close form" }).click();
      await expect(
        dialog.getByRole("heading", { name: "Upload in progress" }),
      ).toBeFocused();
      await expect(
        dialog.getByText(
          "Closing stops it. You can continue later by choosing the same file.",
        ),
      ).toBeVisible();
      // R2-05: the prompt's buttons are the only actions; the step footer
      // (Back / Continue) is hidden while it shows.
      await expect(dialog.locator(".form-dialog-foot")).toBeHidden();
      await expect(
        dialog.getByRole("button", { name: "Back", exact: true }),
      ).toHaveCount(0);
      await expect(
        dialog.getByRole("button", { name: "Review submission", exact: true }),
      ).toHaveCount(0);
      await shot(page, info, browserName, "sell-close-uploading", width, {
        fullPage: false,
      });
      await shot(page, info, browserName, "r2-05-close-uploading", width, {
        fullPage: false,
      });
      await dialog.getByRole("button", { name: "Keep uploading" }).click();
      await expect(
        dialog
          .getByRole("article", { name: "Video of Elite and higher skins" })
          .locator(".media-slot-status"),
      ).toContainText("Uploading 42%");

      // Review with blocking problems: summary receives focus.
      await dialog
        .getByRole("button", { name: "Review submission", exact: true })
        .click();
      await expect(
        dialog.getByRole("heading", { name: "Review", exact: true }),
      ).toBeFocused();
      await dialog
        .getByRole("button", { name: "Submit for review", exact: true })
        .click();
      const blockers = dialog.locator(".sell-blockers");
      await expect(blockers).toBeFocused();
      await expect(blockers).toContainText("Wait for uploads to finish.");
      await expect(blockers).toContainText("Confirm you control this account.");
      // R1-03: the strip is a 2 × 2 grid of compact thumbnails below 34 rem.
      const strip = dialog.locator(".sell-review-media > li");
      await expect(strip).toHaveCount(4);
      const [first, second, third] = await Promise.all(
        [0, 1, 2].map((i) => strip.nth(i).boundingBox()),
      );
      if (!first || !second || !third) throw new Error("Missing strip items");
      if (width === 320) {
        expect(Math.abs(first.y - second.y)).toBeLessThan(2);
        expect(third.y).toBeGreaterThan(first.y + first.height - 1);
        expect(
          (await strip.nth(0).locator(".sell-review-thumb").boundingBox())
            ?.height ?? 0,
        ).toBeLessThanOrEqual(96);
      } else expect(Math.abs(first.y - third.y)).toBeLessThan(2);
      await accessible(page);
      await shot(page, info, browserName, "sell-dialog-review-blocked", width, {
        fullPage: false,
      });
      await shotOf(
        dialog.locator(".sell-review-block").nth(1),
        info,
        browserName,
        "sell-dialog-review-strip-uploading",
        width,
      );
    });

for (const width of [320, 1280] as const)
  test(`sell dialog profile in needs information shows Account first at ${String(width)}px`, async ({
    page,
    browserName,
  }, info) => {
    test.skip(info.project.name !== "desktop", "desktop widths");
    await page.setViewportSize({ width, height: 800 });
    await load(page, "sell-dialog", "&scene=needs-information");
    const dialog = page.getByRole("dialog", {
      name: "Sell your Mobile Legends account",
    });
    await shot(
      page,
      info,
      browserName,
      "sell-needs-information-profile",
      width,
      { fullPage: false },
    );
    await dialog.getByRole("button", { name: "Back", exact: true }).click();
    await expect(
      dialog.getByRole("heading", { name: "Account", exact: true }),
    ).toBeFocused();
    await expect(
      dialog.getByRole("region", { name: "Requested changes" }),
    ).toBeVisible();
    await shot(page, info, browserName, "sell-needs-information", width, {
      fullPage: false,
    });
  });

for (const viewport of viewports.filter((v) => [390, 1280].includes(v.width)))
  test(`detail figure focus ring and hover at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    await page.setViewportSize(viewport);
    await load(page, "gallery-pictures");
    const open = page.getByRole("button", { name: "Open picture 1 in viewer" });
    expect(await open.evaluate((e) => getComputedStyle(e).cursor)).toBe(
      "zoom-in",
    );
    const figure = page
      .getByRole("region", { name: "Account screenshots" })
      .locator("figure");
    await keyboardFocus(page, open);
    expect(await focusVisible(open)).toBe(true);
    await shotOf(
      figure,
      info,
      browserName,
      "detail-figure-focus",
      viewport.width,
    );
    if (viewport.project === "desktop") {
      await page.keyboard.press("Shift+Tab");
      await open.hover();
      await shotOf(
        figure,
        info,
        browserName,
        "detail-figure-hover",
        viewport.width,
      );
    }
  });

for (const viewport of viewports.filter((v) => [320, 1280].includes(v.width)))
  test(`news editor upload continues after a refused save at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    await page.setViewportSize(viewport);
    await load(page, "news-editor");
    const block = page.locator('[data-block-index="2"]');
    await expect(block).toContainText("Uploading 42%");
    await page.getByRole("button", { name: "Save draft" }).last().click();
    await expect(
      page.getByText("Not saved. Check the highlighted blocks."),
    ).toBeVisible();
    // The refused save names this block; while bytes are still sending the
    // block says what to do, once, and the slot shows no second error.
    await expect(
      block.getByText("Wait for the video to finish, then save.", {
        exact: true,
      }),
    ).toHaveCount(1);
    await expect(block.locator(".media-slot-error")).toHaveCount(0);
    // The upload was not stopped by the refused save: it reaches the next chunk.
    await expect(block.locator(".media-slot-status")).toHaveText(
      "Uploading 79% · 9.9 of 12.5 MB",
    );
    await expect(block.getByRole("progressbar")).toHaveAttribute("value", "79");
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await shotOf(
      block,
      info,
      browserName,
      "news-editor-refused-save",
      viewport.width,
    );
  });

/* ------------------------------------------------------------------------ */
/* Round 3 evidence (DESIGN_REVIEW_ROUND2 R2-01 to R2-06). */

for (const viewport of viewports.filter((v) => [320, 390].includes(v.width)))
  test(`R2-01 viewer top bar fits one row at ${String(viewport.width)}px`, async ({
    page,
    browserName,
  }, info) => {
    only(info, viewport);
    await page.setViewportSize(viewport);
    await load(page, "gallery-video");
    await page
      .getByRole("button", { name: "Open picture 1 in viewer" })
      .click();
    const viewer = page.getByRole("dialog", { name: "Account media" });
    await expect(viewer).toBeVisible();
    const close = viewer.getByRole("button", { name: "Close viewer" });
    const top = viewer.locator(".media-viewer-top");
    const check = async () => {
      // No label wraps; every control sits on one row.
      for (const control of await top.locator("button").all())
        expect(await lineCount(control)).toBeLessThanOrEqual(1);
      expect(await lineCount(top.locator(".media-viewer-counter"))).toBe(1);
      // Counter, zoom group and Close share one row.
      const centres = await top.evaluate((bar) =>
        [...bar.children]
          .filter((child) => child.getBoundingClientRect().height > 0)
          .map((child) => {
            const rect = child.getBoundingClientRect();
            return rect.top + rect.height / 2;
          }),
      );
      expect(Math.max(...centres) - Math.min(...centres)).toBeLessThan(2);
      const box = await close.boundingBox();
      if (!box) throw new Error("Missing Close");
      expect(box.height).toBeLessThanOrEqual(46);
      if (viewport.width < 360) {
        // Below 360 px Close is a 44 × 44 “×” icon button.
        expect(Math.round(box.width)).toBe(44);
        await expect(close.locator(".media-viewer-close-text")).toBeHidden();
      } else
        await expect(close.locator(".media-viewer-close-text")).toBeVisible();
      const topBox = await top.boundingBox();
      if (!topBox) throw new Error("Missing top bar");
      expect(topBox.height).toBeLessThanOrEqual(72);
      expect(await noOverflow(page)).toBe(true);
    };
    await check();
    await shot(
      page,
      info,
      browserName,
      "r2-01-viewer-topbar-picture",
      viewport.width,
      { fullPage: false },
    );
    await page.keyboard.press("End");
    await expect(viewer.getByRole("status")).toHaveText("Video, 5 of 5");
    await check();
    await shot(
      page,
      info,
      browserName,
      "r2-01-viewer-topbar-video",
      viewport.width,
      { fullPage: false },
    );
  });

for (const width of [320, 768, 1280] as const)
  for (const shape of ["wide", "portrait"] as const)
    test(`R2-03 viewer ${shape} video fills the stage at ${String(width)}px`, async ({
      page,
      browserName,
    }, info) => {
      test.skip(info.project.name !== "desktop", "desktop widths");
      await page.setViewportSize({ width, height: width === 768 ? 1024 : 800 });
      await load(page, "viewer-shape", `&shape=${shape}`);
      await expect(page.getByRole("alert")).toHaveCount(0);
      const gallery = page.getByRole("region", { name: "Account screenshots" });
      await gallery.getByRole("button", { name: "Video", exact: true }).click();
      await gallery.getByRole("button", { name: "Play video" }).click();
      const viewer = page.getByRole("dialog", { name: "Account media" });
      const video = viewer.locator(".media-viewer-item video");
      await expect
        .poll(() =>
          video.evaluate((element: HTMLVideoElement) => element.readyState),
        )
        .toBeGreaterThanOrEqual(2);
      await video.evaluate((element: HTMLVideoElement) => {
        element.pause();
      });
      expect(
        await video.evaluate((element) => getComputedStyle(element).objectFit),
      ).toBe("contain");
      // The element fills the stage cell; contain letterboxes the frame.
      const [cell, box] = await Promise.all([
        viewer.locator(".media-viewer-item").evaluate((element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return {
            width:
              rect.width -
              parseFloat(style.paddingLeft) -
              parseFloat(style.paddingRight),
            height:
              rect.height -
              parseFloat(style.paddingTop) -
              parseFloat(style.paddingBottom),
          };
        }),
        video.boundingBox(),
      ]);
      if (!box) throw new Error("Missing video");
      expect(box.width).toBeGreaterThanOrEqual(cell.width - 1);
      expect(box.height).toBeGreaterThanOrEqual(cell.height - 1);
      const [videoWidth, videoHeight] = await video.evaluate(
        (element: HTMLVideoElement) => [
          element.videoWidth,
          element.videoHeight,
        ],
      );
      expect(
        shape === "portrait"
          ? videoHeight > videoWidth
          : videoWidth > videoHeight,
      ).toBe(true);
      await shot(
        page,
        info,
        browserName,
        `r2-03-viewer-video-${shape}`,
        width,
        {
          fullPage: false,
        },
      );
    });

test("R2-04 a failed strip thumbnail shows the neutral glyph at 1280px", async ({
  page,
  browserName,
}, info) => {
  test.skip(info.project.name !== "desktop", "desktop width");
  await page.setViewportSize({ width: 1280, height: 800 });
  await load(page, "gallery-failures");
  await page.getByRole("button", { name: "View full screen" }).click();
  const viewer = page.getByRole("dialog", { name: "Account media" });
  await page.keyboard.press("End");
  // R-070 (round 7) supersedes R2-04: a failed screenshot leaves the strip
  // altogether, so no failed thumbnail (glyph or picture) is shown.
  await expect(viewer.getByRole("status")).toHaveText("Video, 2 of 2");
  const strip = viewer.getByRole("group", { name: "Choose item" });
  await expect(strip.getByRole("button", { name: "Picture 2" })).toHaveCount(0);
  await expect(viewer.locator(".media-viewer-thumb-failed")).toHaveCount(0);
  await shot(page, info, browserName, "r2-04-viewer-failed-thumbnail", 1280, {
    fullPage: false,
  });
});

test("R2-02 and R2-06 sell dialog footer and requested changes at 320px", async ({
  page,
  browserName,
}, info) => {
  test.skip(info.project.name !== "desktop", "desktop width");
  await page.setViewportSize({ width: 320, height: 800 });
  // Footer on steps 2, 3 and 1 (ready scene: every file is ready).
  await load(page, "sell-dialog", "&scene=ready");
  const dialog = page.getByRole("dialog", {
    name: "Sell your Mobile Legends account",
  });
  const foot = dialog.locator(".form-dialog-foot");
  const footer = async (primary: string, step: string, back = true) => {
    const button = foot.getByRole("button", { name: primary, exact: true });
    const frame = await foot.boundingBox();
    const next = await button.boundingBox();
    if (!frame || !next) throw new Error("Missing footer");
    // The row is filled: the primary reaches the footer's right padding.
    expect(
      Math.abs(frame.x + frame.width - 16 - (next.x + next.width)),
    ).toBeLessThan(2);
    if (back) {
      const backButton = foot.getByRole("button", {
        name: "Back",
        exact: true,
      });
      const previous = await backButton.boundingBox();
      if (!previous) throw new Error("Missing Back");
      expect(await lineCount(backButton)).toBe(1);
      // DESIGN §9: a 44 px target (the older 96 px floor is not in the
      // redesigned button system).
      expect(previous.width).toBeGreaterThanOrEqual(44);
      expect(Math.abs(previous.x - (frame.x + 16))).toBeLessThan(2);
      expect(Math.abs(previous.y - next.y)).toBeLessThan(2);
    } else expect(Math.abs(next.x - (frame.x + 16))).toBeLessThan(2);
    // Only "Submit for review" may take two lines, and only if it must.
    expect(await lineCount(button)).toBeLessThanOrEqual(
      primary === "Submit for review" ? 2 : 1,
    );
    await shot(page, info, browserName, `r2-02-footer-${step}`, 320, {
      fullPage: false,
    });
  };
  await footer("Review submission", "step2");
  await foot
    .getByRole("button", { name: "Review submission", exact: true })
    .click();
  await expect(
    dialog.getByRole("heading", { name: "Review", exact: true }),
  ).toBeFocused();
  await footer("Submit for review", "step3");
  await foot.getByRole("button", { name: "Back", exact: true }).click();
  await foot.getByRole("button", { name: "Back", exact: true }).click();
  await expect(
    dialog.getByRole("heading", { name: "Account", exact: true }),
  ).toBeFocused();
  await footer("Save and add photos", "step1", false);

  // R2-06: heading, then the note clamped to two lines, then "Show".
  await load(page, "sell-dialog", "&scene=needs-information");
  const summary = dialog.locator(
    ".sell-requested-compact > .disclosure-trigger",
  );
  const heading = await summary.locator("strong").boundingBox();
  const note = summary.locator(".sell-requested-line");
  const noteBox = await note.boundingBox();
  const show = await summary.locator(".sell-requested-show").boundingBox();
  if (!heading || !noteBox || !show) throw new Error("Missing summary parts");
  expect(noteBox.y).toBeGreaterThanOrEqual(heading.y + heading.height - 1);
  expect(show.y).toBeGreaterThanOrEqual(noteBox.y + noteBox.height - 1);
  const lineHeight = await note.evaluate(
    (element) => parseFloat(getComputedStyle(element).lineHeight) || 22,
  );
  expect(noteBox.height).toBeLessThanOrEqual(lineHeight * 2 + 1);
  await expect(note).toHaveText(
    "Please replace the profile picture with one that shows your rank.",
  );
  await shotOf(
    dialog.locator(".sell-requested-compact"),
    info,
    browserName,
    "r2-06-requested-changes",
    320,
  );
});

/* ------------------------------------------------------------------------ */
/* MEDIA203: required answers on step 1 (DESIGN_REVIEW_MEDIA203 states 1–8). */

// --danger is --red-300 #FF8F80 (DESIGN §3): border and 1 px ring.
const DANGER = "255, 143, 128";
/** The note linked to a control through aria-describedby, if shown. */
const noteFor = (control: Locator) =>
  control.evaluate((element) => {
    const ids = (element.getAttribute("aria-describedby") ?? "").split(/\s+/);
    for (const id of ids) {
      const node = id ? document.getElementById(id) : null;
      if (node?.textContent.includes("This field is required.")) {
        const rect = node.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, text: node.textContent };
      }
    }
    return null;
  });
const ringed = (control: Locator) =>
  control.evaluate(
    (element, danger) => getComputedStyle(element).boxShadow.includes(danger),
    DANGER,
  );

for (const width of [320, 1280] as const)
  test(`MEDIA203 required answers on step 1 at ${String(width)}px`, async ({
    page,
    browserName,
  }, info) => {
    test.skip(info.project.name !== "desktop", "desktop widths");
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 800 });
    await load(page, "sell-dialog", "&scene=required");
    const dialog = page.getByRole("dialog", {
      name: "Sell your Mobile Legends account",
    });
    const head = dialog.locator(".form-dialog-head");
    // R-081: four or more failures add one compact count line, not a list.
    const summary = dialog.locator(".sell-issue-count");
    const next = dialog
      .locator(".form-dialog-foot")
      .getByRole("button", { name: "Save and add photos", exact: true });
    const title = dialog.getByLabel("Account title (required)");
    const region = dialog.getByLabel("Region (required)");
    // The choice group itself (the step's outer "Account details" fieldset
    // contains the same radios).
    const platform = dialog.getByRole("group", { name: /^Platform/ });
    const serverId = dialog.getByLabel("Server ID (required)");
    const modes = dialog.getByRole("group", { name: /^Modes you play/ });
    const take = (name: string) =>
      shot(page, info, browserName, name, width, { fullPage: false });
    const belowHeader = async (target: Locator) => {
      const [bar, box] = await Promise.all([
        head.boundingBox(),
        target.boundingBox(),
      ]);
      if (!bar || !box) throw new Error("Missing header or field");
      expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
      expect(box.y + box.height).toBeLessThanOrEqual(800);
    };

    // 5: several problems at once — all listed, focus on the first, visible.
    await title.fill("");
    await next.click();
    await expect(title).toBeFocused();
    await expect(summary).toHaveRole("alert");
    await expect(summary).toHaveText("5 fields need an answer");
    // Each of the five is marked on the field itself.
    for (const field of [title, region, serverId])
      await expect(field).toHaveAttribute("aria-invalid", "true");
    for (const group of [platform, modes])
      await expect(
        group.locator('[aria-invalid="true"]').first(),
      ).toBeAttached();
    await belowHeader(title);
    await expect(
      dialog.getByRole("heading", { name: "Account", exact: true }),
    ).toBeVisible();
    await take("m203-5-several-problems");

    // 1: a missing select — note under it, red border and ring, focus on it.
    await title.fill("My Mythic account");
    await next.click();
    await expect(region).toBeFocused();
    await expect(region).toHaveAttribute("aria-invalid", "true");
    expect(await ringed(region)).toBe(true);
    const regionNote = await noteFor(region);
    const regionBox = await region.boundingBox();
    if (!regionNote || !regionBox) throw new Error("Missing region note");
    expect(regionNote.top).toBeGreaterThanOrEqual(
      regionBox.y + regionBox.height - 1,
    );
    await belowHeader(region);
    await take("m203-1-missing-select");

    // 6: right after fixing it — note and outline gone, summary updated.
    await region.selectOption({ label: "Europe" });
    await expect(region).not.toHaveAttribute("aria-invalid", /.*/);
    expect(await ringed(region)).toBe(false);
    expect(await noteFor(region)).toBeNull();
    // Three failures remain, under R-081's four, so the count line goes.
    await expect(summary).toHaveCount(0);
    await take("m203-6-field-fixed");

    // 2: a missing radio group — note under the group, no per-option boxes.
    await next.click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.activeElement instanceof HTMLInputElement &&
            document.activeElement.type === "radio",
        ),
      )
      .toBe(true);
    expect(
      await platform.evaluate((group) =>
        group.contains(document.activeElement),
      ),
    ).toBe(true);
    for (const option of await platform.getByRole("radio").all()) {
      await expect(option).toHaveAttribute("aria-invalid", "true");
      expect(await ringed(option)).toBe(false);
    }
    const platformNote = await noteFor(platform);
    const platformBox = await platform.boundingBox();
    if (!platformNote || !platformBox) throw new Error("Missing radio note");
    expect(platformNote.top).toBeGreaterThanOrEqual(platformBox.y);
    await take("m203-2-missing-radio");

    // 7: a dependent field hidden after its parent changes — no orphan item.
    await page.getByRole("radio", { name: "Mobile" }).check();
    const phone = dialog.getByLabel("Phone model (required)");
    await expect(phone).toBeVisible();
    await next.click();
    await expect(phone).toBeFocused();
    await expect(phone).toHaveAttribute("aria-invalid", "true");
    await page.getByRole("radio", { name: "PC emulator" }).check();
    await expect(phone).toHaveCount(0);
    // No orphan message for the hidden field, and no count line (two left).
    await expect(dialog.getByText(/Phone model/)).toHaveCount(0);
    await expect(summary).toHaveCount(0);
    await take("m203-7-dependent-hidden");

    // 3: a missing text field with a help line — note right after the help.
    await next.click();
    await expect(serverId).toBeFocused();
    expect(await ringed(serverId)).toBe(true);
    const help = await serverId.evaluate((element) => {
      for (const id of (element.getAttribute("aria-describedby") ?? "").split(
        /\s+/,
      )) {
        const node = id ? document.getElementById(id) : null;
        if (node?.textContent.includes("Shown under your profile name"))
          return node.getBoundingClientRect().bottom;
      }
      return null;
    });
    const serverNote = await noteFor(serverId);
    if (help === null || !serverNote) throw new Error("Missing help or note");
    // The note follows the help line, within about 0.8 rem.
    expect(serverNote.top).toBeGreaterThanOrEqual(help - 1);
    expect(serverNote.top - help).toBeLessThanOrEqual(13.8);
    await take("m203-3-missing-text-with-help");

    // 4: a missing checkbox group — note under the group, no per-option boxes.
    await serverId.fill("1234");
    await next.click();
    await expect
      .poll(() =>
        modes.evaluate((group) => group.contains(document.activeElement)),
      )
      .toBe(true);
    for (const option of await modes.getByRole("checkbox").all())
      expect(await ringed(option)).toBe(false);
    expect(await noteFor(modes)).not.toBeNull();
    // One failure left: its note only, no count line (R-081, R-011).
    await expect(summary).toHaveCount(0);
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await take("m203-4-missing-checkbox-group");
  });

test("MEDIA203 several problems at 200% text size at 1280px", async ({
  page,
  browserName,
}, info) => {
  test.skip(info.project.name !== "desktop", "desktop width");
  await page.setViewportSize({ width: 1280, height: 800 });
  await load(page, "sell-dialog", "&scene=required");
  const dialog = page.getByRole("dialog", {
    name: "Sell your Mobile Legends account",
  });
  // Text zoom (root font size), not page zoom.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const title = dialog.getByLabel("Account title (required)");
  await title.fill("");
  await dialog
    .locator(".form-dialog-foot")
    .getByRole("button", { name: "Save and add photos", exact: true })
    .click();
  await expect(title).toBeFocused();
  // R-081: the five failures give one compact count line.
  await expect(dialog.locator(".sell-issue-count")).toHaveText(
    "5 fields need an answer",
  );
  const [bar, box] = await Promise.all([
    dialog.locator(".form-dialog-head").boundingBox(),
    title.boundingBox(),
  ]);
  if (!bar || !box) throw new Error("Missing header or field");
  expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  expect(await noOverflow(page)).toBe(true);
  await shot(page, info, browserName, "m203-8-several-problems-zoom200", 1280, {
    fullPage: false,
  });
});
