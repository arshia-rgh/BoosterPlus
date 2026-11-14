// Scene poster pipeline (threejs-experience-spec §16.3, D-3D-5).
//
// Renders each stage's rest frame from the finished scenes in headless
// Chromium (the repository's Playwright), so posters match the live canvas,
// then writes JPEG (sips), AVIF (libavif's avifenc) and WebP (Chromium
// canvas) at 480/768/1200/1680 w. The token atlas comes from
// scripts/build-token-atlas.mjs.
//
// AVIF must not come from sips: macOS writes larger pictures as tiled (grid)
// AVIF, which Firefox cannot decode. Firefox then shows no
// picture at all, because it never falls back from an AVIF <source> it
// claims to support. avifenc writes a single plain image. Install it with
// `brew install libavif`.
//
// Usage: node scripts/render-scene-posters.mjs http://127.0.0.1:5210 [section…]
// The target must be a dev server or a VITE_3D_PREVIEW=1 build. Optional
// section names (atlas, hero, story, moments, items) render only those; the
// moments/items section needs the dev server (it mounts stages through
// Vite's module URLs, so it adds no route to any build).
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const origin = process.argv[2] ?? "http://127.0.0.1:5210";
const only = new Set(process.argv.slice(3));
const want = (section) => only.size === 0 || only.has(section);
// Posters ship with the 3D experience (preview-public/, preview builds).
const out = new URL("../preview-public/artwork/scenes/", import.meta.url)
  .pathname;
const posters = join(out, "posters");
const work = join(tmpdir(), `scene-posters-${process.pid}`);
await mkdir(posters, { recursive: true });
await mkdir(work, { recursive: true });

const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});

async function page(viewport, scale) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: scale,
    reducedMotion: "no-preference",
  });
  await context.addInitScript(() => {
    sessionStorage.setItem("playora.preview-3d", "1");
    // Rest frames: no entrance, no ambient.
    sessionStorage.setItem("playora.scenes.paused", "1");
    for (const surface of ["home", "hub:mobile-legends"])
      sessionStorage.setItem(`playora.scenes.entrance.${surface}`, "1");
  });
  const tab = await context.newPage();
  await tab.addStyleTag({ content: "" }).catch(() => undefined);
  return { context, tab };
}

async function capture(tab, selector, name) {
  await tab.waitForSelector(`${selector}[data-ready]`, { timeout: 30_000 });
  await tab.addStyleTag({
    content: ".stage-control{visibility:hidden!important}",
  });
  await tab.waitForTimeout(1500);
  const file = join(work, `${name}.png`);
  await tab.locator(selector).screenshot({ path: file });
  return file;
}

const widths = [480, 768, 1200, 1680];
const manifest = [];

async function encode(png, name, sizes = widths) {
  const meta = execFileSync("sips", [
    "-g",
    "pixelWidth",
    "-g",
    "pixelHeight",
    png,
  ])
    .toString()
    .match(/pixelWidth: (\d+)[\s\S]*pixelHeight: (\d+)/);
  const sourceWidth = Number(meta?.[1] ?? 0);
  const sourceHeight = Number(meta?.[2] ?? 0);
  for (const width of sizes) {
    if (width > sourceWidth) continue;
    // Even dimensions: 4:2:0 AVIF needs them (an odd height once decoded as
    // fully transparent in Chromium).
    const height = 2 * Math.round((sourceHeight * width) / sourceWidth / 2);
    // Story and chapter posters have byte targets (check-scene-budget.mjs:
    // 35 KB at 768 w, 60 KB at 1200 w); busy pictures step the AVIF
    // quality down until the poster meets its target.
    const limit = /^(story|chapter)-/.test(name)
      ? width <= 768
        ? 34_000
        : 58_000
      : Infinity;
    const resized = join(work, `${name}-${width}.png`);
    execFileSync("sips", [
      "-s",
      "format",
      "png",
      "-z",
      String(height),
      String(width),
      png,
      "--out",
      resized,
    ]);
    for (const [format, ext, start] of [
      ["avif", "avif", 60],
      ["jpeg", "jpg", 74],
    ]) {
      const target = join(posters, `${name}-${width}.${ext}`);
      for (let quality = start; ; quality -= 4) {
        if (format === "avif") {
          // Plain 8-bit 4:2:0 AVIF; no metadata. See the note at the top.
          execFileSync("avifenc", [
            "--speed",
            "4",
            "--yuv",
            "420",
            "--depth",
            "8",
            "--qcolor",
            String(quality),
            "--ignore-exif",
            "--ignore-xmp",
            resized,
            target,
          ]);
        } else
          execFileSync("sips", [
            "-s",
            "format",
            format,
            "-s",
            "formatOptions",
            String(quality),
            "-z",
            String(height),
            String(width),
            png,
            "--out",
            target,
          ]);
        if (
          format !== "avif" ||
          quality <= 24 ||
          (await stat(target)).size <= limit
        )
          break;
      }
      manifest.push({
        file: `posters/${name}-${width}.${ext}`,
        width,
        height,
        bytes: (await stat(target)).size,
      });
    }
    const webp = join(posters, `${name}-${width}.webp`);
    await writeFile(webp, await toWebp(png, width, height));
    manifest.push({
      file: `posters/${name}-${width}.webp`,
      width,
      height,
      bytes: (await stat(webp)).size,
    });
  }
}

let encoder;
async function toWebp(png, width, height, quality = 0.78) {
  encoder ??= await (await browser.newContext()).newPage();
  const data = (await readFile(png)).toString("base64");
  const base64 = await encoder.evaluate(
    async ({ data, width, height, quality }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, width, height);
      return canvas.toDataURL("image/webp", quality).split(",")[1];
    },
    { data, width, height, quality },
  );
  return Buffer.from(base64, "base64");
}

// 1. The token atlas is derived by scripts/build-token-atlas.mjs.

// 2. Hero K0 (≥ 1024 stage) and hub rest frame.
if (want("hero")) {
  const { context, tab } = await page({ width: 1440, height: 900 }, 2.9);
  await tab.goto(`${origin}/?3d=preview`, { waitUntil: "load" });
  await encode(
    await capture(tab, ".stage[data-kind=hero]", "hero-mlbb"),
    "hero-mlbb",
  );
  await tab.goto(`${origin}/games/mobile-legends?3d=preview`, {
    waitUntil: "load",
  });
  await encode(
    await capture(tab, ".stage[data-kind=hub]", "hub-mlbb"),
    "hub-mlbb",
  );
  await context.close();
}

// 3. Story keyframes from the live rest frames: at the real ≥ 1024 stage
// aspect (`story-*`, 1440 × 900) and at 16:9 for the < 1024 chapter posters
// (`chapter-*`, a 1440 × 449 window gives the sticky stage that shape).
async function storyPass(viewport, prefix) {
  const { context, tab } = await page(viewport, 2);
  await tab.goto(`${origin}/?3d=preview`, { waitUntil: "load" });
  const chapters = await tab.$$eval(
    ".story-chapter[aria-labelledby]",
    (nodes) => nodes.map((node) => node.getAttribute("aria-labelledby")),
  );
  for (const [index, id] of chapters.entries()) {
    await tab.evaluate(
      ({ id, next }) => {
        // Rest: 60% through the chapter, past the point where the camera
        // reaches its keyframe (half of the chapter's scroll span, measured
        // from the 45% reading line as the story's probe does).
        const element = document.querySelector(`[aria-labelledby="${id}"]`);
        const top = element.getBoundingClientRect().top + scrollY;
        const following = next
          ? document.querySelector(`[aria-labelledby="${next}"]`)
          : null;
        const span = following
          ? following.getBoundingClientRect().top + scrollY - top
          : element.getBoundingClientRect().height;
        scrollTo(0, top + span * 0.6 - innerHeight * 0.45);
      },
      { id, next: chapters[index + 1] ?? null },
    );
    await tab.waitForTimeout(1500);
    const name = `${prefix}-${String(id).replace(/^(story|home)-/, "")}`;
    await encode(await capture(tab, ".stage[data-kind=story]", name), name);
  }
  await context.close();
}
if (want("story")) {
  await storyPass({ width: 1440, height: 900 }, "story");
  await storyPass({ width: 1440, height: 449 }, "chapter");
}

// 4. Confirmation-moment final frames (§10.3, §10.4) at 21:9 and 16:9, and
// the shop item rest frame per crystal tier (§9.3). No page shows these
// states on fixtures, so the stage is mounted on a dev page through the real
// host and scene modules (Vite module URLs: dev server only).
async function harness(tab, kind, model, size) {
  return tab.evaluate(
    async ({ kind, model, size }) => {
      document.querySelector("#poster-stage")?.remove();
      window.__posterHandle?.unregister();
      await import("/app/scenes/stage.css");
      const element = document.createElement("div");
      element.id = "poster-stage";
      element.className = "stage";
      element.dataset.kind = kind;
      element.style.cssText = `position:fixed;left:0;top:120px;z-index:9999;width:${size.width}px;height:${size.height}px;background:#06110d`;
      document.body.append(element);
      const { registerStage } = await import("/app/scenes/host.ts");
      const scenes = {
        moment: () => import("/app/scenes/scene-moment.ts"),
        item: () => import("/app/scenes/scene-item.ts"),
      };
      window.__posterHandle = registerStage({
        element,
        kind,
        tier: "full",
        minimal: false,
        load: scenes[kind],
        model,
        status: (status) => {
          element.toggleAttribute("data-ready", status.ready);
        },
      });
    },
    { kind, model, size },
  );
}

if (want("moments") || want("items")) {
  const { context, tab } = await page({ width: 1440, height: 900 }, 2);
  await tab.goto(`${origin}/how-it-works?3d=preview`, { waitUntil: "load" });
  await tab.addStyleTag({ content: "main,header,footer{visibility:hidden}" });
  const families = [
    "warrior",
    "elite",
    "master",
    "grandmaster",
    "epic",
    "legend",
    "mythic",
    "honor",
    "glory",
    "immortal",
  ];
  const plate = "/artwork/scenes/preview/handoff-960.avif";
  const atlas = "/artwork/scenes/ranks-128-tokens.webp";
  const variants = [{ kind: "request", variant: "neutral", object: "none" }];
  for (const kind of ["payment", "completed"]) {
    for (const target of families)
      variants.push({ kind, variant: "mlbb", object: "token", target });
    variants.push(
      { kind, variant: "mlbb", object: "path" },
      { kind, variant: "neutral", object: "path" },
    );
    variants.push(
      { kind, variant: "mlbb", object: "empty" },
      { kind, variant: "neutral", object: "empty" },
    );
  }
  // Accounts never get a completed moment (§10.2).
  variants.push(
    { kind: "payment", variant: "mlbb", object: "frame" },
    { kind: "payment", variant: "neutral", object: "frame" },
  );
  // Region sizes: 21:9 (≥ 768) and 16:9 (< 768); widths per crop.
  const crops = [
    ["wide", { width: 840, height: 360 }, [768, 1200]],
    ["narrow", { width: 640, height: 360 }, [480, 768]],
  ];
  if (want("moments"))
    for (const item of variants) {
      const name = [
        "moment",
        item.kind,
        ...(item.kind === "request" ? [] : [item.variant, item.object]),
        ...(item.target ? [item.target] : []),
      ].join("-");
      for (const [crop, size, sizes] of crops) {
        await harness(
          tab,
          "moment",
          {
            type: "moment",
            ...item,
            // Neutral games have no plate today: the light alone (§10.3).
            plate: item.variant === "mlbb" ? plate : null,
            atlas,
            final: true,
          },
          size,
        );
        await encode(
          await capture(tab, "#poster-stage", `${name}-${crop}`),
          `${name}-${crop}`,
          sizes,
        );
      }
    }
  if (want("items"))
    for (const crystals of [1, 3, 5, 7]) {
      const name = `item-crystals-${crystals}`;
      await harness(
        tab,
        "item",
        { type: "item", crystals, turn: 0 },
        { width: 640, height: 400 },
      );
      await encode(
        await capture(tab, "#poster-stage", name),
        name,
        [480, 768, 1200],
      );
    }
  await tab.evaluate(() => window.__posterHandle?.unregister());
  await context.close();
}

await browser.close();
await rm(work, { recursive: true, force: true });
// A filtered run keeps the other sections' manifest entries.
const previous = only.size
  ? JSON.parse(
      await readFile(join(out, "posters.json"), "utf8").catch(() => "[]"),
    )
  : [];
const written = new Set(manifest.map((item) => item.file));
await writeFile(
  join(out, "posters.json"),
  JSON.stringify(
    [...previous.filter((item) => !written.has(item.file)), ...manifest],
    null,
    2,
  ) + "\n",
);
console.log(
  manifest
    .map((item) => `${item.file} ${item.width}w ${item.bytes} B`)
    .join("\n"),
);
