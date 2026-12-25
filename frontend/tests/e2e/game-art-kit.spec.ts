import { expect, test, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type {
  ArtMaster,
  ArtMasters,
  GameArt,
} from "../../app/catalog/game-art";

// Card #374: the acceptance test of the game art kit (docs/game-art-kit.md).
// It decodes every kit file in the browser, so it needs no image library.
// Byte ceilings are checked by scripts/check-home-budget.mjs.
const at = (path: string) =>
  fileURLToPath(new URL(`../../${path}`, import.meta.url));
const read = <T>(path: string) =>
  JSON.parse(readFileSync(at(path), "utf8")) as Record<string, T>;
const masters = read<ArtMasters>("app/catalog/game-art-masters.json");
// Each record with its masters, which the app never imports.
type KitRecord = GameArt & {
  master: ArtMaster;
  bannerMaster?: ArtMaster;
};
const records: Record<string, KitRecord> = Object.fromEntries(
  Object.entries(read<GameArt>("app/catalog/game-art.json")).map(
    ([slug, art]) => {
      const own = masters[slug];
      if (!own) throw new Error(`${slug} has no masters record`);
      if (own.banner && !art.banner)
        throw new Error(`${slug} has a banner master but no banner`);
      return [
        slug,
        {
          ...art,
          master: own.master,
          ...(own.banner && { bannerMaster: own.banner }),
        },
      ];
    },
  ),
);
const repo = (path: string) =>
  fileURLToPath(new URL(`../../../${path}`, import.meta.url));

type Pixels = { width: number; height: number; maxChannel: number };
async function decode(page: Page, path: string): Promise<Pixels> {
  const type = path.endsWith(".avif")
    ? "image/avif"
    : path.endsWith(".png")
      ? "image/png"
      : "image/webp";
  const data = readFileSync(path).toString("base64");
  return page.evaluate(
    async ({ data, type }) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No 2D context");
      context.drawImage(bitmap, 0, 0);
      const pixels = context.getImageData(
        0,
        0,
        bitmap.width,
        bitmap.height,
      ).data;
      let maxChannel = 0;
      for (let i = 0; i < pixels.length; i += 4)
        maxChannel = Math.max(
          maxChannel,
          pixels[i] ?? 0,
          pixels[i + 1] ?? 0,
          pixels[i + 2] ?? 0,
        );
      return { width: bitmap.width, height: bitmap.height, maxChannel };
    },
    { data, type },
  );
}

/** Every file a record ships, with the size it must have. */
function exportsOf(art: KitRecord) {
  const files: {
    path: string;
    width: number;
    height: number;
    master: ArtMaster;
  }[] = [];
  const both = (
    path: (type: string) => string,
    width: number,
    height: number,
    master = art.master,
  ) => {
    for (const type of ["avif", "webp"])
      files.push({ path: path(type), width, height, master });
  };
  if (art.thumbnail)
    for (const [width, height] of [
      [160, 90],
      [320, 180],
    ] as const)
      both(
        (type) =>
          at(
            `public/artwork/game-thumbs/${art.name}-thumb-${String(width)}x${String(height)}.${type}`,
          ),
        width,
        height,
      );
  // 21:9 (the 1920 banner is 1920 × 823).
  if (art.banner)
    for (const width of [640, 960, 1920])
      both(
        (type) =>
          at(`app/catalog/banners/${art.name}-banner-${String(width)}.${type}`),
        width,
        Math.round((width * 9) / 21),
        art.bannerMaster,
      );
  // The slice of the 1920 banner a phone shows in the homepage hero (#1118).
  if (art.banner)
    both(
      (type) => at(`app/catalog/banners/${art.name}-banner-phone.${type}`),
      720,
      823,
      art.bannerMaster,
    );
  // The slice a phone shows in the hub's band (#1118). Mobile Legends' band
  // has a canvas picture, which isn't graded; the test below checks its slice.
  if (art.banner && art.name !== "mlbb")
    both(
      (type) => at(`app/catalog/banners/${art.name}-banner-hub.${type}`),
      744,
      480,
      art.bannerMaster,
    );
  return files;
}

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "desktop", "file checks run once");
});

test("each phone cut is the slice its page frames (#1118)", async ({
  page,
}) => {
  const home = readFileSync(at("app/home/home.css"), "utf8");
  const band = readFileSync(at("app/catalog/game-band.css"), "utf8");
  for (const [slug, art] of Object.entries(records)) {
    if (!art.banner) continue;
    const frame = (css: string, rule: string) =>
      new RegExp(`${rule}[^{}]*\\{\\s*object-position: (\\d+)%`).exec(css)?.[1];
    const cuts = [
      {
        whole: `app/catalog/banners/${art.name}-banner-1920.webp`,
        cut: "phone",
        width: 720,
        height: 823,
        x: frame(home, `\\.home-portal-art\\[data-picture="${slug}"\\]`),
      },
      {
        // Mobile Legends' band has its own picture (page-pictures.ts).
        whole:
          art.name === "mlbb"
            ? "app/catalog/pictures/mlbb-granger-legend-1920.webp"
            : `app/catalog/banners/${art.name}-banner-1920.webp`,
        cut: "hub",
        width: 744,
        height: 480,
        // World of Warcraft has no rule: the picture is centred.
        x: frame(band, `\\[data-game="${slug}"\\]`) ?? "50",
      },
    ];
    for (const { whole, cut, width, height, x } of cuts) {
      expect(x, `${slug} has a frame`).toBeDefined();
      const data = (path: string) =>
        `data:image/${path.split(".").at(-1) ?? ""};base64,${readFileSync(at(path)).toString("base64")}`;
      const files = ["webp", "avif"].map((type) =>
        data(`app/catalog/banners/${art.name}-banner-${cut}.${type}`),
      );
      const differences = await page.evaluate(
        async ({ whole, files, width, height, x }) => {
          const pixels = async (src: string) => {
            const image = new Image();
            image.src = src;
            await image.decode();
            if (
              src !== whole &&
              (image.width !== width || image.height !== height)
            )
              throw new Error(`${String(image.width)}x${String(image.height)}`);
            const context = new OffscreenCanvas(width, height).getContext("2d");
            if (!context) throw new Error("No 2D context");
            context.imageSmoothingQuality = "high";
            const drawn = (image.width * height) / image.height;
            const left = ((drawn - width) * x) / 100;
            context.drawImage(image, -left, 0, drawn, height);
            return context.getImageData(0, 0, width, height).data;
          };
          const a = await pixels(whole);
          const found: number[] = [];
          for (const file of files) {
            const b = await pixels(file);
            let sum = 0;
            for (let i = 0; i < a.length; i++)
              sum += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
            found.push(sum / a.length);
          }
          return found;
        },
        { whole: data(whole), files, width, height, x: Number(x) },
      );
      for (const difference of differences)
        expect(difference, `${slug}'s ${cut} cut is its slice`).toBeLessThan(3);
    }
  }
});

test("every game art record is complete, sized, unscaled and graded", async ({
  page,
}) => {
  expect(Object.keys(records).length).toBeGreaterThan(0);
  for (const [slug, art] of Object.entries(records)) {
    expect(slug, "kit keys are game slugs").toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(art.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(["o7", "asset-3"]).toContain(art.grade);
    // Each master is recorded and in the repository at the recorded size.
    for (const master of [art.master, art.bannerMaster ?? art.master]) {
      expect(master.source.trim(), `${slug} source`).not.toBe("");
      expect(master.licence.trim(), `${slug} licence`).not.toBe("");
      for (const value of [master.focal.x, master.focal.y])
        expect(value >= 0 && value <= 100, `${slug} focal point`).toBe(true);
      expect(existsSync(repo(master.file)), `${slug} ${master.file}`).toBe(
        true,
      );
      const decoded = await decode(page, repo(master.file));
      expect([decoded.width, decoded.height]).toEqual([
        master.width,
        master.height,
      ]);
    }
    const files = exportsOf(art);
    expect(files.length, `${slug} ships at least one export`).toBeGreaterThan(
      0,
    );
    for (const file of files) {
      expect(existsSync(file.path), file.path).toBe(true);
      const pixels = await decode(page, file.path);
      // Heights from a ratio may round either way (1920 × 823 halves to 412).
      expect(pixels.width, file.path).toBe(file.width);
      expect(
        Math.abs(pixels.height - file.height),
        file.path,
      ).toBeLessThanOrEqual(1);
      // Never upscaled: every export fits inside its own master.
      expect(
        file.width <= file.master.width && file.height <= file.master.height,
        `${file.path} fits its master`,
      ).toBe(true);
      // O7: halving each channel's excess above 72 caps every channel at
      // 72 + 183 / 2 = 163.5. Lossy encoding may overshoot by a few levels.
      if (art.grade === "o7")
        expect(
          pixels.maxChannel,
          `${file.path} is graded (O7)`,
        ).toBeLessThanOrEqual(168);
    }
  }
});

test("every canvas picture is recorded, sized and never upscaled (#556)", async ({
  page,
}) => {
  const pictures = read<{
    game: string;
    ratio: [number, number];
    widths: number[];
    portrait?: { widths: number[] };
  }>("app/catalog/game-pictures.json");
  for (const [stem, picture] of Object.entries(pictures)) {
    const master = masters[picture.game]?.pictures?.[stem];
    if (!master) throw new Error(`${stem} has no master`);
    expect(master.source.trim(), `${stem} source`).not.toBe("");
    expect(master.licence.trim(), `${stem} licence`).not.toBe("");
    const decoded = await decode(page, repo(master.file));
    expect([decoded.width, decoded.height], master.file).toEqual([
      master.width,
      master.height,
    ]);
    const crop = master.crop ?? {
      x: 0,
      y: 0,
      width: master.width,
      height: master.height,
    };
    expect(
      crop.x + crop.width <= master.width &&
        crop.y + crop.height <= master.height,
    ).toBe(true);
    expect(picture.ratio).toEqual([crop.width, crop.height]);
    for (const width of picture.widths)
      for (const type of ["avif", "webp"]) {
        const path = at(
          `app/catalog/pictures/${stem}-${String(width)}.${type}`,
        );
        const pixels = await decode(page, path);
        expect(pixels.width, path).toBe(width);
        expect(
          Math.abs(pixels.height - (width * crop.height) / crop.width),
          path,
        ).toBeLessThanOrEqual(1);
        expect(width <= crop.width, `${path} is not upscaled`).toBe(true);
      }
    // The 2:3 phone band (portrait), from the same master.
    const band = master.portrait;
    for (const width of picture.portrait?.widths ?? [])
      for (const type of ["avif", "webp"]) {
        if (!band) throw new Error(`${stem} portrait has no band`);
        expect(
          band.x + band.width <= master.width &&
            band.y + band.height <= master.height,
        ).toBe(true);
        const path = at(
          `app/catalog/pictures/${stem}-portrait-${String(width)}.${type}`,
        );
        const pixels = await decode(page, path);
        expect(pixels.width, path).toBe(width);
        expect(
          Math.abs(pixels.height - (width * band.height) / band.width),
          path,
        ).toBeLessThanOrEqual(1);
        expect(width <= band.width, `${path} is not upscaled`).toBe(true);
      }
  }
});

test("Arabic pages never mirror game art (#374)", async ({ page }) => {
  await page.setContent(`<!doctype html>
    <html lang="ar" dir="rtl"><body>
      <div class="home-portal" id="publisher"><img class="home-portal-art" alt=""></div>
      <span class="home-rail-thumb" id="rail"><picture><img alt=""></picture></span>
      <div class="game-hub-banner aperture" data-rim><picture><img alt=""></picture></div>
      <div class="game-band-art"><picture><img alt=""></picture></div>
      <span class="game-thumbnail"><picture><img alt=""></picture></span>
      <span class="nav-game-thumb"><picture><img alt=""></picture></span>
    </body></html>`);
  for (const sheet of [
    "app/i18n/locale-scripts.css",
    "app/ui/primitives/aperture.css",
    "app/catalog/game-thumbnail.css",
    // Card #560: the game band (the hub's and every game list page's art).
    "app/catalog/game-band.css",
    // Card #559: the homepage's own sheet (portal banner, rail thumbnails).
    "app/home/home.css",
  ])
    await page.addStyleTag({ path: at(sheet) });
  const scales = await page.evaluate(() =>
    [...document.querySelectorAll("img")].map((image) => [
      image.closest(
        "[id], .game-hub-banner, .game-band-art, .game-thumbnail, .nav-game-thumb",
      )?.className,
      getComputedStyle(image).scale,
    ]),
  );
  expect(scales).toEqual([
    ["home-portal", "none"],
    ["home-rail-thumb", "none"],
    ["game-hub-banner aperture", "none"],
    ["game-band-art", "none"],
    ["game-thumbnail", "none"],
    ["nav-game-thumb", "none"],
  ]);
  const after = (id: string) =>
    page.evaluate((id) => {
      const portal = document.getElementById(id);
      if (!portal) throw new Error(`Missing ${id}`);
      return getComputedStyle(portal, "::after").scale;
    }, id);
  expect(await after("publisher")).toBe("none");
});
