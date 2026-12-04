import { expect, test, type Page } from "@playwright/test";
import { fixture } from "./identity-fixtures";
test.use({ video: { mode: "on", size: { width: 1280, height: 720 } } });

/** Running animations that loop or last over 5 s (D3: none outside stages). */
function ambient(page: Page) {
  return page.evaluate(
    () =>
      document.getAnimations().filter((animation) => {
        const timing = animation.effect?.getTiming();
        return (
          animation.playState === "running" &&
          (timing?.iterations === Infinity || Number(timing?.duration) > 5000)
        );
      }).length,
  );
}

// The homepage's scroll reveals ("explorer-enter") and the hub's drifting
// backdrop are retired (R-033 no entrance animation, D3 no ambient loops,
// P-5 no stage). This keeps the video record of both pages and checks the
// rules that replaced them, with and without reduced motion.
test("records the homepage and a game hub under the current motion rules", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "");
  expect(await ambient(page)).toBe(0);
  // Scroll the whole page for the recording: finite frames, not a sleep.
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        const step = () => {
          window.scrollBy(0, innerHeight / 3);
          if (scrollY + innerHeight >= document.body.scrollHeight - 1)
            resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
  );
  expect(await ambient(page)).toBe(0);
  await page.goto(`/games/${fixture(info.project.name, "discovery_wow")}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await ambient(page)).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduce");
  expect(await ambient(page)).toBe(0);
});
