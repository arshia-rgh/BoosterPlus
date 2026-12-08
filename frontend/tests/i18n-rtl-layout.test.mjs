import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium, webkit } from "@playwright/test";

// A local CSS fixture, not a claim about translated application journeys.
// No server, account, provider, network font or application data is used.
const sheets = [
  "ui/tokens.css",
  "ui/base.css",
  "i18n/locale-scripts.css",
  "ui/controls.css",
  "ui/site-chrome.css",
  "ui/forms.css",
  "shop/supplier-attention.css",
  "resale/marketplace.css",
  "media/slot.css",
  "catalog/rank-goal-fields.css",
  "catalog/rank-emblem.css",
];
const css = (
  await Promise.all(
    sheets.map((name) =>
      readFile(new URL(`../app/${name}`, import.meta.url), "utf8"),
    ),
  )
).join("\n");
const labels = {
  en: "Continue to account verification",
  ar: "المتابعة إلى التحقق من حسابك",
  fr: "Continuer vers la vérification de votre compte",
  id: "Lanjutkan ke verifikasi akun Anda",
  ja: "アカウントの本人確認に進む",
  "zh-Hans": "继续验证您的账户",
  ru: "Продолжить подтверждение вашей учётной записи",
};
const engine = process.env.PLAYWRIGHT_ENGINE ?? "chromium";
if (!["chromium", "webkit"].includes(engine))
  throw new Error("Unsupported RTL test engine");

test("RTL mirrors layout while keeping code, art and physical geometry intact", async (t) => {
  const browser = await { chromium, webkit }[engine].launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route("**/*", (route) => route.abort());
  await page.setContent(`<!doctype html><html lang="ar" dir="rtl"><head><style>${css}</style></head>
    <body class="storefront-app"><main>
      <div class="supplier-duplicate-risk" id="notice">تنبيه</div>
      <input id="email" type="email" value="person@example.test">
      <input id="url" type="url" value="https://example.test/item?id=123">
      <input id="otp" autocomplete="one-time-code" value="123456">
      <input id="password" type="password" value="example-secret">
      <input id="check" type="checkbox" checked>
      <code id="code">order-123/ABC</code>
      <span id="mixed" class="bidi-auto">Order 123 — رسالة</span>
      <svg id="back" class="icon" data-directional="true"></svg>
      <div id="fill" class="rank-ladder-fill"></div>
      <svg id="stroke" class="home-pair-stroke"></svg>
      <svg id="external" class="icon"></svg>
      <img id="art" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
      <div id="play" class="media-slot-play"></div>
      <div id="badge" class="media-slot-chips"></div>
      <div id="emblem" class="rank-goal-emblem"><img id="sprite" data-rank="epic" data-cell="4" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></div>
    </main></body></html>`);
  const result = await page.evaluate(() => {
    const style = (id, pseudo) =>
      getComputedStyle(document.getElementById(id), pseudo);
    return {
      notice: [
        style("notice").borderLeftWidth,
        style("notice").borderRightWidth,
      ],
      technical: ["email", "url", "otp", "password", "code"].map((id) => ({
        direction: style(id).direction,
        bidi: style(id).unicodeBidi,
      })),
      mixed: style("mixed").unicodeBidi,
      back: style("back").scale,
      fill: style("fill").scale,
      stroke: style("stroke").scale,
      external: style("external").scale,
      art: style("art").transform,
      play: style("play").transform,
      badge: [style("badge").left, style("badge").right],
      check: [
        style("check", "::before").borderLeftWidth,
        style("check", "::before").borderRightWidth,
      ],
      spriteOffset:
        document.getElementById("sprite").getBoundingClientRect().left -
        document.getElementById("emblem").getBoundingClientRect().left,
    };
  });
  // Build 43 draws this notice with a full border, so both sides match in RTL.
  assert.deepEqual(result.notice, ["1px", "1px"]);
  for (const value of result.technical)
    assert.deepEqual(value, { direction: "ltr", bidi: "isolate" });
  assert.equal(result.mixed, "plaintext");
  assert.equal(result.back, "-1 1");
  // Physical rank geometry follows the mirrored ladder stops.
  assert.equal(result.fill, "-1 1");
  assert.equal(result.stroke, "-1 1");
  assert.equal(result.external, "none");
  assert.equal(result.art, "none");
  assert.match(result.play, /^matrix\(1, 0, 0, 1, -24, -24\)$/);
  assert.equal(result.badge[0], "7.2px");
  assert.ok(parseFloat(result.badge[1]) > 350);
  assert.deepEqual(result.check, ["2px", "0px"]);
  assert.equal(result.spriteOffset, -224);
});

test("translated action labels wrap without hiding text or shrinking touch targets", async (t) => {
  const browser = await { chromium, webkit }[engine].launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route("**/*", (route) => route.abort());
  for (const [lang, label] of Object.entries(labels)) {
    await page.setContent(`<!doctype html><html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><head><style>${css}</style></head>
      <body class="storefront-app"><main style="width:180px"><button class="btn" data-variant="primary">${label}</button></main></body></html>`);
    const box = await page.locator("button").evaluate((button) => ({
      width: button.getBoundingClientRect().width,
      height: button.getBoundingClientRect().height,
      client: button.clientWidth,
      scroll: button.scrollWidth,
      font: getComputedStyle(button).fontFamily,
    }));
    assert.ok(box.width <= 180, `${lang}: action escaped its column`);
    assert.ok(box.height >= 44, `${lang}: target became too short`);
    assert.ok(box.scroll <= box.client + 1, `${lang}: label is clipped`);
    assert.match(box.font, /Playora Sans/);
  }
});

// The locale sheet loads before root.css, so its first layer use would fix
// the cascade order: it must open with the same order statement as tokens.css.
test("locale sheet declares the shared layer order first", async () => {
  const order = (text) => text.match(/^@layer [a-z, ]+;$/m)?.[0];
  const tokens = await readFile(
    new URL("../app/ui/tokens.css", import.meta.url),
    "utf8",
  );
  const locale = await readFile(
    new URL("../app/i18n/locale-scripts.css", import.meta.url),
    "utf8",
  );
  assert.ok(order(tokens));
  assert.equal(order(locale), order(tokens));
  assert.ok(locale.indexOf(order(tokens)) < locale.indexOf("@layer tokens {"));
});
