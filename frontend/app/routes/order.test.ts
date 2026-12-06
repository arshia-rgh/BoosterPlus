import { expect, it, vi } from "vitest";
vi.mock("../identity/identity", () => ({ default: () => null }));
vi.mock("../orders/detail", () => ({ default: () => null }));
const { loader } = await import("./order");

function location(path: string) {
  try {
    loader({ request: new Request("http://localhost" + path) });
    return null;
  } catch (thrown) {
    if (!(thrown instanceof Response)) throw thrown;
    return `${String(thrown.status)} ${thrown.headers.get("Location") ?? ""}`;
  }
}

it("moves query sections to paths and sends unknown sections to Overview", () => {
  expect(location("/orders/a")).toBeNull();
  expect(location("/orders/a/payment")).toBeNull();
  expect(location("/orders/a?section=help&from=active")).toBe(
    "302 /orders/a/help?from=active",
  );
  expect(location("/orders/a/foo")).toBe("302 /orders/a");
  expect(location("/orders/a?section=foo&from=active")).toBe(
    "302 /orders/a?from=active",
  );
});

it("does not redirect when no request is available", () => {
  expect(loader()).toBeNull();
});

it("redirects a client navigation to the page, never its .data path (build 10)", () => {
  // React Router's single fetch asks `/orders/:id.data?section=x`.
  expect(location("/orders/a.data?section=progress")).toBe(
    "302 /orders/a/progress",
  );
  expect(location("/orders/a.data")).toBeNull();
});

it("drops React Router's _routes parameter from the redirect (round 8, F8)", () => {
  expect(
    location("/orders/a.data?section=progress&_routes=routes%2Forder"),
  ).toBe("302 /orders/a/progress");
});

it.each(["ar", "fr", "id", "ja", "zh-hans", "ru"])(
  "redirects /%s order links like English; the basename is added once (card 13)",
  (prefix) => {
    for (const path of [
      "/orders/a",
      "/orders/a/payment",
      "/orders/a?section=messages&from=active",
      "/orders/a/foo",
      "/orders/a.data?section=progress&_routes=routes%2Forder",
    ])
      expect(location(`/${prefix}${path}`), path).toBe(location(path));
    expect(location(`/${prefix}/orders/a?section=messages`)).toBe(
      "302 /orders/a/messages",
    );
  },
);
