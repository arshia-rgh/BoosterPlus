import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { SUPPORTED_LOCALES, type Locale } from "../i18n/locale";
import { createTranslator, loadResources } from "../i18n/runtime";
import { localizedSellSlots, SellerMediaSet, sellSlots } from "./sell-media";

it.each(SUPPORTED_LOCALES)(
  "renders seller media requirements in initial %s HTML",
  async (locale: Locale) => {
    const resources = await loadResources(locale, [
      "submissions",
      "ui",
      "media",
    ]);
    const t = createTranslator(locale, resources, "submissions");
    const before = structuredClone(sellSlots);
    const html = renderToString(
      <I18nProvider locale={locale} resources={resources}>
        <SellerMediaSet media={[]} title="Authored account عنوان" />
      </I18nProvider>,
    );
    expect(html).toContain(t("sellMedia.slot.video"));
    expect(html).toContain(t("sellMedia.notProvided"));
    if (locale !== "en")
      expect(html).not.toContain("Video of Elite and higher skins");
    expect(sellSlots).toEqual(before);
    const labels = localizedSellSlots(t, locale);
    expect(
      labels.map(({ key, kind, required }) => ({ key, kind, required })),
    ).toEqual(
      before.map(({ key, kind, required }) => ({ key, kind, required })),
    );
    expect(labels.find((slot) => slot.key === "profile")?.required).toBe(true);
    expect(labels.find((slot) => slot.key === "video")?.required).toBe(true);
  },
);
