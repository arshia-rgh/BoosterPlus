import { expect, it } from "vitest";
import { publicOrigin, shareMetadata } from "./share";
it("uses only a configured HTTPS origin and never request-host metadata", () => {
  for (const value of [
    undefined,
    "",
    "http://example.com",
    "https://user:secret@example.com",
    "https://example.com/private",
    "https://example.com/?token=private",
    "https://example.com/#private",
    "//example.com",
    "bad",
  ])
    expect(publicOrigin(value)).toBeNull();
  expect(publicOrigin("https://playora.example/")).toBe(
    "https://playora.example",
  );
  expect(shareMetadata(null)).toEqual([]);
  const meta = shareMetadata("https://playora.example");
  expect(meta).toContainEqual({
    property: "og:image",
    content: "https://playora.example/brand/playora-share-v2.jpg",
  });
  expect(meta).toContainEqual({ property: "og:image:width", content: "1200" });
  expect(meta).toContainEqual({ property: "og:image:height", content: "630" });
  // The alt text describes the picture; it names no game characters.
  const alt = meta.find((item) => item.property === "og:image:alt")?.content;
  expect(alt).toMatch(/gems/);
  expect(alt).toMatch(/account card/);
  expect(alt).not.toMatch(/Miya|Illidan|Ahri/);
  expect(meta).toContainEqual({
    name: "twitter:card",
    content: "summary_large_image",
  });
  expect(meta.some((item) => item.property === "twitter:image")).toBe(false);
});
