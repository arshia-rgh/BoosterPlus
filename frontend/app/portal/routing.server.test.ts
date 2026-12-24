import { afterEach, expect, it, vi } from "vitest";
import { publicAPIHeaders, routingContext } from "./routing.server";
afterEach(() => vi.unstubAllEnvs());
function split() {
  vi.stubEnv("PUBLIC_ORIGIN", "https://playora.example");
  vi.stubEnv("ADMIN_PUBLIC_ORIGIN", "https://admin.playora.example");
  vi.stubEnv("BOOSTER_PUBLIC_ORIGIN", "https://booster.playora.example");
  vi.stubEnv("PROXY_SHARED_KEY", "x".repeat(40));
}
it("keeps local path-mode rendering without synthetic host selection", () => {
  vi.stubEnv("ADMIN_PUBLIC_ORIGIN", "");
  vi.stubEnv("BOOSTER_PUBLIC_ORIGIN", "");
  expect(routingContext(new Request("http://localhost/admin"))).toBeNull();
  expect(publicAPIHeaders(undefined)).toEqual({});
});
it("serializes only public routing context, never proxy credentials", () => {
  split();
  const context = routingContext(
    new Request("https://admin.playora.example/orders", {
      headers: { "X-Playora-Frontend-Portal": "admin" },
    }),
  );
  expect(context).toEqual({
    portal: "admin",
    origins: {
      customer: "https://playora.example",
      admin: "https://admin.playora.example",
      booster: "https://booster.playora.example",
    },
  });
  expect(JSON.stringify(context)).not.toContain("x".repeat(40));
  const authority = {
    "X-Booster-Proxy-Key": "x".repeat(40),
    "X-Playora-Request-Origin": "https://playora.example",
  };
  expect(publicAPIHeaders(undefined)).toEqual(authority);
  // Only the header that the Node entrypoint overwrites names the visitor (#317).
  const visit = (headers: HeadersInit) =>
    publicAPIHeaders(new Request("https://playora.example/", { headers }));
  expect(
    visit({
      "X-Booster-Client-Ip": "203.0.113.5",
      "X-Forwarded-For": "203.0.113.6",
    }),
  ).toEqual(authority);
  expect(visit({ "X-Playora-Frontend-Client-Ip": "198.51.100.7" })).toEqual({
    ...authority,
    "X-Booster-Client-Ip": "198.51.100.7",
  });
});
it("fails closed when split SSR lacks trusted role context or API authority", () => {
  split();
  expect(() =>
    routingContext(new Request("https://admin.playora.example/")),
  ).toThrow("routing context");
  vi.stubEnv("PROXY_SHARED_KEY", "");
  expect(() => publicAPIHeaders(undefined)).toThrow("API authority");
});

it("carries only the saved language out of the host cookie", () => {
  split();
  const ctx = routingContext(
    new Request("https://admin.playora.example/orders", {
      headers: {
        "X-Playora-Frontend-Portal": "admin",
        cookie: "private_session=example; playora_locale=ar-SA",
      },
    }),
  );
  expect(ctx?.savedLocale).toBe("ar");
  expect(JSON.stringify(ctx)).not.toContain("private_session");
});

it("sends the page's own request with every API read on the server (#317)", async () => {
  const { globSync, readFileSync } = await import("node:fs");
  const readers: string[] = [];
  for (const file of globSync(
    "{app,admin-app,booster-app}/**/*.server.{ts,tsx}",
  )) {
    const code = readFileSync(file, "utf8");
    const reads = code.match(/\bfetch\(/g)?.length ?? 0;
    if (reads) readers.push(file);
    // A read without it is counted under one address for all visitors, and so
    // is one with a made-up request.
    expect(
      code.match(/headers: publicAPIHeaders\(request\)/g)?.length ?? 0,
      file,
    ).toBe(reads);
    expect(code.match(/new Request\(/g)?.length ?? 0, file).toBe(
      code.match(/headers: request\.headers/g)?.length ?? 0,
    );
  }
  expect(readers.length).toBeGreaterThanOrEqual(8);
  // Only those modules know the API's address.
  for (const file of globSync("{app,admin-app,booster-app}/**/*.{ts,tsx}"))
    if (!/\.server\.|\.test\./.test(file))
      expect(readFileSync(file, "utf8"), file).not.toContain("API_ORIGIN");
});
