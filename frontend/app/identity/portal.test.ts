import { afterEach, expect, it, vi } from "vitest";
import {
  portalReturn,
  portalHeaders,
  portalFromPath,
  portalAPIPath,
  portalSecurity,
  sessionEventMatches,
  streamURL,
} from "./portal";
import { command, get, sessionSchema } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});
it("returns staff to exact editorial and shop sections without crossing portal boundaries", () => {
  for (const path of [
    "/admin/news/article?section=publication",
    "/admin/news/article?section=editor",
    "/admin/shop/product?section=stock",
  ]) {
    expect(portalReturn(path + "&token=private#secret", "admin")).toBe(path);
    expect(portalReturn(path, "customer")).toBeNull();
    expect(portalReturn(path, "booster")).toBeNull();
  }
  expect(portalReturn("/admin/news/article?section=stock", "admin")).toBe(
    "/admin/news/article",
  );
  expect(portalReturn("/admin/shop/product?section=write", "admin")).toBe(
    "/admin/shop/product",
  );
});
it("keeps a bounded game selection for seller intake without private query data", () => {
  expect(
    portalReturn("/sell/new?slug=mobile-legends&title=private", "customer"),
  ).toBe("/sell/new?slug=mobile-legends");
  expect(portalReturn("/sell/new?slug=../private", "customer")).toBe(
    "/sell/new",
  );
});
it("resumes a sell draft and step, and the open editor, after sign-in", () => {
  const draft = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  expect(
    portalReturn(
      `/sell/new?slug=mobile-legends&draft=${draft}&step=media&title=private`,
      "customer",
    ),
  ).toBe(`/sell/new?slug=mobile-legends&draft=${draft}&step=media`);
  expect(
    portalReturn(
      "/sell/new?slug=mobile-legends&draft=not-a-draft&step=media",
      "customer",
    ),
  ).toBe("/sell/new?slug=mobile-legends");
  expect(
    portalReturn(
      `/sell/new?slug=mobile-legends&draft=${draft}&step=other`,
      "customer",
    ),
  ).toBe(`/sell/new?slug=mobile-legends&draft=${draft}`);
  expect(
    portalReturn(`/sell/${draft}?section=details&edit=1`, "customer"),
  ).toBe(`/sell/${draft}?section=details&edit=1`);
  expect(
    portalReturn(`/sell/${draft}?section=overview&edit=1`, "customer"),
  ).toBe(`/sell/${draft}?section=overview`);
});
it("keeps the order a first review is about, and nothing else", () => {
  const order = "a7000099-0000-4000-8000-000000000099";
  expect(
    portalReturn(`/reviews/new?order=${order}&token=private`, "customer"),
  ).toBe(`/reviews/new?order=${order}`);
  expect(portalReturn("/reviews/new?order=private", "customer")).toBe(
    "/reviews/new",
  );
  expect(portalReturn(`/reviews/one?order=${order}`, "customer")).toBe(
    "/reviews/one",
  );
});
it("rejects cross-portal routes, normalized traversal and secret query data", () => {
  for (const path of [
    "//evil.test",
    "https://evil.test",
    "/admin/../orders",
    "/orders/%2e%2e/admin",
    "/orders/%252e%252e",
    "/orders\\x",
    "/orders/./x",
    "/unknown",
    "/orders\n",
  ])
    expect(portalReturn(path, "customer")).toBeNull();
  expect(portalReturn("/admin/orders", "customer")).toBeNull();
  expect(portalReturn("/booster/orders", "admin")).toBeNull();
  expect(portalReturn("/booster/orders", "customer")).toBeNull();
  expect(portalReturn("/orders", "booster")).toBeNull();
  expect(
    portalReturn(
      "/admin/orders/one?section=messages&email=private#token",
      "admin",
    ),
  ).toBe("/admin/orders/one?section=messages");
  expect(
    portalReturn(
      "/games/mlbb/packages/rank?variant=solo&secret=no",
      "customer",
    ),
  ).toBe("/games/mlbb/packages/rank?variant=solo");
  expect(portalReturn("/booster/account/security", "booster")).toBe(
    "/booster/account/security",
  );
});
it("selects explicit API context only for declared shared and fixed endpoints", () => {
  expect(portalFromPath("/administrator")).toBe("customer");
  expect(portalFromPath("/admin/orders")).toBe("admin");
  expect(portalHeaders("/me/overview", "admin")).toEqual({});
  expect(portalHeaders("/me/profile", "admin")).toEqual({
    "X-Playora-Portal": "admin",
  });
  expect(portalAPIPath("/auth/session", "booster")).toBe(
    "/auth/portals/booster/session",
  );
  expect(portalSecurity("admin")).toBe("/admin/account/security");
  expect(streamURL("/conversations/id", 3, "booster")).toBe(
    "/api/v1/conversations/id/stream?after=3&portal=booster",
  );
  expect(streamURL("/admin/conversations/id", 3, "admin")).toBe(
    "/api/v1/admin/conversations/id/stream?after=3",
  );
});
it("does not let unrelated or unscoped events clear another portal", () => {
  expect(
    sessionEventMatches(new Event("boosterplus:session-changed"), "admin"),
  ).toBe(false);
  expect(
    sessionEventMatches(
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "customer" },
      }),
      "admin",
    ),
  ).toBe(false);
  expect(
    sessionEventMatches(
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "admin" },
      }),
      "admin",
    ),
  ).toBe(true);
});
const session = {
  portal: "admin",
  user: null,
  csrf_token: "a".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: [],
  terms_version: "test",
  terms_url: "/terms",
};
it("does not send a pending mutation after portal navigation", async () => {
  window.history.replaceState({}, "", "/admin/orders");
  let resolve: ((response: Response) => void) | undefined;
  const fetcher = vi.fn(
    () =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  const result = command("/admin/orders/id/action", {});
  window.history.replaceState({}, "", "/account");
  resolve?.(new Response(JSON.stringify(session)));
  await expect(result).rejects.toThrow("portal changed");
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher).toHaveBeenCalledWith(
    "/api/v1/auth/portals/admin/session",
    expect.objectContaining({ headers: { "X-Playora-Portal": "admin" } }),
  );
});
it("rejects a bootstrap response from a different audience", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(session)))),
  );
  await expect(get("/auth/session", sessionSchema, "customer")).rejects.toThrow(
    "context changed",
  );
});
it("uses the selected staff cookie audience for bootstrap and mutation", async () => {
  window.history.replaceState({}, "", "/admin/orders");
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(session)))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetcher);
  await command("/auth/logout");
  expect(fetcher).toHaveBeenNthCalledWith(
    2,
    "/api/v1/auth/portals/admin/logout",
    expect.objectContaining({
      headers: {
        "X-Playora-Portal": "admin",
        "Content-Type": "application/json",
        "X-CSRF-Token": session.csrf_token,
      },
    }),
  );
});

it("preserves only bounded public configurator intent through customer sign-in", () => {
  const reference = "58b15562-a8bb-46a0-b8d5-0926b6166bb6";
  expect(
    portalReturn(
      `/games/mlbb/services/boost?step=review&coupon=SAVE10&request=${reference}&note=private`,
      "customer",
    ),
  ).toBe(
    `/games/mlbb/services/boost?coupon=SAVE10&step=review&request=${reference}`,
  );
  expect(
    portalReturn(
      "/games/mlbb/packages/rank?variant=solo&request=wrong&coupon=private%20text&step=review",
      "customer",
    ),
  ).toBe("/games/mlbb/packages/rank?variant=solo");
});

it("keeps only bounded customer and admin order conversation channels through sign-in", () => {
  expect(
    portalReturn(
      "/orders/owned?section=messages&channel=coordination&secret=x",
      "customer",
    ),
  ).toBe("/orders/owned?section=messages&channel=coordination");
  expect(
    portalReturn(
      "/orders/owned?section=payment&channel=coordination",
      "customer",
    ),
  ).toBe("/orders/owned?section=payment");
  expect(
    portalReturn("/orders/owned?section=messages&channel=internal", "customer"),
  ).toBe("/orders/owned?section=messages");
  expect(
    portalReturn(
      "/admin/orders/owned?section=messages&channel=coordination",
      "admin",
    ),
  ).toBe("/admin/orders/owned?section=messages&channel=coordination");
});

it("preserves bounded staff record and editor destinations without carrying private query data", () => {
  expect(
    portalReturn("/admin/orders/one?section=quote&scope=private", "admin"),
  ).toBe("/admin/orders/one?section=quote");
  expect(
    portalReturn(
      "/admin/orders/one?section=messages&channel=coordination&message=private",
      "admin",
    ),
  ).toBe("/admin/orders/one?section=messages&channel=coordination");
  expect(
    portalReturn(
      "/booster/orders/one?section=access&secret=private",
      "booster",
    ),
  ).toBe("/booster/orders/one?section=access");
  expect(portalReturn("/admin?view=audit&actor=private", "admin")).toBe(
    "/admin?view=audit",
  );
  expect(
    portalReturn(
      "/admin/catalog?game=11111111-1111-4111-8111-111111111111&section=catalog-pricing&draft=private",
      "admin",
    ),
  ).toBe(
    "/admin/catalog?game=11111111-1111-4111-8111-111111111111&section=catalog-pricing",
  );
  expect(
    portalReturn("/admin/catalog?game=../bad&section=catalog-pricing", "admin"),
  ).toBe("/admin/catalog");
});
it("retains bounded shop options after sign-in without recipient data", () => {
  expect(
    portalReturn(
      "/games/mlbb/shop/item?variant=global&quantity=2&player_id=private",
      "customer",
    ),
  ).toBe("/games/mlbb/shop/item?variant=global&quantity=2");
  expect(portalReturn("/games/mlbb/shop/item?quantity=101", "customer")).toBe(
    "/games/mlbb/shop/item",
  );
  // An interrupted request's reference (#858), and nothing that is not one.
  const request = "11111111-1111-4111-8111-111111111111";
  expect(
    portalReturn(
      `/games/mlbb/shop/item?request=${request}&coupon=SAVE&step=review&player_id=private`,
      "customer",
    ),
  ).toBe(`/games/mlbb/shop/item?request=${request}`);
  for (const bad of [
    "../bad",
    request.toUpperCase().replace("-4", "-1"),
    request + "0",
    "11111111-1111-1111-8111-111111111111",
  ])
    expect(
      portalReturn(`/games/mlbb/shop/item?request=${bad}`, "customer"),
    ).toBe("/games/mlbb/shop/item");
  for (const path of ["/games/mlbb/shop", "/shop", "/orders"])
    expect(
      portalReturn(`${path}?request=${request}`, "customer") ?? "",
    ).not.toContain(request);
});

it.each(["admin", "booster"] as const)(
  "keeps %s profile security sessions and recovery return paths scoped",
  (portal) => {
    for (const section of [
      "settings",
      "security",
      "sessions",
      "recovery",
      "preferences",
    ]) {
      const path = `/${portal}/account/${section}`;
      expect(portalReturn(`${path}?token=private#secret`, portal)).toBe(path);
      expect(portalReturn(path, "customer")).toBeNull();
      expect(
        portalReturn(path, portal === "admin" ? "booster" : "admin"),
      ).toBeNull();
    }
  },
);

it("preserves an order-scoped staff earnings review through authentication", () => {
  const id = "22200000-0000-4000-8000-000000000001";
  expect(
    portalReturn(
      `/admin/finance?view=booster-earnings&order_id=${id}`,
      "admin",
    ),
  ).toBe(`/admin/finance?view=booster-earnings&order_id=${id}`);
});

// D15: "Sign in to continue" from a D8 boosting page returns there; the
// allowlist accepts only those paths and still refuses every unsafe form.
it("returns a customer to the D8 boosting configurator after sign-in", () => {
  expect(portalReturn("/games/x/boosting/custom?step=review", "customer")).toBe(
    "/games/x/boosting/custom?step=review",
  );
  expect(portalReturn("/games/x/boosting/rank_boost", "customer")).toBe(
    "/games/x/boosting/rank_boost",
  );
  expect(portalReturn("/games/x/boosting", "customer")).toBe(
    "/games/x/boosting",
  );
  for (const unsafe of [
    "//evil.example/games/x/boosting",
    "https://evil.example/games/x/boosting",
    "/games/x/boosting/../../admin",
    "/games/x/boosting/custom/extra",
    "/admin/orders",
    "/booster/orders",
    "/games/x\\boosting/custom",
    "\\\\evil.example/games/x/boosting",
    "/games/x/boosting%2F..%2F..%2Fadmin",
    "/games%2Fx/boosting/custom",
  ])
    expect(portalReturn(unsafe, "customer"), unsafe).toBeNull();
});

it("returns a customer to an order section path after sign-in (round 31)", () => {
  for (const section of ["messages", "progress", "delivery", "payment", "help"])
    expect(portalReturn(`/orders/abc/${section}`, "customer")).toBe(
      `/orders/abc/${section}`,
    );
  expect(portalReturn("/orders/abc", "customer")).toBe("/orders/abc");
  for (const unsafe of [
    "//evil.example/orders/abc/help",
    "https://evil.example/orders/abc/help",
    "/orders/abc/../../admin",
    "/orders/abc/help/extra",
    "/orders/abc/overview",
    "/orders/abc/unknown",
    "/orders/abc\\help",
    "\\\\evil.example/orders/abc/help",
    "/orders/abc%2Fhelp",
    "/orders%2Fabc/help",
  ])
    expect(portalReturn(unsafe, "customer"), unsafe).toBeNull();
  // Staff portals keep their own order routes; a customer path is not one.
  expect(portalReturn("/orders/abc/help", "admin")).toBeNull();
  expect(portalReturn("/orders/abc/help", "booster")).toBeNull();
});

it("keeps the conversation channel on a customer's Messages path through sign-in (round 36, 03 §3.1)", () => {
  expect(
    portalReturn(
      "/orders/owned/messages?channel=coordination&secret=x",
      "customer",
    ),
  ).toBe("/orders/owned/messages?channel=coordination");
  expect(
    portalReturn("/orders/owned/progress?channel=coordination", "customer"),
  ).toBe("/orders/owned/progress");
  expect(
    portalReturn("/orders/owned/messages?channel=internal", "customer"),
  ).toBe("/orders/owned/messages");
});

it("passes only one literal known channel, on the exact customer Messages path (round 36, D15)", () => {
  // Only "support" and "coordination", spelled out, once.
  expect(
    portalReturn("/orders/owned/messages?channel=support", "customer"),
  ).toBe("/orders/owned/messages?channel=support");
  for (const query of [
    "channel=Support",
    "channel=support%20",
    "channel=%73upport",
    "channel=coordination%00",
    "channel=support&channel=coordination",
    "channel=coordination&channel=internal",
    "channel=",
  ])
    expect(portalReturn(`/orders/owned/messages?${query}`, "customer")).toBe(
      "/orders/owned/messages",
    );
  // The query form keeps the same rule.
  expect(
    portalReturn(
      "/orders/owned?section=messages&channel=support&channel=coordination",
      "customer",
    ),
  ).toBe("/orders/owned?section=messages");
  // Never on another path, a staff portal's customer path, or a near miss.
  expect(portalReturn("/orders/owned/help?channel=support", "customer")).toBe(
    "/orders/owned/help",
  );
  expect(
    portalReturn("/orders/owned/messages/x?channel=support", "customer"),
  ).toBeNull();
  expect(
    portalReturn("/orders/owned/messages?channel=support", "admin"),
  ).toBeNull();
  expect(
    portalReturn("/orders/owned/messages?channel=support", "booster"),
  ).toBeNull();
});
