import { expect, it } from "vitest";
import { canonicalPath, publicPageMetadata } from "./public-metadata";

it.each([
  ["/contact/", "?utm_source=email", "/contact"],
  [
    "/games",
    "?after=mobile-legends&utm_medium=mail",
    "/games?after=mobile-legends",
  ],
  [
    "/games/game/news",
    "?after=cursor&kind=guide&utm_source=email",
    "/games/game/news?kind=guide&after=cursor",
  ],
  ["/games/game", "?service=shop&utm_source=email", "/games/game/shop"],
  // D8: boosting moved to a path; the old query forms point at it.
  ["/games/game", "?path=custom", "/games/game/boosting"],
  ["/games/game", "?service=boost&path=packages", "/games/game/boosting"],
  ["/games/game/boosting", "?coupon=KEEP&utm_source=x", "/games/game/boosting"],
  [
    "/games/game/boosting/custom",
    "?step=review&request=private",
    "/games/game/boosting/custom",
  ],
  [
    "/games/game/accounts",
    "?rank=Mythic&after=opaque%2Bcursor",
    "/games/game/accounts?rank=Mythic&after=opaque%2Bcursor",
  ],
  [
    "/games/game/shop",
    "?category=Passes&q=weekly",
    "/games/game/shop?q=weekly&category=Passes",
  ],
  [
    "/games/game/shop/product",
    "?variant=blue&quantity=2&step=review&request=private",
    "/games/game/shop/product",
  ],
  [
    "/games/game/reviews",
    "?rating=5&after=next",
    "/games/game/reviews?rating=5&after=next",
  ],
  [
    "/games/game/accounts",
    "?slug=other&sort=newest",
    "/games/game/accounts?sort=newest",
  ],
  ["/games/game", "?service=unknown&path=custom", "/games/game/boosting"],
  [
    "/games/game",
    "?service=shop&path=custom&q=pass&after=next",
    "/games/game/shop?q=pass&after=next",
  ],
  ["/terms", "?version=older-v1&utm_source=email", "/terms?version=older-v1"],
  [
    "/policies/privacy",
    "?version=older-v1",
    "/policies/privacy?version=older-v1",
  ],
])(
  "canonicalizes %s%s without losing distinct content",
  (path, search, expected) => {
    expect(canonicalPath(path, search)).toBe(expected);
  },
);

it("uses only a validated configured origin and omits canonical links on errors", () => {
  expect(publicPageMetadata()).toEqual([]);
  expect(
    publicPageMetadata(
      {},
      { origin: "https://playora.example", path: "/contact" },
    ).filter((item) => "rel" in item && item.rel === "canonical"),
  ).toEqual([
    {
      tagName: "link",
      rel: "canonical",
      href: "https://playora.example/contact",
    },
  ]);
  for (const origin of [
    null,
    "https://user:password@evil.example",
    "http://playora.example",
    "https://playora.example/subpath",
  ])
    expect(publicPageMetadata({}, { origin, path: "/contact" })).toEqual([]);
  expect(
    publicPageMetadata(
      { error: new Error("unavailable") },
      { origin: "https://playora.example", path: "/games/game" },
    ),
  ).toEqual([{ name: "robots", content: "noindex,follow" }]);
  expect(
    publicPageMetadata(
      {},
      { origin: "https://playora.example", path: "//evil.example" },
    ),
  ).toEqual([]);
});
