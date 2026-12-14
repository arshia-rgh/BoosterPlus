// No motion on money (retargeted under owner approval OA-1 (a), 15 November
// 2026; implementation-plan §4 note 3). The rule was "once the home story's
// payment text can be seen, the story stage is completely still"; the story
// is gone, and the rule is now "no motion on any price or amount".
//
// On every money slot ([data-money-slot]: the configurator's estimate card
// and bottom bar, the home hero's estimate, the featured prices on home, the
// hub, the boosting list, the shop and the accounts list; order amounts on
// the order record, through the step-track and ladder fills, from BT-08):
// - during the Rank Ladder's first-view fill and during a change fill, the
//   slot is pixel-identical across frames for each value it shows (the
//   original zero-changed-frame tolerance);
// - it shows only an empty slot, "Updating…" ([data-updating]) or a value
//   the slot settles on: through a first fill, the value after the window;
//   through a goal change, the old or the new API value. No intermediate
//   rendered value (no count-up, JavaScript or CSS), one height throughout;
// - a value that changes while a frame is captured counts once per value
//   change: more in-transit frames than value changes is motion;
// - getAnimations() is empty on the slot and on every ancestor up to its
//   [data-money-card].
// Same viewports (1024 × 900, 1440 × 900, 1440 × 1200) and capture cadence
// (14 captures 70 ms apart through a first fill, 12 after a change) as the
// original. Runs against a dev server or a production build.
//
// Usage: node scripts/check-scene-money.mjs http://127.0.0.1:5211
import { chromium } from "@playwright/test";

const origin = process.argv[2] ?? "http://127.0.0.1:5211";
const configurator = "/games/mobile-legends/boosting/custom";
// Page tiles are rasterized on the CPU (--disable-gpu-rasterization); WebGL
// and compositing stay on the GPU (ANGLE Metal), so scenes and coins still
// run on the Full tier. GPU tile raster isn't deterministic at the colour
// level: on build 14 (H-R11-1) the shop's featured price at 1440 × 1200, at
// a half-pixel y, flipped between two pictures that differed in 2 pixels by
// one colour level (the anti-aliased end of the struck-out price's line),
// with the same text and nothing animating, in 7 of 12 runs. With CPU raster:
// 0 of 12. The comparison stays pixel-identical.
const browser = await chromium.launch({
  args: [
    "--use-angle=metal",
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--disable-gpu-rasterization",
  ],
});
const failures = [];

/** One sample of every visible money slot: text, state, height, animations. */
const sampleSlots = (tab) =>
  tab.evaluate(() =>
    [...document.querySelectorAll("[data-money-slot]")]
      .filter((slot) => {
        const box = slot.getBoundingClientRect();
        return (
          box.width > 0 &&
          box.height > 0 &&
          box.bottom > 0 &&
          box.top < innerHeight
        );
      })
      .map((slot) => {
        const card = slot.closest("[data-money-card]");
        const moving = [];
        for (let node = slot; node; node = node.parentElement) {
          for (const animation of node.getAnimations())
            moving.push(
              `${node.className || node.tagName}: ${
                animation.animationName ?? animation.transitionProperty
              }`,
            );
          if (node === card) break;
        }
        return {
          id: [...document.querySelectorAll("[data-money-slot]")].indexOf(slot),
          text: slot.textContent.replace(/\s+/g, " ").trim(),
          updating: slot.getAttribute("data-updating") === "true",
          height: Math.round(slot.getBoundingClientRect().height * 10) / 10,
          box: (({ x, y, width, height }) => ({ x, y, width, height }))(
            slot.getBoundingClientRect(),
          ),
          card: !!card,
          moving,
        };
      }),
  );

/**
 * Captures `shots` frames `gap` ms apart and checks the rule on each slot.
 * Returns every value text the slots showed (not "Updating…"), for
 * `onlyValues` once the settled values are known.
 */
async function watch(tab, label, shots, gap, requireSlot = true) {
  const frames = [];
  for (let shot = 0; shot < shots; shot += 1) {
    const slots = await sampleSlots(tab);
    const pictures = [];
    for (const slot of slots) {
      const target = tab.locator("[data-money-slot]").nth(slot.id);
      // A clip of the viewport at the slot's box, not locator.screenshot():
      // that one waits until the element is stable, and a moving amount
      // never is, so it would wait the motion out (round 8).
      const picture = await tab
        .screenshot({ clip: slot.box })
        .then((buffer) => buffer.toString("base64"))
        .catch(() => null);
      // A value that changed while the frame was taken is in transit: its
      // text is still checked, its picture is not compared.
      const after = await target
        .evaluate(
          (element) =>
            `${element.getAttribute("data-updating") === "true"}|${element.textContent.replace(/\s+/g, " ").trim()}`,
        )
        .catch(() => null);
      // A frame that could not be captured counts as in transit too.
      pictures.push(after === `${slot.updating}|${slot.text}` ? picture : null);
    }
    frames.push(
      slots.map((slot, index) => ({ ...slot, picture: pictures[index] })),
    );
    if (shot < shots - 1) await tab.waitForTimeout(gap);
  }
  const ids = new Set(frames.flat().map((slot) => slot.id));
  const shown = [];
  let changed = 0;
  for (const id of ids) {
    const seen = frames.flatMap((frame) =>
      frame.filter((slot) => slot.id === id),
    );
    const missingCard = seen.find((slot) => !slot.card);
    if (missingCard)
      failures.push(`${label}: money slot ${id} has no [data-money-card]`);
    for (const slot of seen) {
      if (slot.moving.length)
        failures.push(
          `${label}: money slot ${id} animates: ${slot.moving.join(", ")}`,
        );
      if (!slot.updating) shown.push(slot.text);
    }
    // Each value change can be caught mid-capture at most once; any more
    // in-transit frames mean the value moved between captures.
    const key = (slot) => `${slot.updating}|${slot.text}`;
    let changes = 0;
    for (let index = 1; index < seen.length; index += 1)
      if (key(seen[index]) !== key(seen[index - 1])) changes += 1;
    const transit = seen.filter((slot) => slot.picture === null).length;
    if (transit > changes)
      failures.push(
        `${label}: money slot ${id} changed during ${transit} captures but showed ${changes} value changes (motion)`,
      );
    const heights = new Set(seen.map((slot) => slot.height));
    if (heights.size > 1)
      failures.push(
        `${label}: money slot ${id} changed height (${[...heights].join(" → ")} px)`,
      );
    // Pixel-identical for each value shown: group by text and state.
    const groups = new Map();
    for (const slot of seen) {
      const key = `${slot.updating}|${slot.text}`;
      if (slot.picture === null) continue;
      const first = groups.get(key);
      if (first === undefined) groups.set(key, slot.picture);
      else if (slot.picture !== first) changed += 1;
    }
    console.log(
      `${label}: slot ${id}: ${[...groups.keys()].map((key) => key.split("|")[1] || "(empty)").join(" → ")}`,
    );
  }
  console.log(
    `${label}: ${changed} changed frames on money (${ids.size} slots, ${shots} captures)`,
  );
  if (changed > 0)
    failures.push(`${label}: money moved (${changed} changed frames)`);
  if (!ids.size && requireSlot)
    failures.push(`${label}: no money slot on screen`);
  return shown;
}

/** Every value shown must be empty or one of `values` (no count-up). */
function onlyValues(label, shown, values) {
  for (const text of new Set(shown))
    if (text && !values.has(text))
      failures.push(
        `${label}: "${text}" is neither the old nor the new value (count-up)`,
      );
}

/** Chooses a stop on the Rank Ladder for one end (inside `scope`). */
async function pick(tab, side, index, scope = "body") {
  const root = tab.locator(scope).first();
  const mode = root.locator(`.rank-ladder-mode input[value="${side}"]`).first();
  if (await mode.count()) await mode.check();
  await root.locator(".rank-ladder-track .rank-ladder-stop").nth(index).click();
}

/**
 * Fills the configurator's other required estimate answers: every required
 * select gets its first option; the MLBB catalog's number fields get fixed,
 * valid values.
 */
async function completeEstimate(tab) {
  for (const [label, value] of [
    [/^Current stars/, "2"],
    [/^Goal stars/, "0"],
    [/^Earliest preferred completion/, "24"],
    [/^Latest preferred completion/, "72"],
  ]) {
    const field = tab.getByLabel(label);
    if (await field.count()) await field.first().fill(value);
  }
  const selects = await tab.locator("select:visible").all();
  for (const select of selects) {
    const pick = await select.evaluate((element) => {
      const label = element.labels?.[0]?.textContent ?? "";
      if (!element.required && !/required/i.test(label)) return null;
      if (element.value) return null;
      return (
        [...element.options].map((option) => option.value).find(Boolean) ?? null
      );
    });
    if (pick) await select.selectOption(pick);
  }
}

/** The figure a slot settles on after the debounce and the request. */
async function settled(tab) {
  await tab
    .waitForFunction(
      () =>
        [...document.querySelectorAll("[data-money-slot]")].some(
          (slot) =>
            slot.getAttribute("data-updating") !== "true" &&
            /\d/.test(slot.textContent),
        ),
      undefined,
      { timeout: 10_000 },
    )
    .catch(() => undefined);
  await tab.waitForTimeout(600);
  return new Set(
    (await sampleSlots(tab))
      .filter((slot) => !slot.updating)
      .map((slot) => slot.text),
  );
}

/** A goal change: only old, "Updating…" or new; nothing moves. */
async function goalChange(tab, label, to, scope = "body") {
  const before = await settled(tab);
  await pick(tab, "goal", to, scope);
  const shown = await watch(tab, label, 12, 70);
  const after = await settled(tab);
  onlyValues(label, shown, new Set([...before, ...after]));
}

/** A first-view fill: only the value the slot settles on after it. */
async function firstFill(tab, label, requireSlot = true) {
  const shown = await watch(tab, label, 14, 70, requireSlot);
  if (shown.length) onlyValues(label, shown, await settled(tab));
}

// 1. The configurator at 1024 × 900, 1440 × 900 and 1440 × 1200: a restored
// climb's first-view fill, then a change fill, with the estimate on screen.
for (const [width, height] of [
  [1024, 900],
  [1440, 900],
  [1440, 1200],
]) {
  const label = `${width} × ${height} configurator`;
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: "no-preference",
  });
  const tab = await context.newPage();
  let draft = null;
  tab.on("request", (request) => {
    if (
      /\/catalog\/games\/[^/]+\/estimate$/.test(request.url()) &&
      request.method() === "POST"
    )
      draft = request.postDataJSON();
  });
  await tab.goto(`${origin}${configurator}`, { waitUntil: "load" });
  await tab.waitForSelector(".rank-ladder");
  await pick(tab, "current", 4);
  await pick(tab, "goal", 5);
  await completeEstimate(tab);
  await settled(tab);
  if (!draft) {
    failures.push(`${label}: no estimate request`);
    await context.close();
    continue;
  }
  // Restore the same climb from a draft (configuration-draft.ts format).
  await tab.evaluate(({ release_id, service, answers }) => {
    sessionStorage.setItem(
      "playora.configuration",
      JSON.stringify({
        release: release_id,
        service,
        pack: "",
        variant: "",
        expires: Date.now() + 600_000,
        answers,
      }),
    );
  }, draft);
  await tab.goto(`${origin}${configurator}`, { waitUntil: "load" });
  await tab
    .waitForSelector('.rank-ladder[data-fill="initial"]', { timeout: 10_000 })
    .catch(() =>
      failures.push(
        `${label}: the restored climb did not start its first fill`,
      ),
    );
  await firstFill(tab, `${label} first fill`);
  await goalChange(tab, `${label} goal change`, 6);
  await context.close();
}

/**
 * Scrolls `locator`'s element into view with the DOM's own scrollIntoView.
 * Playwright's scrollIntoViewIfNeeded (and hover) wait until the element is
 * stable, and a price that is counting up is never stable, so they would
 * wait the count out and hide it from the captures.
 */
const reveal = (locator) =>
  locator.evaluate((element) => {
    element.scrollIntoView({ block: "nearest" });
  });

/**
 * A featured offers row (home's row, also on the hub, the boosting list and
 * the shop from BT-07): every price is a money slot and stays still while its
 * card is hovered.
 */
async function featuredRow(tab, label) {
  // Card #384: the home's catalog cards hold their price in a money slot.
  const featured = tab.locator(
    ".featured-row-price, .home-offer > [data-money-slot]",
  );
  // Only the hub's row is in the server render. The boosting list, the shop
  // and the accounts list read their promotions in the browser and show the
  // row after that read, so wait for a price before deciding there is none.
  await featured
    .first()
    .waitFor({ timeout: 10_000 })
    .catch(() => undefined);
  if (await featured.count()) {
    const unhooked = await featured.evaluateAll(
      (prices) =>
        prices.filter((price) => !price.matches("[data-money-slot]")).length,
    );
    if (unhooked)
      failures.push(
        `${label}: ${unhooked} featured prices are not money slots`,
      );
    // The values before the row is brought into view (none if it is below
    // the fold), then the captures start at once: a price that moves when
    // it comes into view is caught moving.
    const still = await settled(tab);
    await reveal(featured.first());
    await tab
      .locator(".featured-row-card, .home-offer")
      .first()
      .hover({ force: true });
    const prices = await watch(tab, `${label} featured prices`, 12, 70);
    onlyValues(
      `${label} featured prices`,
      prices,
      new Set([...still, ...(await settled(tab))]),
    );
  } else console.log(`${label}: no featured prices on the page`);
}

// 2. The home page at 1024, 1440 and 1440 × 1200: the hero ladder's
// first-view fill and a change fill, then the featured prices. The hero
// prices only when the catalog allows it (BT-05, option A: the MLBB catalog
// never does), so a money slot is optional there; any that shows must stay
// still, and when the hero does show a price, a goal change is checked as
// on the configurator. Every featured price must be a money slot, and stays
// still while its card is hovered.
for (const [width, height] of [
  [1024, 900],
  [1440, 900],
  [1440, 1200],
]) {
  const label = `${width} × ${height} home`;
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: "no-preference",
  });
  const tab = await context.newPage();
  await tab.goto(`${origin}/`, { waitUntil: "load" });
  const hero = ".home-hero";
  if (!(await tab.locator(`${hero} .rank-ladder`).count())) {
    failures.push(`${label}: no Rank Ladder on the home hero`);
    await context.close();
    continue;
  }
  const filling = await tab
    .waitForSelector(`${hero} .rank-ladder[data-fill="initial"]`, {
      timeout: 10_000,
    })
    .then(
      () => true,
      () => false,
    );
  if (!filling)
    failures.push(`${label}: the hero ladder did not start its first fill`);
  await firstFill(tab, `${label} first fill`, false);
  await tab.waitForTimeout(2000);
  // The visitor's own change (goal → Mythic): a change fill.
  const priced = (await tab.locator(`${hero} [data-money-slot]`).count()) > 0;
  const before = priced ? await settled(tab) : new Set();
  await pick(tab, "goal", 6, hero);
  const shown = await watch(tab, `${label} change fill`, 12, 70, false);
  if (priced) {
    onlyValues(
      `${label} change fill`,
      shown,
      new Set([...before, ...(await settled(tab))]),
    );
    await goalChange(tab, `${label} goal change`, 7, hero);
  } else console.log(`${label}: no price on the hero (catalog has none)`);
  await featuredRow(tab, label);
  await context.close();
}

// 3. The featured rows on the hub, the boosting list, the shop list and the
// accounts list, at the same viewports: hooked, and still while a card is
// hovered.
for (const [width, height] of [
  [1024, 900],
  [1440, 900],
  [1440, 1200],
]) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: "no-preference",
  });
  const tab = await context.newPage();
  for (const path of [
    "/games/mobile-legends",
    "/games/mobile-legends/boosting",
    "/games/mobile-legends/shop",
    "/games/mobile-legends/accounts",
  ]) {
    await tab.goto(`${origin}${path}`, { waitUntil: "load" });
    await featuredRow(tab, `${width} × ${height} ${path}`);
  }
  await context.close();
}

// 4. Order amounts (BT-08) at the same viewports: a paid boost's Payment
// section, where the status card's "Paid" step fills, and a completed
// boost's Progress section, where its ladder fills. Signed in as the
// fixture's rich customer in a fresh context, so the played flag is unset.
// Every amount there is a money slot and stays still through the fill. The
// moments qualify only on the moments fixture (backend action names,
// MOCK_MOMENTS=1); elsewhere the amounts are still checked, and the log
// says the fill did not run.
for (const [width, height] of [
  [1024, 900],
  [1440, 900],
  [1440, 1200],
]) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: "no-preference",
  });
  const tab = await context.newPage();
  await tab.goto(`${origin}/api/v1/__review/signin?as=maya`, {
    waitUntil: "load",
  });
  for (const [path, moment] of [
    ["/orders/a211eed5-0de7-4000-8000-000000000005/payment", "payment"],
    ["/orders/f188c5f3-0de7-4000-8000-000000000007/progress", "completed"],
  ]) {
    const label = `${width} × ${height} ${path}`;
    await tab.goto(`${origin}${path}`, { waitUntil: "load" });
    const card = tab.locator(`[data-moment="${moment}"][data-moment-play]`);
    const playing = await card
      .first()
      .waitFor({ timeout: 10_000 })
      .then(
        () => true,
        () => false,
      );
    // Scrolls use reveal(), never scrollIntoViewIfNeeded (see reveal).
    if (playing) {
      await reveal(card.first());
      await tab
        .locator("[data-moment-seen]")
        .first()
        .waitFor({ timeout: 10_000 })
        .catch(() => undefined);
      console.log(`${label}: ${moment} moment playing`);
    } else console.log(`${label}: no ${moment} moment on this fixture`);
    // The fill runs on its own once seen, so the amount is brought into view
    // while it plays (in a short viewport it sits below the status card). A
    // section without amounts (Progress) has nothing to follow.
    const amounts = tab.locator("[data-money-slot]");
    if (!(await amounts.count())) {
      console.log(`${label}: no amounts in this section`);
      continue;
    }
    await reveal(amounts.first());
    await firstFill(tab, `${label} order amounts`);
  }
  await context.close();
}

await browser.close();
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("No motion near money: PASS");
