import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, request as httpRequest } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { access, mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit, expect } from "@playwright/test";
import { localizationJourney } from "./localization.mjs";
import {
  cookieName,
  orderID,
  privateRecord,
  publicRecord,
  session,
} from "./fixtures.mjs";

const engine = process.env.PLAYWRIGHT_ENGINE ?? "chromium";
if (!["chromium", "webkit"].includes(engine))
  throw new Error("Unsupported portal test engine");
const evidenceDirectory = `.cache/portal-browser/${engine}`;
async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}
async function port() {
  const socket = createServer();
  const value = await listen(socket);
  await new Promise((resolve) => socket.close(resolve));
  return value;
}
async function stop(child) {
  if (child.exitCode !== null) return;
  const closed = once(child, "exit");
  child.kill("SIGTERM");
  await closed;
}
async function startCheck(frontendPort, host) {
  return new Promise((resolve, reject) => {
    const request = httpRequest(
      {
        hostname: "127.0.0.1",
        port: frontendPort,
        path: "/login",
        headers: { Host: host },
        timeout: 500,
      },
      (response) => {
        response.resume();
        response.on("end", () => resolve(response.statusCode === 200));
      },
    );
    request.on("timeout", () => request.destroy(new Error("Startup timeout")));
    request.on("error", reject);
    request.end();
  });
}
async function started(child, frontendPort, host) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw new Error("Frontend exited at startup");
    try {
      if (await startCheck(frontendPort, host)) return;
    } catch {
      // Only retry bounded local process startup, never application mutations.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Built portal frontend did not become ready");
}
async function healthySignInScene(page) {
  await expect(page.locator(".site-footer")).toHaveCount(0);
  await expect(page.locator(".site-ambient")).toHaveCount(0);
  // DESIGN §7.4 (card #558): the customer card stands on the six game
  // pictures under the steel logo stage; admin and Pro are a plain column
  // with the logo and portal pill, no art. No gate, backdrop, rain or
  // lightning on any portal.
  const scene = page.locator(".sign-in-layout");
  const portal = await scene.getAttribute("data-portal");
  await expect(scene.locator(".sign-in-gate")).toHaveCount(0);
  await expect(page.locator(".sign-in-split")).toHaveCount(0);
  const artwork = (root) =>
    root
      // The build inlines the small logo file as a data: URL.
      .locator("img:not(.brand-logo)")
      .evaluateAll((images) =>
        images
          .map((image) => new URL(image.currentSrc || image.src).pathname)
          .filter((path) => !path.startsWith("/brand/")),
      );
  if (portal === "customer") {
    await expect(scene).toHaveAttribute("data-layout", "scene");
    const art = scene.locator(".sign-in-art");
    await expect(art).toHaveAttribute("aria-hidden", "true");
    await expect(art.locator("img.sign-in-frame")).toHaveCount(6);
    await expect(scene.locator(".sign-in-brand")).toBeVisible();
    await expect(scene.locator(".sign-in-brand")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await expect(scene.locator(".sign-in-mark")).toHaveCount(0);
    // Artwork only on the decorative stage, never inside the card.
    assert.deepEqual(
      await artwork(scene.locator(".sign-in-panel")),
      [],
      "The sign-in card shows brand marks only, never artwork",
    );
  } else {
    await expect(scene).toHaveAttribute("data-layout", "column");
    await expect(scene.locator(".sign-in-art, .sign-in-brand")).toHaveCount(0);
    assert.deepEqual(
      await artwork(scene),
      [],
      "Staff sign-in shows brand marks only, never artwork",
    );
    const mark = scene.locator("p.sign-in-mark");
    await expect(mark).toBeVisible();
    await expect(mark.locator(".brand-logo")).toBeVisible();
    await expect(mark.locator(".staff-pill")).toHaveText(
      portal === "admin" ? "Admin" : "Pro",
    );
  }
  const outer = await scene.boundingBox();
  const panel = await scene.locator(".sign-in-panel").boundingBox();
  assert.ok(outer && panel);
  assert.ok(
    panel.x >= outer.x + 8 &&
      panel.y >= outer.y + 8 &&
      panel.x + panel.width <= outer.x + outer.width - 8 &&
      panel.y + panel.height <= outer.y + outer.height - 8,
    `Login controls stay inset within the sign-in layout on every viewport: ${JSON.stringify({ outer, panel })}`,
  );
  // Admin draws "Request account recovery"; SignIn and ProLogin "Can’t sign in?" (card #564).
  const recoveryTrigger = scene.getByRole("button", {
    name: portal === "admin" ? "Request account recovery" : "Can’t sign in?",
    exact: true,
  });
  const documentBounds = () =>
    scene.locator(".sign-in-panel").evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return {
        x: bounds.x + scrollX,
        y: bounds.y + scrollY,
        width: bounds.width,
        height: bounds.height,
      };
    });
  const beforeRecovery = await documentBounds();
  await recoveryTrigger.click();
  const recovery = page.getByRole("dialog", { name: "Recover your account" });
  await expect(recovery).toBeVisible();
  await expect(recovery.getByLabel("Current account email")).toBeFocused();
  const modalBounds = await recovery.boundingBox();
  const viewport = page.viewportSize();
  assert.ok(modalBounds && viewport);
  assert.ok(
    modalBounds.x >= 0 && modalBounds.x + modalBounds.width <= viewport.width,
  );
  await page.screenshot({
    path: `${evidenceDirectory}/${viewport.width}-${portal}-recovery.png`,
    fullPage: true,
  });
  assert.deepEqual(
    await documentBounds(),
    beforeRecovery,
    "Opening recovery must not resize or move the login card in the document",
  );
  await recovery.getByLabel("Current account email").fill("draft@example.test");
  // Native dialogs allow the browser chrome boundary (BODY), never background controls.
  for (let step = 0; step < 6; step += 1) {
    await page.keyboard.press("Shift+Tab");
    assert.equal(
      await recovery.evaluate(
        (element) =>
          document.activeElement === document.body ||
          element.contains(document.activeElement),
      ),
      true,
    );
  }
  await page
    .getByRole("button", { name: "Continue with Google", includeHidden: true })
    .evaluate((element) => element.focus());
  assert.equal(
    await recovery.evaluate(
      (element) =>
        document.activeElement === document.body ||
        element.contains(document.activeElement),
    ),
    true,
    "The page behind the modal must be inert",
  );
  await page.keyboard.press("Escape");
  await expect(recovery).not.toBeVisible();
  await expect(recoveryTrigger).toBeFocused();
  await recoveryTrigger.click();
  await expect(recovery.getByLabel("Current account email")).toHaveValue(
    "draft@example.test",
  );
  await recovery
    .getByRole("button", { name: "Close account recovery" })
    .click();
  await expect(recoveryTrigger).toBeFocused();
  assert.deepEqual(await documentBounds(), beforeRecovery);
  for (const removed of [
    ".sign-in-rain",
    ".sign-in-lightning-bolt",
    ".sign-in-lightning-glow",
    ".sign-in-story",
  ])
    await expect(scene.locator(removed)).toHaveCount(0);
}
async function healthyPage(page, expectedPortal) {
  await expect(page.locator("body")).toHaveAttribute(
    "data-portal",
    expectedPortal,
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
    false,
    "Portal page must not horizontally overflow",
  );
  // Read visibility and size in one browser task. A closing sheet can
  // otherwise disappear between counting visible controls and measuring them.
  const selects = await page.locator("select:visible").evaluateAll((controls) =>
    controls.map((control) => ({
      name: control.getAttribute("name"),
      height: control.getBoundingClientRect().height,
    })),
  );
  for (const { name, height } of selects) {
    assert.ok(
      height >= 44,
      `Native selects retain a usable touch target: ${name} is ${height}px high`,
    );
  }
  assert.equal(
    await page.evaluate(() => [...document.styleSheets].length > 0),
    true,
    "The actual SSR CSS assets must load",
  );
}
// The admin h1 names the record. The Pro page's h1 is "Assigned order" and the
// ID sits in the breadcrumb and the record's region name (card #567).
async function recordTitle(page, title) {
  if (title === "Order")
    return expect(
      page.getByRole("heading", { name: `${title} ${orderID}`, exact: true }),
    ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Assigned order",
  );
  await expect(
    page
      .getByRole("navigation", { name: "Breadcrumb" })
      .getByText(`${title} ${orderID.slice(0, 8)}`, { exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("region", { name: `${title} ${orderID}`, exact: true }),
  ).toBeVisible();
}
async function section(page, title, label, expected) {
  const record = page.getByRole("region", {
    name: `${title} ${orderID}`,
    exact: true,
  });
  await record.getByRole("link", { name: label, exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`/orders/${orderID}\\?section=${expected}$`),
  );
  await recordTitle(page, title);
  await expect(
    record.getByRole("link", { name: label, exact: true }),
  ).toHaveAttribute("aria-current", "page");
}

test(
  "isolated built admin and pro hosts retain clean portal navigation and host-only browser sessions",
  { timeout: 180000 },
  async (t) => {
    for (const application of ["storefront", "admin", "booster"])
      await access(`build/${application}/server/index.js`);
    await mkdir(evidenceDirectory, { recursive: true, mode: 0o700 });
    const frontendPort = await port();
    const origins = {
      customer: `http://playora.localhost:${frontendPort}`,
      admin: `http://admin.playora.localhost:${frontendPort}`,
      booster: `http://pro.playora.localhost:${frontendPort}`,
    };
    const secret = randomBytes(32).toString("hex");
    const seen = [];
    const violations = [];
    const unmatched = new Set();
    const backend = createServer((req, res) => {
      const path = new URL(req.url, "http://fixture.invalid").pathname;
      const portal = Object.entries(origins).find(
        ([, origin]) => origin === req.headers["x-playora-request-origin"],
      )?.[0];
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      const send = (body, status = 200) => {
        res.statusCode = status;
        res.end(JSON.stringify(body));
      };
      if (!portal || req.headers["x-booster-proxy-key"] !== secret) {
        violations.push("Missing trusted proxy binding");
        return send({ code: "permission_denied" }, 403);
      }
      const cookie = req.headers.cookie ?? "";
      seen.push({
        portal,
        path,
        cookie,
        audience: req.headers["x-playora-portal"] ?? "",
      });
      for (const other of ["customer", "admin", "booster"].filter(
        (role) => role !== portal,
      )) {
        if (
          cookie
            .split(/;\s*/)
            .some((part) => part.startsWith(cookieName(other) + "="))
        )
          violations.push(`A ${other} cookie crossed into ${portal}`);
      }
      if (req.method !== "GET") {
        violations.push(`Unexpected fixture mutation: ${req.method} ${path}`);
        return send({ code: "permission_denied" }, 403);
      }
      const declared = req.headers["x-playora-portal"];
      if (declared && declared !== portal)
        return send({ code: "permission_denied" }, 403);
      const authenticated = cookie
        .split(/;\s*/)
        .includes(`${cookieName(portal)}=verified-${portal}`);
      if (path === `/api/v1/auth/portals/${portal}/session`) {
        if (!cookie.includes(`${cookieName(portal)}=`))
          res.setHeader(
            "Set-Cookie",
            `${cookieName(portal)}=anonymous-${portal}; Path=/; HttpOnly; SameSite=Lax`,
          );
        return send(session(portal, authenticated));
      }
      if (path === "/api/v1/fixture/echo") return send({ portal, cookie });
      const publicValue = publicRecord(path);
      if (publicValue) return send(publicValue);
      if (!authenticated) return send({ code: "sign_in_required" }, 401);
      // The signed-in customer keeps the order/support widget after returning
      // from a staff host to public terms. Model its authenticated empty state
      // explicitly; unexpected routes must still fail the final assertion.
      if (portal === "customer" && path === "/api/v1/me/overview")
        return send({
          attention: [],
          active: [],
          upcoming: [],
          messages: [],
          progress: [],
          more_messages: false,
          more_attention: false,
          more_active: false,
          more_upcoming: false,
        });
      // The rail's unread-activity badge reads the newest notices page in
      // every portal; an empty page keeps the pill hidden.
      if (path === "/api/v1/me/notifications")
        return send({ notifications: [], next: "" });
      if (path === "/api/v1/admin/seller-discounts")
        return send({ items: [], pending_count: 0, next: "" });
      if (
        ["/api/v1/wallet/balance", "/api/v1/booster/wallet/balance"].includes(
          path,
        )
      )
        return send({
          available_minor: "0",
          held_minor: "0",
          promo_available_minor: "0",
          frozen: false,
          version: 1,
        });
      const value = privateRecord(path, portal);
      if (value) return send(value);
      unmatched.add(`${portal} ${path}`);
      return send({ code: "not_found" }, 404);
    });
    const backendPort = await listen(backend);
    t.after(
      () =>
        new Promise((resolve) => {
          backend.closeAllConnections();
          backend.close(resolve);
        }),
    );
    let serverOutput = "";
    const child = spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: String(frontendPort),
        APP_ENV: "test",
        FRONTEND_APP: "both",
        API_ORIGIN: `http://127.0.0.1:${backendPort}`,
        PUBLIC_ORIGIN: origins.customer,
        ADMIN_PUBLIC_ORIGIN: origins.admin,
        BOOSTER_PUBLIC_ORIGIN: origins.booster,
        PUBLIC_SITE_ORIGIN: origins.customer,
        PROXY_SHARED_KEY: secret,
        TERMS_VERSION: "synthetic-portal-v1",
        ACCOUNT_TERMS_TEXT: "Synthetic portal browser qualification terms.",
        TRUST_PROXY_CIDRS: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    for (const output of [child.stdout, child.stderr])
      output.on("data", (bytes) => {
        serverOutput = (serverOutput + bytes.toString()).slice(-40000);
      });
    t.after(async () => {
      await stop(child);
      await writeFile(`${evidenceDirectory}/server.log`, serverOutput, {
        mode: 0o600,
      });
    });
    await started(child, frontendPort, new URL(origins.customer).host);
    const browser = await (engine === "webkit" ? webkit : chromium).launch({
      ...(engine === "chromium"
        ? {
            args: [
              "--host-resolver-rules=MAP *.playora.localhost 127.0.0.1,MAP playora.localhost 127.0.0.1",
            ],
          }
        : {}),
    });
    t.after(() => browser.close());
    for (const viewport of [
      { name: "desktop", width: 1440, height: 1000 },
      { name: "mobile", width: 390, height: 844 },
    ]) {
      await t.test(`localized ${viewport.name}`, () =>
        localizationJourney(
          browser,
          origins,
          { width: viewport.width, height: viewport.height },
          evidenceDirectory,
        ),
      );
      await t.test(viewport.name, async () => {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          reducedMotion: "reduce",
        });
        await context.tracing.start({ screenshots: true, snapshots: true });
        const external = [];
        await context.route("**/*", (route) => {
          const url = new URL(route.request().url());
          if (![...Object.values(origins)].includes(url.origin)) {
            external.push(url.origin);
            return route.abort();
          }
          return route.continue();
        });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        const assetFailures = [];
        page.on("response", (response) => {
          if (
            /\/assets\/.*\.(?:js|css)(?:\?|$)/.test(response.url()) &&
            response.status() !== 200
          )
            assetFailures.push(`${response.status()} ${response.url()}`);
        });
        try {
          await page.goto(origins.customer + "/login");
          await expect(page.locator(".sign-in-panel")).toHaveCount(1);
          await healthySignInScene(page);
          await expect(
            page.locator(".google-sign-in img").filter({ visible: true }),
          ).toHaveAttribute("src", "/brand/google-signin.png");
          await page
            .getByRole("button", { name: "Continue with email" })
            .click();
          await expect(
            page.getByLabel("Email address", { exact: true }),
          ).toBeFocused();
          await expect(
            page.getByLabel("Email address", { exact: true }),
          ).toHaveAccessibleDescription("Enter your email address.");
          await healthyPage(page, "customer");
          await page.screenshot({
            path: `${evidenceDirectory}/${viewport.name}-customer-login.png`,
            fullPage: true,
          });
          // A customer cookie must never make either staff entry authenticated.
          await context.addCookies([
            {
              name: cookieName("customer"),
              value: "verified-customer",
              url: origins.customer,
              httpOnly: true,
              sameSite: "Lax",
            },
          ]);
          for (const portal of ["admin", "booster"]) {
            await page.goto(origins[portal] + "/login");
            await expect(page.getByRole("heading", { level: 1 })).toHaveText(
              portal === "admin"
                ? "Sign in to PLAYORA Admin"
                : "Sign in to PLAYORA Pro",
            );
            await expect(page.getByLabel("Work email address")).toBeVisible();
            await expect(
              page.getByRole("link", { name: /Visit the PLAYORA website/ }),
            ).toHaveCount(0);
            await expect(
              page.getByRole("link", { name: "account terms" }).first(),
            ).toHaveAttribute("href", origins.customer + "/terms");
            await expect(page.locator(".sign-in-panel")).toHaveCount(1);
            await healthySignInScene(page);
            await expect(
              page.locator(".google-sign-in img").filter({ visible: true }),
            ).toHaveAttribute("src", "/brand/google-signin.png");
            await page
              .getByRole("button", { name: "Continue with email" })
              .click();
            await expect(page.getByLabel("Work email address")).toBeFocused();
            await expect(page.getByLabel("Work email address")).toHaveAttribute(
              "aria-invalid",
              "true",
            );
            await expect(
              page.getByLabel("Work email address"),
            ).toHaveAccessibleDescription("Enter your work email.");
            await healthyPage(page, portal);
            await page.screenshot({
              path: `${evidenceDirectory}/${viewport.name}-${portal}-login.png`,
              fullPage: true,
            });

            // The fixture grants a synthetic session locally; no real sign-in,
            // authenticator, message or production action occurs in this runner.
            await context.addCookies([
              {
                name: cookieName(portal),
                value: `verified-${portal}`,
                url: origins[portal],
                httpOnly: true,
                sameSite: "Lax",
              },
            ]);
            await page.goto(origins[portal] + "/");
            await expect(page.getByRole("heading", { level: 1 })).toHaveText(
              portal === "admin" ? "Overview" : "Today",
            );
            await healthyPage(page, portal);
            // Panels keep the plain page colour (D6) and never download the
            // picture; Direction C removed the ambient backdrop entirely.
            await expect(page.locator(".site-ambient")).toHaveCount(0);
            assert.equal(
              await page.evaluate(
                () => getComputedStyle(document.body).backgroundImage,
              ),
              "none",
            );
            await page.waitForLoadState("networkidle");
            assert.deepEqual(
              await page.evaluate(() =>
                performance
                  .getEntriesByType("resource")
                  .map((entry) => entry.name)
                  .filter((name) => name.includes("ascension-")),
              ),
              [],
            );
            const orderLink =
              portal === "admin"
                ? page.getByRole("link", {
                    name: `Order ${orderID.slice(0, 8)}`,
                    exact: true,
                  })
                : page.getByRole("link", {
                    name: `View assignment ${orderID.slice(0, 8)} · Boost · Synthetic game`,
                    exact: true,
                  });
            if (portal === "admin") {
              // The header search finds modules at every width (DESIGN §7.1);
              // its result links keep the clean admin host path.
              const finder = page.getByRole("searchbox", {
                name: "Find a module",
              });
              await finder.fill("orders");
              await expect(
                page
                  .getByRole("list", { name: "Matching modules" })
                  .getByRole("link", { name: "Orders", exact: true }),
              ).toHaveAttribute("href", "/orders");
              await finder.press("Enter");
              await expect(page).toHaveURL(origins.admin + "/orders");
              await page
                .getByLabel("Search game or full order ID")
                .fill("Synthetic");
              await page
                .getByRole("button", { name: "Search", exact: true })
                .click();
              await expect(page).toHaveURL(
                origins.admin + "/orders?search=Synthetic",
              );
            } else {
              await page
                .getByRole("link", { name: "All orders", exact: true })
                .click();
              await expect(page).toHaveURL(origins.booster + "/orders");
            }
            await expect(page.getByRole("heading", { level: 1 })).toHaveText(
              portal === "admin" ? "Orders" : "Assigned work",
            );
            await expect(orderLink).toBeVisible();
            await healthyPage(page, portal);
            // Let fixture reads finish before deliberately replacing the document.
            await page.waitForLoadState("networkidle");
            await page.goto(origins[portal] + "/unknown-route");
            await expect(page.getByRole("heading", { level: 1 })).toHaveText(
              "We can’t find that page",
            );
            await expect(
              page.getByRole("link", {
                name:
                  portal === "admin"
                    ? "Return to Administration"
                    : "Return to Booster workspace",
                exact: true,
              }),
            ).toHaveAttribute("href", "/");
            await healthyPage(page, portal);
            await page.waitForLoadState("networkidle");
            await page.goto(origins[portal] + "/orders");
            await expect(orderLink).toHaveAttribute(
              "href",
              `/orders/${orderID}`,
            );
            await orderLink.click();
            await expect(page).toHaveURL(
              origins[portal] + `/orders/${orderID}`,
            );
            const title = portal === "admin" ? "Order" : "Assignment";
            await recordTitle(page, title);
            if (portal === "admin") {
              await section(page, title, "Quote & agreement", "quote");
              // Below 768 the admin is for reading (R-088): the form is
              // hidden behind a notice, so only desktop can hold a draft.
              const phone = viewport.width < 768;
              if (phone) {
                await expect(
                  page.getByText("Editing needs a larger screen.", {
                    exact: true,
                  }),
                ).toBeVisible();
                await expect(
                  page.getByLabel("Agreed scope", { exact: true }),
                ).toBeHidden();
              } else
                await page
                  .getByLabel("Agreed scope", { exact: true })
                  .fill("Synthetic unsaved quote draft");
              await section(page, title, "Activity", "history");
              await expect(
                page.getByText("Nothing has happened on this order yet.", {
                  exact: true,
                }),
              ).toBeVisible();
              await section(page, title, "Quote & agreement", "quote");
              if (!phone)
                await expect(
                  page.getByLabel("Agreed scope", { exact: true }),
                ).toHaveValue("Synthetic unsaved quote draft");
            } else {
              await section(page, title, "Progress", "progress");
              await page
                .getByLabel("Customer-visible update", { exact: true })
                .fill("Synthetic unsaved progress draft");
              await section(page, title, "Messages & proof", "messages");
              await expect(
                page.getByText(
                  "There's no shared chat for this job yet. Ask PLAYORA support to open it.",
                  { exact: true },
                ),
              ).toBeVisible();
              await section(page, title, "Progress", "progress");
              await expect(
                page.getByLabel("Customer-visible update", { exact: true }),
              ).toHaveValue("Synthetic unsaved progress draft");
            }
            await healthyPage(page, portal);
            await page.screenshot({
              path: `${evidenceDirectory}/${viewport.name}-${portal}-order.png`,
              fullPage: true,
            });
            await page.goBack();
            await expect(page).toHaveURL(
              new RegExp(
                `^${origins[portal]}/orders/${orderID}\\?section=${portal === "admin" ? "history" : "messages"}$`,
              ),
            );
            // Empty the visited draft before refreshing to avoid relying on a
            // browser's beforeunload prompt in this read-only journey.
            await section(
              page,
              title,
              portal === "admin" ? "Quote & agreement" : "Progress",
              portal === "admin" ? "quote" : "progress",
            );
            // A phone admin never held a draft (its form is hidden, R-088).
            if (portal !== "admin" || viewport.width >= 768)
              await page
                .getByLabel(
                  portal === "admin"
                    ? "Agreed scope"
                    : "Customer-visible update",
                  { exact: true },
                )
                .fill("");
            await page.reload();
            await recordTitle(page, title);
            await healthyPage(page, portal);
            const echo = await page.evaluate(async () =>
              (await fetch("/api/v1/fixture/echo")).json(),
            );
            assert.equal(echo.portal, portal);
            assert.match(
              echo.cookie,
              new RegExp(`${cookieName(portal)}=verified-${portal}`),
            );

            // Finish the current read-only view before intentionally replacing
            // its document; WebKit reports aborted cross-host reads as page errors.
            await page.waitForLoadState("networkidle");
            await page.goto(
              origins.customer + `/${portal}/orders?state=submitted`,
            );
            await expect(page).toHaveURL(
              origins[portal] + "/orders?state=submitted",
            );
            await expect(page.getByRole("heading", { level: 1 })).toHaveText(
              portal === "admin" ? "Orders" : "Assigned work",
            );
            // Complete the redirected queue's read before switching hosts on
            // the next iteration; a heading can render before its rows load.
            await expect(orderLink).toBeVisible();
            await page.waitForLoadState("networkidle");
          }
          await page.waitForLoadState("networkidle");
          // Staff shells have no footer since card #558 (DESIGN §7.1): return
          // to the public terms on the customer host, whose footer's Policies
          // column links to them.
          await page.goto(origins.customer + "/terms");
          await expect(
            page.getByText("Synthetic portal browser qualification terms.", {
              exact: true,
            }),
          ).toBeVisible();
          await expect(
            page
              .getByRole("contentinfo")
              .getByRole("navigation", { name: "Policies", exact: true })
              .getByRole("link", { name: "Terms and policies", exact: true }),
          ).toHaveAttribute("href", "/terms");
          const customerEcho = await page.evaluate(async () =>
            (await fetch("/api/v1/fixture/echo")).json(),
          );
          assert.equal(customerEcho.portal, "customer");
          assert.equal(customerEcho.cookie, "bp-session=verified-customer");
          // Signed in, the storefront header carries the wallet chip and
          // (at 1024+) the "Your account" menu, or the "Open menu" sheet
          // below 1024 (DESIGN §7.2).
          const wide = (page.viewportSize()?.width ?? 0) >= 1024;
          await page
            .getByRole("banner")
            .getByRole("button", {
              name: wide ? "Your account" : "Open menu",
              exact: true,
            })
            .click();
          if (wide) {
            const menu = page.getByRole("menu", { name: "Account menu" });
            await expect(
              menu.getByRole("menuitem", { name: "Orders", exact: true }),
            ).toHaveAttribute("href", "/orders");
            await expect(
              menu.getByRole("menuitem", { name: "Messages", exact: true }),
            ).toHaveAttribute("href", "/support");
          } else {
            await expect(
              page
                .getByRole("dialog", { name: "Menu" })
                .getByRole("link", { name: "Synthetic customer", exact: true }),
            ).toHaveAttribute("href", "/account");
          }
          await page.keyboard.press("Escape");
          await expect(
            wide ? page.getByRole("menu") : page.locator("#site-menu"),
          ).toBeHidden();
          await healthyPage(page, "customer");
          assert.deepEqual(external, []);
          assert.deepEqual(errors, []);
          assert.deepEqual(assetFailures, []);
        } finally {
          await context.tracing.stop({
            path: `${evidenceDirectory}/${viewport.name}-trace.zip`,
          });
          await context.close();
        }
      });
    }
    assert.deepEqual(violations, []);
    assert.deepEqual([...unmatched], []);
    for (const portal of ["admin", "booster"])
      assert(
        seen.some(
          (request) =>
            request.portal === portal &&
            request.path === `/api/v1/auth/portals/${portal}/session` &&
            request.audience === portal,
        ),
      );
    await writeFile(
      `${evidenceDirectory}/result.json`,
      JSON.stringify(
        {
          passed: true,
          engine,
          viewports: ["desktop", "mobile"],
          portals: ["admin", "booster"],
          requests: seen.length,
          synthetic: true,
          realBackendAuthenticationQualified: false,
        },
        null,
        2,
      ) + "\n",
      { mode: 0o600 },
    );
  },
);
