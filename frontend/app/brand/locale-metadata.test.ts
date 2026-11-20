import { expect, it } from "vitest";
import { canonicalPath, publicPageMetadata } from "./public-metadata";

it("keeps normalized locale routing in canonicals without leaking checkout state", () => {
  expect(
    canonicalPath(
      "/games/demo/shop/product",
      "?lang=fr-CA&coupon=private&step=review",
    ),
  ).toBe("/games/demo/shop/product?lang=fr");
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
    href: "https://playora.example/contact?lang=ar",
  });
  expect(result).toContainEqual({
    tagName: "link",
    rel: "alternate",
    hrefLang: "zh-Hans",
    href: "https://playora.example/contact?lang=zh-Hans",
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
