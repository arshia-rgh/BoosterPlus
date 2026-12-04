import { fireEvent, render, screen } from "@testing-library/react";
import {
  MemoryRouter,
  useLocation,
  createMemoryRouter,
  RouterProvider,
  useLoaderData,
} from "react-router";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider, useI18n } from "./provider";
import { createI18n, loadResources } from "./runtime";
import { LanguageSelector } from "./selector";
import { createFormatters } from "./format";
import { loadRequestI18n, portalNamespaces } from "./request.server";
import { Link, PortalRoutingProvider } from "../portal-router";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  document.cookie = "playora_locale=; Path=/; Max-Age=0";
});

function Copy() {
  const { t, locale } = useI18n();
  return (
    <p data-testid="copy" lang={locale}>
      {t("skipToContent")}
    </p>
  );
}
function Location() {
  const location = useLocation();
  return <output>{location.pathname + location.search + location.hash}</output>;
}

function Draft() {
  const [text, setText] = useState("");
  return (
    <input
      aria-label="draft"
      value={text}
      onChange={(event) => {
        setText(event.target.value);
      }}
    />
  );
}
function LocaleRoute() {
  const data = useLoaderData<typeof loadRequestI18n>();
  const location = useLocation();
  const state: unknown = location.state;
  return (
    <I18nProvider {...data}>
      <LanguageSelector />
      <Draft />
      <Copy />
      <Location />
      <pre data-testid="navigation-state">{JSON.stringify(state)}</pre>
    </I18nProvider>
  );
}

describe("request-scoped translations", () => {
  it("includes mirrored booster copy on storefront and staff upload/CMS copy on admin", () => {
    const namespaces = ["common", "booster", "home", "artwork", "admin"];
    expect(portalNamespaces("customer", namespaces)).toEqual([
      "common",
      "booster",
      "home",
      "artwork",
    ]);
    expect(portalNamespaces("admin", namespaces)).toEqual(namespaces);
  });
  it("does not share resource mutations between requests or change the hydrated source", async () => {
    const resources = await loadResources("ar", ["common"]);
    const original = structuredClone(resources);
    const first = createI18n("ar", resources);
    const second = createI18n("ar", resources);
    first.addResource(
      "ar",
      "common",
      "skipToContent",
      "Private request mutation",
    );
    expect(first.t("skipToContent")).toBe("Private request mutation");
    expect(second.t("skipToContent")).toBe("انتقل إلى المحتوى");
    expect(resources).toEqual(original);
  });
  it("renders independent SSR pages in the selected language with the same hydrated resources", async () => {
    const [arabic, french] = await Promise.all([
      loadResources("ar", ["common"]),
      loadResources("fr", ["common"]),
    ]);
    const arPage = renderToString(
      <I18nProvider locale="ar" resources={arabic}>
        <Copy />
      </I18nProvider>,
    );
    const frPage = renderToString(
      <I18nProvider locale="fr" resources={french}>
        <Copy />
      </I18nProvider>,
    );
    expect(arPage).toContain('lang="ar"');
    expect(arPage).toContain("انتقل إلى المحتوى");
    expect(frPage).toContain('lang="fr"');
    expect(frPage).toContain("Aller au contenu");
    render(
      <I18nProvider locale="ar" resources={arabic}>
        <Copy />
      </I18nProvider>,
    );
    expect(screen.getByTestId("copy").outerHTML).toBe(arPage);
  });
  it("changes a staff host's language through root data without remounting the draft or losing router state", async () => {
    const router = createMemoryRouter(
      [
        {
          path: "/orders/:id",
          loader: ({ request }) => loadRequestI18n(request, "booster"),
          element: <LocaleRoute />,
          hydrateFallbackElement: <p>Loading fixture</p>,
        },
      ],
      {
        initialEntries: [
          {
            pathname: "/orders/record",
            search:
              "?%6cang=en&request_key=a%2fb~c&section=buyer%20messages&flag&lang=fr",
            hash: "#draft",
            state: { draftToken: "record-token" },
          },
        ],
      },
    );
    render(<RouterProvider router={router} />);
    fireEvent.change(await screen.findByRole("textbox", { name: "draft" }), {
      target: { value: "Keep my unsent draft" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), {
      target: { value: "ar" },
    });
    expect(await screen.findByRole("combobox", { name: "اللغة" })).toHaveValue(
      "ar",
    );
    expect(screen.getByRole("textbox", { name: "draft" })).toHaveValue(
      "Keep my unsent draft",
    );
    expect(screen.getByTestId("navigation-state")).toHaveTextContent(
      '{"draftToken":"record-token"}',
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "/orders/record?lang=ar&request_key=a%2fb~c&section=buyer%20messages&flag#draft",
    );
    expect(document.cookie).toContain("playora_locale=ar");
    router.dispose();
  });
  it("reports missing selected-language copy in development without logging private values", () => {
    vi.stubEnv("MODE", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const instance = createI18n("ar", {
      en: { common: { greeting: "Hello {{name}}" } },
      ar: { common: {} },
    });
    expect(instance.t("greeting", { name: "private@example.test" })).toBe(
      "Hello private@example.test",
    );
    expect(warn).toHaveBeenCalledWith(
      "[i18n] Missing translation: ar:common:greeting",
    );
    expect(warn.mock.calls.flat().join(" ")).not.toContain(
      "private@example.test",
    );
  });
  it("isolates concurrent requests and falls back to English without raw keys", async () => {
    const [arabic, french] = await Promise.all([
      loadResources("ar", ["common"]),
      loadResources("fr", ["common"]),
    ]);
    const a = createI18n("ar", arabic);
    const f = createI18n("fr", french);
    expect(a.t("skipToContent")).toBe("انتقل إلى المحتوى");
    expect(f.t("skipToContent")).toBe("Aller au contenu");
    expect(a.language).toBe("ar");
    const fallback = createI18n("ar", {
      en: {
        common: {
          hello: "Hello {{name}}",
          item_one: "{{count}} item",
          item_other: "{{count}} items",
        },
      },
      ar: { common: {} },
    });
    expect(fallback.t("hello", { name: "Mona" })).toBe("Hello Mona");
    expect(fallback.t("item", { count: 2 })).toBe("2 items");
    expect(fallback.t("missing.raw.key")).not.toBe("missing.raw.key");
  });
  it("renders providerless components with an independent English fallback", () => {
    render(<Copy />);
    expect(screen.getByTestId("copy")).toHaveTextContent("Skip to content");
  });
  it("includes only the requested locale and English fallback in root loader data", async () => {
    const data = await loadRequestI18n(
      new Request("https://example.test/fr"),
      "customer",
    );
    expect(data.locale).toBe("fr");
    expect(Object.keys(data.resources).sort()).toEqual(["en", "fr"]);
    expect(data.resources.fr?.common).toBeDefined();
    expect(data.resources.fr?.admin).toBeUndefined();
  });
  it("selects a native language name without losing record, query or fragment", async () => {
    const resources = await loadResources("en", ["common"]);
    render(
      <MemoryRouter
        initialEntries={[
          "/orders/record?request_key=abc&section=messages#draft",
        ]}
      >
        <I18nProvider locale="en" resources={resources}>
          <LanguageSelector />
          <Location />
        </I18nProvider>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), {
      target: { value: "ar" },
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "/orders/record?request_key=abc&section=messages&lang=ar#draft",
    );
    expect(document.cookie).toContain("playora_locale=ar");
    expect(screen.getByRole("option", { name: "العربية" })).toBeInTheDocument();
  });
  it("retains language while mapping internal portal destinations to trusted origins", () => {
    render(
      <MemoryRouter initialEntries={["/orders?lang=ar"]}>
        <PortalRoutingProvider
          routing={{
            portal: "admin",
            origins: {
              customer: "https://playora.example",
              admin: "https://admin.example",
              booster: "https://pro.example",
            },
          }}
        >
          <Link to="/booster/orders?section=active">Queue</Link>
          <Link to="https://nowpayments.io/payment/?iid=10">Pay</Link>
        </PortalRoutingProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Queue" })).toHaveAttribute(
      "href",
      "https://pro.example/orders?section=active&lang=ar",
    );
    expect(screen.getByRole("link", { name: "Pay" })).toHaveAttribute(
      "href",
      "https://nowpayments.io/payment/?iid=10",
    );
  });
});

describe("locale presentation", () => {
  it("keeps money precise beyond Number's safe range and preserves USD", () => {
    const f = createFormatters("en");
    expect(f.formatMoney("900719925474099301", "USD")).toBe(
      "USD 9007199254740993.01",
    );
    expect(f.formatMoney("12345", "USD")).toBe("USD 123.45");
    expect(f.formatMoney("-1125", "USD")).toBe("−USD 11.25");
    expect(f.formatMoney("-1", "USD")).toBe("−USD 0.01");
    expect(f.formatMinor("-1")).toBe("−0.01");
    expect(f.formatMinor("900719925474099301")).toBe("9007199254740993.01");
    expect(createFormatters("fr").formatMinor("900719925474099301")).toBe(
      "9 007 199 254 740 993,01",
    );
    expect(createFormatters("ar").formatMinor("-1")).toMatch(
      /-0\.01|−٠٫٠١|-٠٫٠١/,
    );
    expect(f.formatMoney("101", "EUR")).toBe("EUR 1.01");
    expect(createFormatters("fr").formatMoney("12345", "USD")).toContain(
      "123,45",
    );
    expect(
      createFormatters("fr").formatMoney("900719925474099301", "USD"),
    ).toContain("9 007 199 254 740 993,01");
    expect(createFormatters("ar").formatMoney("-1", "USD")).toMatch(
      /-0\.01|−٠٫٠١|-٠٫٠١/,
    );
  });
  it("uses deterministic UTC dates and locale number conventions", () => {
    expect(createFormatters("fr").formatNumber(1234.5)).toBe("1 234,5");
    expect(createFormatters("en").formatDate("2001-01-02T00:30:00Z")).toBe(
      "2 Jan 2001",
    );
    expect(createFormatters("ar").formatDate("bad input")).toBe("");
    expect(
      createFormatters("en").formatDate("2001-01-02T00:30:00Z", {
        timeZone: "America/Los_Angeles",
      }),
    ).toBe("1 Jan 2001");
    expect(createFormatters("en").formatRelativeTime(-1, "day")).toBe(
      "yesterday",
    );
  });
});
