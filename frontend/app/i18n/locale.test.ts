import { describe, expect, it } from "vitest";
import {
  localeDirection,
  normalizeLocale,
  resolveLocale,
  localizeDestination,
  shouldRevalidateLocale,
} from "./locale";

describe("locale resolution", () => {
  it.each([
    ["ar-SA", "ar"],
    ["fr-CA", "fr"],
    ["fr-FR-u-nu-latn", "fr"],
    ["ja-JP-u-ca-japanese", "ja"],
    ["zh-Hans-CN-u-nu-hanidec", "zh-Hans"],
    ["zh-Latn", null],
    ["zh-Hans-TW", null],
    ["fr-US-CA", null],
    ["id-ID", "id"],
    ["ja-JP", "ja"],
    ["ru-RU", "ru"],
    ["zh-CN", "zh-Hans"],
    ["zh-SG", "zh-Hans"],
    ["zh-Hans", "zh-Hans"],
    ["zh-TW", null],
    ["zh-Hant-CN", null],
    ["de", null],
    ["../../ar", null],
  ])(
    "normalizes %s without inventing unsupported languages",
    (input, expected) => {
      expect(normalizeLocale(input)).toBe(expected);
    },
  );
  it("honors an explicit selection ahead of cookie and weighted browser preference", () => {
    expect(
      resolveLocale(
        new Request("https://example.test/orders?lang=ar", {
          headers: {
            cookie: "playora_locale=ja",
            "accept-language": "ru-RU, fr;q=0.8",
          },
        }),
      ),
    ).toBe("ar");
    expect(
      resolveLocale(
        new Request("https://example.test/orders", {
          headers: {
            cookie: "playora_locale=ja",
            "accept-language": "ru-RU, fr;q=0.8",
          },
        }),
      ),
    ).toBe("ja");
    expect(
      resolveLocale(
        new Request("https://example.test/orders", {
          headers: {
            "accept-language": "de;q=1, fr-CA;q=0.5, ru;q=0.9, ar;q=0",
          },
        }),
      ),
    ).toBe("ru");
  });
  it("matches supported extended browser tags and skips unsupported Chinese scripts", () => {
    for (const request of [
      new Request("https://playora.test/?lang=fr-FR-u-nu-latn"),
      new Request("https://playora.test/", {
        headers: { cookie: "playora_locale=fr-FR-u-nu-latn" },
      }),
      new Request("https://playora.test/", {
        headers: { "accept-language": "zh-Latn, fr-FR-u-nu-latn;q=0.8" },
      }),
    ])
      expect(resolveLocale(request)).toBe("fr");
  });
  it("ignores malformed cookies and explicitly unsupported traditional Chinese", () => {
    expect(
      resolveLocale(
        new Request("https://example.test/?lang=unsupported", {
          headers: {
            cookie: "playora_locale=%zz",
            "accept-language": "zh-TW, zh-Hant;q=0.8",
          },
        }),
      ),
    ).toBe("en");
    expect(localeDirection("ar")).toBe("rtl");
    expect(localeDirection("ja")).toBe("ltr");
  });
  it("uses English for an unsupported explicit preference instead of silently choosing another preference", () => {
    expect(
      resolveLocale(
        new Request("https://example.test/?lang=zh-TW", {
          headers: { cookie: "playora_locale=ar", "accept-language": "ja" },
        }),
      ),
    ).toBe("en");
    expect(
      resolveLocale(
        new Request("https://example.test/", {
          headers: { cookie: "playora_locale=de", "accept-language": "ja" },
        }),
      ),
    ).toBe("en");
    expect(
      resolveLocale(
        new Request("https://example.test/", {
          headers: { "accept-language": "zh-TW, ja;q=0.8" },
        }),
      ),
    ).toBe("ja");
  });
  it("preserves order keys, filters, fragments and an explicit destination locale", () => {
    expect(
      localizeDestination(
        "/orders?request_key=abc&section=messages#draft",
        "ar",
      ),
    ).toBe("/orders?request_key=abc&section=messages&lang=ar#draft");
    expect(
      localizeDestination(
        { pathname: "/orders", search: "?page=2", hash: "#history" },
        "fr",
      ),
    ).toEqual({
      pathname: "/orders",
      search: "?page=2&lang=fr",
      hash: "#history",
    });
    expect(localizeDestination("/orders?lang=ja", "ar")).toBe(
      "/orders?lang=ja",
    );
    for (const to of [
      "https://nowpayments.io/payment/?iid=10",
      "mailto:help@example.test",
      "//example.test/",
      "#main",
      "/api/v1/media/x/content",
    ])
      expect(localizeDestination(to, "ar")).toBe(to);
  });
  it("revalidates language selection but not transaction query state", () => {
    expect(
      shouldRevalidateLocale({
        currentUrl: new URL("https://example.test/orders?lang=en"),
        nextUrl: new URL("https://example.test/orders?lang=ar"),
      }),
    ).toBe(true);
    expect(
      shouldRevalidateLocale({
        currentUrl: new URL("https://example.test/orders?lang=ar"),
        nextUrl: new URL("https://example.test/orders?lang=ar&request_key=key"),
      }),
    ).toBe(false);
  });
});
