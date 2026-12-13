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
  portal?: { ratio: [number, number]; master?: ArtMaster };
};
const records: Record<string, KitRecord> = Object.fromEntries(
  Object.entries(read<GameArt>("app/catalog/game-art.json")).map(
    ([slug, art]) => {
      const own = masters[slug];
      if (!own) throw new Error(`${slug} has no masters record`);
      // A portal master with no portal ratio would never be checked.
      if (own.portal && !art.portal)
        throw new Error(`${slug} has a portal master but no portal ratio`);
      if (own.banner && !art.banner)
        throw new Error(`${slug} has a banner master but no banner`);
      return [
        slug,
        {
          ...art,
          master: own.master,
          ...(own.banner && { bannerMaster: own.banner }),
          ...(art.portal && {
            portal: {
              ...art.portal,
              ...(own.portal && { master: own.portal }),
            },
          }),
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
  if (art.portal) {
    const [w, h] = art.portal.ratio;
    for (const width of art.portal.widths ?? [480, 960])
      both(
        (type) =>
          at(`public/artwork/portal/${art.name}-${String(width)}.${type}`),
        width,
        Math.round((width * h) / w),
        art.portal.master,
      );
  }
  return files;
}

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "desktop", "file checks run once");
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
    for (const master of [
      art.master,
      art.portal?.master ?? art.master,
      art.bannerMaster ?? art.master,
    ]) {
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

test("the homepage climb keeps the jade Goal ring at 3:1 against the picture (§15.10)", async ({
  page,
}) => {
  // The only picture the pair stands on. Goal is a 160 px disc at (352, 128)
  // of the 480 frame (home.css); the ring's surroundings are an annulus just
  // outside it, here in the 960 file's pixels.
  const data = readFileSync(
    at("public/artwork/portal/mlbb-climb-960.webp"),
  ).toString("base64");
  const ratio = await page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(
      new Blob([bytes], { type: "image/webp" }),
    );
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No 2D context");
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
    const linear = (v: number) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (r: number, g: number, b: number) =>
      0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    const seen: number[] = [];
    for (let y = 0; y < bitmap.height; y++)
      for (let x = 0; x < bitmap.width; x++) {
        const d = Math.hypot(x - 704, y - 256);
        if (d < 160 || d > 176) continue;
        const i = (y * bitmap.width + x) * 4;
        seen.push(
          luminance(pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0),
        );
      }
    seen.sort((a, b) => a - b);
    const behind = seen[Math.floor(seen.length * 0.95)] ?? 1;
    const jade = luminance(0x5b, 0xe3, 0xa0); // --jade-400
    return (jade + 0.05) / (behind + 0.05);
  }, data);
  expect(ratio).toBeGreaterThanOrEqual(3);
});

test("Arabic pages mirror only the climb picture, never game art (#374)", async ({
  page,
}) => {
  await page.setContent(`<!doctype html>
    <html lang="ar" dir="rtl"><body>
      <div class="home-portal" data-climb id="climb"><img alt=""></div>
      <div class="home-portal" id="publisher"><img alt=""></div>
      <div class="home-aperture" data-climb id="band"><img alt=""></div>
      <div class="game-hub-banner aperture" data-rim><picture><img alt=""></picture></div>
      <span class="game-thumbnail"><picture><img alt=""></picture></span>
      <span class="nav-game-thumb"><picture><img alt=""></picture></span>
    </body></html>`);
  for (const sheet of [
    "app/i18n/locale-scripts.css",
    "app/ui/primitives/aperture.css",
    "app/catalog/game-thumbnail.css",
  ])
    await page.addStyleTag({ path: at(sheet) });
  const scales = await page.evaluate(() =>
    [...document.querySelectorAll("img")].map((image) => [
      image.closest("[id], .game-hub-banner, .game-thumbnail, .nav-game-thumb")
        ?.className,
      getComputedStyle(image).scale,
    ]),
  );
  expect(scales).toEqual([
    ["home-portal", "-1 1"],
    ["home-portal", "none"],
    // Card #525: VALORANT's band carries data-climb while closed in.
    ["home-aperture", "none"],
    ["game-hub-banner aperture", "none"],
    ["game-thumbnail", "none"],
    ["nav-game-thumb", "none"],
  ]);
  const after = (id: string) =>
    page.evaluate((id) => {
      const portal = document.getElementById(id);
      if (!portal) throw new Error(`Missing ${id}`);
      return getComputedStyle(portal, "::after").scale;
    }, id);
  expect(await after("climb")).toBe("-1 1");
  expect(await after("publisher")).toBe("none");
  expect(await after("band")).toBe("none");
});
