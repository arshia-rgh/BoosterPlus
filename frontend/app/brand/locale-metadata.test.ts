import { expect, it } from "vitest";
import { canonicalPath, publicPageMetadata } from "./public-metadata";

it("keeps the language out of canonical queries without leaking checkout state", () => {
  expect(
    canonicalPath(
      "/games/demo/shop/product",
      "?lang=fr-CA&coupon=private&step=review",
    ),
  ).toBe("/games/demo/shop/product");
  expect(canonicalPath("/games", "?lang=en-US&after=cursor")).toBe(
    "/games?after=cursor",
  );
  expect(canonicalPath("/games", "?lang=zh-TW")).toBe("/games");
});

it("provides reciprocal seven-language alternates and the existing English default URL", () => {
  const result = publicPageMetadata(
    {},
    { origin: "https://playora.example", path: "/contact" },
  );
  expect(result).toContainEqual({
    tagName: "link",
    rel: "alternate",
    hrefLang: "ar",
    href: "https://playora.example/ar/contact",
  });
  expect(result).toContainEqual({
    tagName: "link",
    rel: "alternate",
    hrefLang: "zh-Hans",
    href: "https://playora.example/zh-hans/contact",
  });
  expect(result).toContainEqual({
    tagName: "link",
    rel: "alternate",
    hrefLang: "x-default",
    href: "https://playora.example/contact",
  });
  expect(
    result.filter((item) => "rel" in item && item.rel === "alternate"),
  ).toHaveLength(8);
});

it("gives each language page its own prefixed canonical and a bare home", () => {
  const root = { publicOrigin: "https://playora.example", locale: "ru" };
  const result = publicPageMetadata({
    matches: [{ id: "root", loaderData: root }] as never,
    location: { pathname: "/games", search: "?after=c&lang=ru" } as never,
  });
  expect(result).toContainEqual({
    tagName: "link",
    rel: "canonical",
    href: "https://playora.example/ru/games?after=c",
  });
  const home = publicPageMetadata(
    {},
    { origin: "https://playora.example", path: "/" },
  );
  expect(home).toContainEqual({
    tagName: "link",
    rel: "alternate",
    hrefLang: "ja",
    href: "https://playora.example/ja",
  });
});
