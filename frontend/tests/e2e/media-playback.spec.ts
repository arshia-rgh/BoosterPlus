import {
  test,
  expect,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import { enroll, fixture, signIn } from "./identity-fixtures";

// MEDIA211: a published news video, uploaded through the real store and
// processed by the real worker/scanner, must decode and play for customers
// through the frontend proxy. HTTP 200 or a poster alone is not playback.

async function ready(request: APIRequestContext, path: string) {
  await expect
    .poll(
      async () =>
        (await request.get(path, { headers: { range: "bytes=0-1" } })).status(),
      { timeout: 90000, intervals: [1000] },
    )
    .toBe(206);
}

async function play(page: Page) {
  const video = page.locator(".news-video-frame video");
  await expect(video).toHaveCount(1);
  await expect(page.getByText("Video unavailable.")).toHaveCount(0);
  return video.evaluate(async (element) => {
    const v = element as HTMLVideoElement;
    const event = (name: string, ms: number) =>
      new Promise<string>((resolve) => {
        const timer = setTimeout(() => {
          resolve("timeout:" + name);
        }, ms);
        v.addEventListener(
          name,
          () => {
            clearTimeout(timer);
            resolve(name);
          },
          { once: true },
        );
      });
    const sleep = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));
    if (v.readyState < 1) await event("loadedmetadata", 20000);
    const result: Record<string, unknown> = { duration: v.duration };
    // The video box must stay inside its 16:9 frame so object-fit letterboxes
    // portrait clips instead of cropping them (MEDIA211).
    const frame = v.parentElement?.getBoundingClientRect();
    const box = v.getBoundingClientRect();
    result.fits =
      !!frame &&
      Math.abs(box.height - frame.height) < 2 &&
      Math.abs(box.width - frame.width) < 2;
    v.muted = true;
    await v.play();
    await sleep(2500);
    result.playing = v.currentTime;
    v.pause();
    const paused = v.currentTime;
    await sleep(800);
    result.pauseHeld = Math.abs(v.currentTime - paused) < 0.05;
    await v.play();
    await sleep(1200);
    result.resumed = v.currentTime > paused + 0.5;
    // A seek past the middle must land near its target (M211-E-17).
    const middle = event("seeked", 15000);
    const target = v.duration * 0.6;
    v.currentTime = target;
    result.midSeek = await middle;
    result.midError = Math.abs(v.currentTime - target);
    const seeked = event("seeked", 15000);
    v.currentTime = v.duration - 1;
    result.seek = await seeked;
    result.afterSeek = v.duration - v.currentTime;
    result.width = v.videoWidth;
    result.height = v.videoHeight;
    result.ended = v.ended ? "ended" : await event("ended", 15000);
    result.frames = v.getVideoPlaybackQuality().totalVideoFrames;
    result.error = v.error?.code ?? 0;
    return result;
  });
}

function expectPlayed(result: Record<string, unknown>, minDuration = 7) {
  expect(result.error).toBe(0);
  expect(result.fits).toBe(true);
  expect(Number(result.duration)).toBeGreaterThan(minDuration);
  expect(Number(result.playing)).toBeGreaterThan(1);
  expect(result.pauseHeld).toBe(true);
  expect(result.resumed).toBe(true);
  expect(result.midSeek).toBe("seeked");
  expect(Number(result.midError)).toBeLessThan(0.6);
  expect(result.seek).toBe("seeked");
  expect(Number(result.afterSeek)).toBeLessThan(1.1);
  expect(result.ended).toBe("ended");
  expect(Number(result.frames)).toBeGreaterThan(0);
}

test("published news video streams exact ranges and conditional reads through the proxy", async ({
  request,
}, info) => {
  test.setTimeout(150000);
  const id = fixture(info.project.name, "playback_video");
  const size = Number(fixture(info.project.name, "playback_size"));
  const path = `/api/v1/videos/${id}`;
  await ready(request, path);
  const full = await request.get(path);
  expect(full.status()).toBe(200);
  const body = await full.body();
  expect(body.length).toBe(size);
  expect(full.headers()["content-type"]).toBe("video/mp4");
  expect(full.headers()["accept-ranges"]).toBe("bytes");
  const etag = full.headers().etag ?? "";
  expect(etag).toMatch(/^"[0-9a-f]{64}"$/);
  const head = await request.head(path);
  expect(head.status()).toBe(200);
  expect(head.headers()["content-length"]).toBe(String(size));
  // Inside chunk 0, across the 4 MiB boundary, in the moov tail and a suffix.
  for (const [range, start, end] of [
    ["bytes=0-1", 0, 1],
    ["bytes=4194300-4194310", 4194300, 4194310],
    [`bytes=${String(size - 5000)}-`, size - 5000, size - 1],
    ["bytes=-100", size - 100, size - 1],
  ] as const) {
    const part = await request.get(path, { headers: { range } });
    expect(part.status(), range).toBe(206);
    expect(part.headers()["content-range"]).toBe(
      `bytes ${String(start)}-${String(end)}/${String(size)}`,
    );
    expect((await part.body()).equals(body.subarray(start, end + 1))).toBe(
      true,
    );
  }
  const beyond = await request.get(path, {
    headers: { range: `bytes=${String(size)}-` },
  });
  expect(beyond.status()).toBe(416);
  expect(beyond.headers()["content-range"]).toBe(`bytes */${String(size)}`);
  const multi = await request.get(path, {
    headers: { range: "bytes=0-1,5-6" },
  });
  expect(multi.status()).toBe(200);
  const unchanged = await request.get(path, {
    headers: { "if-none-match": etag },
  });
  expect(unchanged.status()).toBe(304);
  const stale = await request.get(path, {
    headers: { range: "bytes=0-1", "if-range": '"stale"' },
  });
  expect(stale.status()).toBe(200);
  const current = await request.get(path, {
    headers: { range: "bytes=0-1", "if-range": etag },
  });
  expect(current.status()).toBe(206);
  // Private routes stay authenticated; unknown public videos are absent.
  for (const privatePath of [
    `/api/v1/media/videos/${id}/content`,
    `/api/v1/admin/media/videos/${id}/content`,
  ])
    expect([401, 403]).toContain((await request.get(privatePath)).status());
  expect(
    (
      await request.get("/api/v1/videos/00000000-0000-4000-8000-000000000000")
    ).status(),
  ).toBe(404);
});

test("published news video decodes, pauses, resumes, seeks and ends for an anonymous customer", async ({
  page,
  request,
}, info) => {
  test.setTimeout(150000);
  await ready(
    request,
    `/api/v1/videos/${fixture(info.project.name, "playback_video")}`,
  );
  await page.goto(
    `/games/${fixture(info.project.name, "playback_game")}/news/${fixture(info.project.name, "playback_slug")}`,
  );
  expectPlayed(await play(page));
});

test("published news video plays for a signed-in customer", async ({
  page,
  request,
}, info) => {
  test.setTimeout(180000);
  await ready(
    request,
    `/api/v1/videos/${fixture(info.project.name, "playback_video")}`,
  );
  await signIn(
    page,
    request,
    `media-viewer-${info.project.name}-${String(Date.now())}@example.test`,
  );
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(
    `/games/${fixture(info.project.name, "playback_game")}/news/${fixture(info.project.name, "playback_slug")}`,
  );
  expectPlayed(await play(page));
});

test("a heavy staff upload is optimized in the browser, checked, published and plays for customers", async ({
  page,
  request,
  browser,
}, info) => {
  test.setTimeout(300000);
  const project = info.project.name;
  await signIn(page, request, fixture(project, "mediaeditor"), "/admin/login");
  await enroll(page);
  await page.goto(`/admin/news/${fixture(project, "optimize_article")}`);
  if ((page.viewportSize()?.width ?? 1280) < 768) {
    // R-088 (round 10, H1): on a phone the article editor is read-only; the
    // upload is edited from 768.
    await expect(
      page.getByText("Editing needs a larger screen.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByLabel("New block type", { exact: true }),
    ).toBeHidden();
    await page.setViewportSize({ width: 768, height: 1024 });
  }
  await page
    .getByLabel("New block type", { exact: true })
    .selectOption("video");
  await page.getByRole("button", { name: "Add block", exact: true }).click();
  const block = page.locator('[data-block-index="2"]');
  await block
    .getByLabel("Video: Add video")
    .setInputFiles("tests/fixtures/media/heavy-portrait-h264-aac.mp4");
  await expect(block.getByText(/Optimizing for streaming/)).toBeVisible();
  await block.scrollIntoViewIfNeeded();
  await block.screenshot({
    path: test.info().outputPath(`media211-optimizing-${project}.png`),
  });
  await expect(block.getByText("Ready ✓")).toBeVisible({ timeout: 180000 });
  await block.screenshot({
    path: test.info().outputPath(`media211-optimized-ready-${project}.png`),
  });
  // The converted upload is light, so no streaming note appears.
  await expect(block.locator(".media-slot-warning")).toHaveCount(0);
  await block
    .getByLabel("Video description", { exact: true })
    .fill("Synthetic portrait clip");
  await block
    .getByLabel("Video attribution / rights", { exact: true })
    .fill("Isolated fixture video.");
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
  // Publish stays disabled until the saved preview has loaded (news/editor.tsx
  // previewReady), so leave Preview only after it has.
  const previewLoaded = page.waitForResponse(
    (r) => r.url().includes("/preview?revision=") && r.ok(),
  );
  await page.getByRole("link", { name: "Preview", exact: true }).click();
  await previewLoaded;
  await expect(page.getByText("Loading saved preview…")).toBeHidden();
  await expect(
    page.getByText(
      "Saved revision preview checked; no publication validation issues.",
      { exact: true },
    ),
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
  const customer = await browser.newContext();
  const viewer = await customer.newPage();
  await viewer.goto(
    `/games/${fixture(project, "playback_game")}/news/${fixture(project, "optimize_slug")}`,
  );
  const result = await play(viewer);
  await viewer.locator(".news-video").screenshot({
    path: test.info().outputPath(`media211-customer-played-${project}.png`),
  });
  expectPlayed(result, 4);
  // An iPhone-style recording (1920×1080 coded, 90° rotation, ~7.4 Mbit/s)
  // displays upright at most 720×1280 and about 2 Mbit/s (M211-E-13).
  expect(Number(result.width)).toBeLessThanOrEqual(720);
  expect(Number(result.height)).toBeLessThanOrEqual(1280);
  expect(Number(result.height)).toBeGreaterThan(Number(result.width));
  const src = await viewer
    .locator(".news-video-frame video")
    .getAttribute("src");
  const head = await request.head(src ?? "");
  const bits = Number(head.headers()["content-length"]) * 8;
  expect(bits / Number(result.duration)).toBeLessThan(2_800_000);
  await customer.close();
});
