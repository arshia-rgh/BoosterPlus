import {
  expect,
  test,
  type Browser,
  type Locator,
  type Page,
} from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

// #1118: a 3x phone took the 1920 file for the picture at the top of these
// pages, which made them slower than before the redesign. The browser
// environment publishes no game with approved art, so the pages come from
// the synthetic fixtures.
test.skip(({ isMobile }) => isMobile, "the test sets its own screens");

const servers: ViteDevServer[] = [];
const origins: Record<string, string> = {};
test.beforeAll(async () => {
  for (const name of ["home", "immersive-cards"]) {
    const server = await createServer({
      configFile: false,
      envDir: false,
      // Own dependency cache per worker: a shared optimizer would reload
      // other specs' pages mid-test.
      cacheDir: fileURLToPath(
        new URL(
          `../../node_modules/.vite-headers-${name}-${process.env.TEST_WORKER_INDEX ?? "0"}`,
          import.meta.url,
        ),
      ),
      root: fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url)),
      publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
      server: {
        host: "127.0.0.1",
        port: 0,
        fs: { allow: [fileURLToPath(new URL("../../../", import.meta.url))] },
      },
      logLevel: "error",
    });
    await server.listen();
    servers.push(server);
    const address = server.httpServer?.address();
    if (!address || typeof address === "string")
      throw new Error("Missing fixture server address");
    origins[name] = `http://127.0.0.1:${String(address.port)}`;
  }
});
test.afterAll(async () => {
  await Promise.all(servers.map((server) => server.close()));
});

const pages = [
  ["home", "/", ".home-portal-art", /-banner-phone/, /-banner-1920/],
  [
    "immersive-cards",
    "/games/mobile-legends",
    ".game-band-art img",
    // The hub's slice; a phone wider than 440 px takes the 960 file.
    /-(hub|960)[-.]/,
    /-1920[-.]/,
  ],
  ...["/boosting", "/shop", "/accounts", "/news"].map(
    (path) =>
      [
        "immersive-cards",
        `/games/mobile-legends${path}`,
        ".game-band-art img",
        /-960[-.]/,
        /-1920[-.]/,
      ] as const,
  ),
] as const;

for (const [name, width, height, deviceScaleFactor, phone] of [
  ["a 3x phone", 390, 844, 3, true],
  ["a large phone", 480, 960, 3.5, true],
  ["a 2x tablet", 768, 1024, 2, false],
  ["a desktop", 1440, 900, 1, false],
] as const)
  test(`${name} loads only the ${phone ? "small" : "large"} header picture`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor,
    });
    for (const [fixture, path, selector, small, large] of pages) {
      const page = await context.newPage();
      const pictures: string[] = [];
      page.on("request", (request) => {
        if (request.resourceType() === "image") pictures.push(request.url());
      });
      await page.goto(`${origins[fixture] ?? ""}${path}`);
      const picture = page.locator(selector).first();
      await expect
        .poll(
          () =>
            picture.evaluate((image: HTMLImageElement) =>
              image.complete && image.naturalWidth ? image.currentSrc : "",
            ),
          { message: path },
        )
        .toMatch(phone ? small : large);
      // Nor does the hero's preload fetch the other one as well.
      if (path === "/")
        expect(
          pictures.filter((url) => (phone ? large : small).test(url)),
        ).toEqual([]);
      await page.close();
    }
    await context.close();
  });

test("the hub's slice fills the band and is the file a phone loads", async ({
  browser,
}) => {
  for (const width of [320, 390, 430, 440]) {
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      deviceScaleFactor: 3,
    });
    await page.goto(`${origins["immersive-cards"] ?? ""}/games/mobile-legends`);
    const picture = page.locator(".game-band-art img");
    await expect
      .poll(() =>
        picture.evaluate((image: HTMLImageElement) => image.currentSrc),
      )
      .toMatch(/-hub[-.]/);
    // Flatter than the slice, the band would show the picture larger. It is
    // flattest without a lead, as for a game that isn't open yet.
    await page.locator(".game-lead").evaluate((lead) => {
      lead.remove();
    });
    expect(
      await picture.evaluate((image) => image.clientWidth / image.clientHeight),
    ).toBeLessThanOrEqual(744 / 480);
    await page.close();
  }
});

for (const [fixture, path, header, later] of [
  // The rail's first two pictures are in a phone's first view.
  ["home", "/", ".home-portal-art", "li:nth-child(n + 3) .home-rail-thumb img"],
  [
    "immersive-cards",
    "/games/mobile-legends",
    ".game-band-art img",
    ".game-service-art img",
  ],
] as const) {
  const open = async (browser: Browser, width: number, height: number) => {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: width < 768 ? 3 : 1,
    });
    const asked: string[] = [];
    page.on("request", (request) => asked.push(request.url()));
    await page.goto(`${origins[fixture] ?? ""}${path}`);
    await expect(page.locator(later).last()).toBeAttached();
    return { page, asked };
  };
  const loaded = (page: Page) =>
    page
      .locator(later)
      .evaluateAll((images) =>
        images.map(
          (image) =>
            image instanceof HTMLImageElement &&
            image.complete &&
            image.naturalWidth > 0,
        ),
      );

  test(`${fixture}: a phone asks for the header picture before the later ones, which keep their space`, async ({
    browser,
  }) => {
    const { page, asked } = await open(browser, 390, 844);
    const last = page.locator(later).last();
    expect(
      await page
        .locator(later)
        .evaluateAll((images) =>
          images.map((image) => image.getAttribute("loading")),
        ),
    ).toEqual(Array(await page.locator(later).count()).fill("lazy"));
    await last.scrollIntoViewIfNeeded();
    // A jump straight to it leaves no empty box.
    await expect.poll(async () => (await loaded(page)).at(-1)).toBe(true);
    const at = (image: Locator) =>
      image.evaluate((element: HTMLImageElement) => element.currentSrc);
    const first = asked.indexOf(await at(page.locator(header).first()));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(asked.indexOf(await at(last))).toBeGreaterThan(first);
    // Its frame has the same size with and without the picture.
    const [full, empty] = await last.evaluate((image) => {
      const frame = image.closest("span");
      const size = () => {
        const box = frame?.getBoundingClientRect();
        return [box?.width, box?.height];
      };
      const shown = size();
      image.closest("picture")?.remove();
      return [shown, size()] as const;
    });
    expect(full.every((side) => Number(side) > 0)).toBe(true);
    expect(empty).toEqual(full);
    await page.close();
  });

  test(`${fixture}: a wide or tall screen shows them all without a scroll`, async ({
    browser,
  }) => {
    for (const [width, height] of [
      [1440, 900],
      [390, 2200],
    ] as const) {
      if (fixture === "home" && width === 390) continue; // Its rail scrolls sideways.
      const { page } = await open(browser, width, height);
      await expect
        .poll(async () => (await loaded(page)).every(Boolean), {
          message: String(width),
        })
        .toBe(true);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await page.close();
    }
  });
}
