import { expect, test, type Page } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import { customerSession } from "../fixtures/supplier-shop/data";

let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-package-recovery-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(
      new URL("../fixtures/package-recovery", import.meta.url),
    ),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    appType: "spa",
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
    throw new Error("Missing fixture origin");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

const note = "Weekday evenings after seven";

/** Orders once; the answer is lost and the check after it fails too. */
async function loseFirstAnswer(page: Page) {
  const api = { keys: [] as string[], checks: 0, down: false };
  await page.route(/\/api\/v1\//, async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const send = (json: unknown, status = 200) =>
      route.fulfill({ json, status });
    if (path.endsWith("/session")) return send(customerSession);
    if (path.endsWith("/validate")) {
      const { answers } = request.postDataJSON() as { answers: unknown };
      return send({ answers, issues: [] });
    }
    if (path.includes("/me/order-requests/")) {
      api.checks += 1;
      return api.down
        ? send({ code: "unavailable" }, 503)
        : send({ order_id: "" });
    }
    if (path.endsWith("/orders")) {
      const { request_key } = request.postDataJSON() as { request_key: string };
      api.keys.push(request_key);
      api.down = true;
      return send({ code: "unavailable" }, 503);
    }
    return send({ code: "not_found" }, 404);
  });
  await page.goto(`${origin}/games/mobile-legends/packages/package_1`);
  await page.locator("#package-buy-action").click();
  const details = page.locator(".game-details-dialog");
  for (const select of await details.locator("select:visible").all())
    if (!(await select.inputValue())) await select.selectOption({ index: 1 });
  await details
    .getByRole("textbox", { name: "Preferred dates and times" })
    .fill(note);
  await details.getByRole("button", { name: "Review order" }).click();
  await page.getByRole("checkbox").check();
  await pay(page).click();
  await expect(checkAgain(page)).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Interrupted request" })
      .getByRole("alert"),
  ).toBeVisible();
  return api;
}
const pay = (page: Page) =>
  page.getByRole("button", { name: "Continue to payment" });
const checkAgain = (page: Page) =>
  page.getByRole("button", { name: "Check saved request" });

for (const way of ["pointer", "keyboard"] as const)
  test(`the page isn't blocked after a lost first answer and a failed check (#981, ${way})`, async ({
    page,
    hasTouch,
    browserName,
  }) => {
    const api = await loseFirstAnswer(page);
    // An invisible modal would still make the whole page inert.
    await expect(page.locator("dialog:modal")).toHaveCount(0);
    // Read, not scrolled: mobile WebKit has no mouse wheel.
    await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");

    api.down = false;
    const before = api.checks;
    if (way === "keyboard") {
      await expect(
        page.getByRole("heading", { name: "Resume your request" }),
      ).toBeFocused();
      // Safari's Tab skips buttons unless Option is held.
      await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
      await expect(checkAgain(page)).toBeFocused();
      await page.keyboard.press("Enter");
    } else if (hasTouch) await checkAgain(page).tap();
    else await checkAgain(page).click();
    await expect.poll(() => api.checks).toBeGreaterThan(before);

    // Nothing was saved: the review is back on top, with the same request.
    await expect(pay(page)).toBeVisible();
    await expect(page.locator("dialog:modal")).toHaveCount(2);
    await expect(page.getByRole("checkbox")).toBeChecked();
    await pay(page).click();
    await expect.poll(() => api.keys.length).toBe(2);
    expect(api.keys[1]).toBe(api.keys[0]);
  });

test("the typed details are still there after the check (#981)", async ({
  page,
}) => {
  const api = await loseFirstAnswer(page);
  api.down = false;
  await checkAgain(page).click();
  await expect(pay(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page
      .locator(".game-details-dialog")
      .getByRole("textbox", { name: "Preferred dates and times" }),
  ).toHaveValue(note);
});
