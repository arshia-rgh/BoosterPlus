import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { createServer as createHTTPServer } from "node:http";
import { once } from "node:events";
import { access, readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

async function freePort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}
test(
  "development launcher routes both applications and stops both children",
  { timeout: 60000 },
  async (t) => {
    // #14: a catalog API, so language-prefixed game pages render.
    const { configuration } = JSON.parse(
      await readFile(
        new URL(
          "./fixtures/mlbb-catalog/configuration167.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const backend = createHTTPServer((req, res) => {
      res.setHeader("Content-Type", "application/json");
      if (req.url === "/api/v1/auth/session")
        return res.end(JSON.stringify({ terms_version: "test-v1" }));
      if (req.url === "/api/v1/catalog/games/example")
        return res.end(
          JSON.stringify({
            id: "fixture-release",
            game_id: "fixture-game",
            slug: "example",
            version: 1,
            paused: false,
            created_at: "2026-10-25T00:00:00Z",
            configuration,
          }),
        );
      res.statusCode = 404;
      res.end(JSON.stringify({ code: "not_found" }));
    });
    backend.listen(0, "127.0.0.1");
    await once(backend, "listening");
    t.after(() => new Promise((resolve) => backend.close(resolve)));
    const storefront = await freePort();
    const admin = await freePort();
    assert.notEqual(storefront, admin);
    const roots = resolve(".react-router/dev");
    const before = new Set(await readdir(roots).catch(() => []));
    let launchRoot;
    const child = spawn(process.execPath, ["scripts/dev.mjs"], {
      env: {
        ...process.env,
        DEV_STOREFRONT_PORT: String(storefront),
        DEV_ADMIN_PORT: String(admin),
        API_ORIGIN: "http://127.0.0.1:" + String(backend.address().port),
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let startupOutput = "";
    const capture = (chunk) => {
      startupOutput = (startupOutput + chunk.toString()).slice(-16384);
    };
    child.stdout.on("data", capture);
    child.stderr.on("data", capture);
    const closed = once(child, "exit");
    const origin = "http://127.0.0.1:" + storefront;
    try {
      let ready = false;
      for (let attempt = 0; attempt < 100; attempt++) {
        if (child.exitCode !== null)
          throw new Error(
            `Development launcher exited before readiness (code ${child.exitCode}, signal ${child.signalCode}):\n${startupOutput}`,
          );
        try {
          const result = await fetch(origin + "/admin/orders", {
            signal: AbortSignal.timeout(500),
          });
          if (
            result.ok &&
            (await result.text()).includes('data-portal="admin"')
          ) {
            ready = true;
            break;
          }
        } catch {
          /* Startup is bounded and checked below. */
        }
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      assert.ok(
        ready,
        `Both Vite applications must start and render admin deep links through one origin:\n${startupOutput}`,
      );
      const created = (await readdir(roots)).filter(
        (name) => name.startsWith(`launch-${child.pid}-`) && !before.has(name),
      );
      assert.equal(created.length, 1);
      launchRoot = resolve(roots, created[0]);
      for (const application of ["admin", "storefront"]) {
        await access(
          resolve(
            launchRoot,
            application,
            ".react-router/types/+server-build.d.ts",
          ),
        );
      }
      const home = await fetch(origin);
      assert.equal(home.status, 200);
      const homeHTML = await home.text();
      assert.match(homeHTML, /class="home-page"/);
      assert.match(homeHTML, /id="home-title"/);
      assert.doesNotMatch(homeHTML, /rank-journey/);
      const asset = await fetch(origin + "/admin/@vite/client");
      assert.equal(asset.status, 200);
      assert.match(asset.headers.get("content-type"), /javascript/);
      assert.equal((await fetch(origin + "/admin/not-a-page")).status, 404);
      // #14: language prefixes route as in production (server.mjs).
      const reach = async (path) => {
        const response = await fetch(origin + path, { redirect: "manual" });
        return [response.status, response.headers.get("location")];
      };
      const html = async (path) => {
        const response = await fetch(origin + path, { redirect: "manual" });
        assert.equal(response.status, 200, path);
        return /<html[^>]*>/.exec(await response.text())?.[0] ?? "";
      };
      for (const [prefix, lang, dir] of [
        ["", "en", "ltr"],
        ["/ar", "ar", "rtl"],
        ["/fr", "fr", "ltr"],
        ["/id", "id", "ltr"],
        ["/ja", "ja", "ltr"],
        ["/zh-hans", "zh-Hans", "ltr"],
        ["/ru", "ru", "ltr"],
      ]) {
        const custom = `${prefix}/games/example/boosting/custom`;
        for (const path of [prefix || "/", `${prefix}/games/example`, custom])
          assert.match(
            await html(path),
            new RegExp(`lang="${lang}" dir="${dir}"`),
            path,
          );
        // Client navigation reads route data under the same basename.
        assert.equal(
          (await reach(`${custom}.data?_routes=routes%2Fservice`))[0],
          200,
        );
        assert.deepEqual(await reach(`${prefix}/orders/x/foo`), [
          302,
          `${prefix}/orders/x`,
        ]);
        assert.deepEqual(await reach(`${prefix}/no-such-page`), [404, null]);
      }
      assert.deepEqual(await reach("/ru/"), [301, "/ru"]);
      assert.deepEqual(await reach("/AR/games"), [301, "/ar/games"]);
      assert.deepEqual(await reach("/games?lang=ja&x=1"), [
        301,
        "/ja/games?x=1",
      ]);
      assert.deepEqual(await reach("/en/games"), [302, "/games"]);
      // Staff paths stay with the admin app, even with a saved language.
      const staff = await fetch(origin + "/admin/orders", {
        headers: { Cookie: "playora_locale=ar", Accept: "text/html" },
        redirect: "manual",
      });
      assert.equal(staff.status, 200);
      assert.match(await staff.text(), /data-portal="admin"/);
      // Public files are served before language routing, as in server.mjs.
      const icon = await fetch(origin + "/favicon.ico", {
        headers: { Cookie: "playora_locale=ar", Accept: "text/html" },
        redirect: "manual",
      });
      assert.equal(icon.status, 200);
      assert.equal(icon.headers.get("x-powered-by"), null);
      const saved = await fetch(origin + "/games", {
        headers: { Cookie: "playora_locale=ar", Accept: "text/html" },
        redirect: "manual",
      });
      assert.equal(saved.status, 302);
      assert.equal(saved.headers.get("location"), "/ar/games");
      assert.equal(saved.headers.get("x-powered-by"), null);
    } finally {
      child.kill("SIGTERM");
      await closed;
    }
    for (const port of [storefront, admin]) {
      await assert.rejects(
        fetch("http://127.0.0.1:" + port, { signal: AbortSignal.timeout(500) }),
      );
    }
    await assert.rejects(access(launchRoot), { code: "ENOENT" });
  },
);
test(
  "development launcher refuses an occupied port without replacing the listener",
  { timeout: 5000 },
  async () => {
    const server = createServer();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
      const child = spawn(process.execPath, ["scripts/dev.mjs"], {
        env: {
          ...process.env,
          DEV_STOREFRONT_PORT: String(server.address().port),
          DEV_ADMIN_PORT: String(await freePort()),
        },
        stdio: "ignore",
      });
      const [code] = await once(child, "exit");
      assert.notEqual(code, 0);
      assert.ok(server.listening);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  },
);
