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
  it.each([
    ["", "fr,xx;q=0.1", "fr"],
    ["", "fr;Q=0.2,ja;q=0.5", "ja"],
    ["", "ru;q=0.500,ar;q=0.5", "ru"],
    ["", "fr;q=broken,ja;q=0.6", "ja"],
    ["", "fr;q=1.1,ar;q=0.001", "ar"],
    ["", "fr;q=1e0,ja;q=0.125", "ja"],
    ["", "fr;q=0.9999,ja;q=0.5", "ja"],
    ["", "fr;other=1,ja;q=0.5", "ja"],
    ["", "fr;q=1;q=0,ja;q=0.5", "ja"],
    ["", "fr_CA,ja;q=1.", "ja"],
    ["", "ru;q=0,zh-Hant;q=1,*,id;q=0.8", "id"],
    ["", "fr," + "x".repeat(4093), "fr"],
    ["", "fr," + "x".repeat(4094), "en"],
    ["playora_locale=", "ja", "ja"],
    ["playora_locale=%66r", "ja", "fr"],
    ['playora_locale="%72u"', "ja", "ru"],
    ["playora_locale=%zz", "ja", "en"],
    ["playora_locale=zh%2DTW", "ja", "en"],
    ["playora_locale=fr; playora_locale=ru", "ja", "fr"],
    ["playora_locale=; playora_locale=fr", "ja", "ja"],
  ])("resolves browser preferences and cookies %#", (cookie, accept, want) => {
    expect(
      resolveLocale(
        new Request("https://example.test/", {
          headers: { cookie, "accept-language": accept },
        }),
      ),
    ).toBe(want);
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

describe("storefront path languages", () => {
  it("maps languages to lowercase prefixes, English bare", async () => {
    const { localePrefix, pathLocale } = await import("./locale");
    expect(localePrefix("en")).toBe("");
    expect(localePrefix("zh-Hans")).toBe("/zh-hans");
    expect(pathLocale("/zh-hans/games")).toBe("zh-Hans");
    expect(pathLocale("/ru")).toBe("ru");
    expect(pathLocale("/ru.data")).toBe("ru");
    expect(pathLocale("/zh-hans.data")).toBe("zh-Hans");
    expect(pathLocale("/ru/games.data")).toBe("ru");
    expect(pathLocale("/en/games")).toBeNull();
    expect(pathLocale("/RU/games")).toBeNull();
    expect(pathLocale("/games")).toBeNull();
  });
  it("gives loaders the path their routes match (card 13)", async () => {
    const { routePath } = await import("./locale");
    const path = (at: string) => routePath(new URL(`http://localhost${at}`));
    expect(path("/ar/games/x/boosting/custom")).toBe(
      "/games/x/boosting/custom",
    );
    expect(path("/zh-hans/orders/a.data")).toBe("/orders/a");
    expect(path("/ru.data")).toBe("/");
    expect(path("/ru")).toBe("/");
    expect(path("/games/x.data")).toBe("/games/x");
    expect(path("/ar/games/x/_.data")).toBe("/games/x/");
    expect(path("/games/x/_.data")).toBe("/games/x/");
    // Not a language: `/en` and other casings are moved by the server.
    expect(path("/RU/games")).toBe("/RU/games");
    expect(path("/russia/games")).toBe("/russia/games");
  });
  it("reads only the path on the storefront", () => {
    const request = new Request("https://playora.test/games?lang=fr", {
      headers: { cookie: "playora_locale=ar", "accept-language": "ja" },
    });
    expect(resolveLocale(request, true)).toBe("en");
    expect(resolveLocale(request)).toBe("fr");
  });
});
