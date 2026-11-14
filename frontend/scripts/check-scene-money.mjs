// No motion near money (threejs-experience-spec §6.5, skill decisions of
// 13 November 2026): once the home story's payment text can be seen, the
// story stage must be completely still. Scrolls the home page at a reading
// pace until `.home-payment` enters the viewport, stops, then compares a
// second of stage captures; any changed frame fails. Runs at 1024 and 1440
// px against a dev server or a VITE_3D_PREVIEW=1 build.
//
// Usage: node scripts/check-scene-money.mjs http://127.0.0.1:5211
import { chromium } from "@playwright/test";

const origin = process.argv[2] ?? "http://127.0.0.1:5211";
const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const failures = [];

for (const width of [1024, 1440]) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion: "no-preference",
  });
  await context.addInitScript(() => {
    sessionStorage.setItem("playora.preview-3d", "1");
    sessionStorage.setItem("playora.scenes.entrance.home", "1");
  });
  const tab = await context.newPage();
  await tab.goto(`${origin}/?3d=preview`, { waitUntil: "load" });
  await tab.waitForTimeout(2000);
  // Reading pace: 90 px every 50 ms until the payment text is on screen.
  for (let step = 0; step < 400; step += 1) {
    const top = await tab.evaluate(
      () =>
        document
          .querySelector(".home-story .home-payment")
          ?.getBoundingClientRect().top ?? Infinity,
    );
    if (top < (await tab.evaluate(() => innerHeight)) - 2) break;
    await tab.mouse.wheel(0, 90);
    await tab.waitForTimeout(50);
  }
  const live = await tab.evaluate(() => window.__playoraScenes?.live ?? null);
  if (live !== "story") {
    failures.push(`${width}: the story stage was not live (${String(live)})`);
    await context.close();
    continue;
  }
  const stage = tab.locator(".story-stage");
  const first = await stage.screenshot();
  let changed = 0;
  for (let shot = 0; shot < 14; shot += 1) {
    await tab.waitForTimeout(70);
    if (!(await stage.screenshot()).equals(first)) changed += 1;
  }
  console.log(
    `${width} px: ${changed} changed frames after the payment text appeared`,
  );
  if (changed > 0)
    failures.push(`${width}: the stage moved after the payment text appeared`);
  await context.close();
}
// A Climb target change while the payment text is on screen (a tall
// viewport shows both): the stage may swap in place once, never animate.
{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1200 },
    reducedMotion: "no-preference",
  });
  await context.addInitScript(() => {
    sessionStorage.setItem("playora.preview-3d", "1");
    sessionStorage.setItem("playora.scenes.entrance.home", "1");
  });
  const tab = await context.newPage();
  await tab.goto(`${origin}/?3d=preview`, { waitUntil: "load" });
  await tab.waitForTimeout(2000);
  // Place the payment text just inside the bottom edge.
  for (let step = 0; step < 400; step += 1) {
    const top = await tab.evaluate(
      () =>
        document
          .querySelector(".home-story .home-payment")
          ?.getBoundingClientRect().top ?? Infinity,
    );
    if (top < 1200 - 30) break;
    await tab.mouse.wheel(0, 60);
    await tab.waitForTimeout(50);
  }
  await tab.waitForTimeout(1500);
  const visible = await tab.evaluate(() => {
    const select = document.querySelectorAll(".story-climb-controls select")[1];
    const box = select?.getBoundingClientRect();
    return !!box && box.top >= 0 && box.bottom <= innerHeight;
  });
  if (!visible) {
    console.log("1440 × 1200: the target select is not on screen; skipped");
  } else {
    const select = tab.locator(".story-climb-controls select").nth(1);
    const options = await select.evaluate((element) =>
      [...element.options]
        .filter((option) => !option.disabled && !option.selected)
        .map((option) => option.value),
    );
    await select.selectOption(options.at(-1) ?? "");
    await tab.waitForTimeout(150);
    const stage = tab.locator(".story-stage");
    const first = await stage.screenshot();
    let changed = 0;
    for (let shot = 0; shot < 12; shot += 1) {
      await tab.waitForTimeout(70);
      if (!(await stage.screenshot()).equals(first)) changed += 1;
    }
    console.log(`1440 × 1200: ${changed} changed frames after a target change`);
    if (changed > 0)
      failures.push("1440 × 1200: the stage animated after a target change");
  }
  await context.close();
}

await browser.close();
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("No motion near money: PASS");
