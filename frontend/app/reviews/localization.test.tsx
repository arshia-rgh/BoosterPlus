import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { ReviewStars } from "./stars";
import { stateLabel, actionLabel, actorRole } from "./model";

it.each(SUPPORTED_LOCALES)(
  "localizes review ratings and moderation state in %s",
  async (locale) => {
    const resources = await loadResources(locale, ["reviews"]);
    const t = createTranslator(locale, resources, "reviews");
    const html = renderToString(
      <I18nProvider locale={locale} resources={resources}>
        <ReviewStars rating={4} />
      </I18nProvider>,
    );
    expect(html).toContain(
      t("stars.rating", { rating: new Intl.NumberFormat(locale).format(4) }),
    );
    expect(html).not.toContain("stars.rating");
    expect(actorRole("staff", t)).toBe(t("roles.staff"));
    expect(actorRole("unknown-audit-actor", t)).toBe("unknown-audit-actor");
    if (locale !== "en") {
      expect(html).not.toContain("out of 5");
      expect(stateLabel("pending", t)).not.toBe("Pending moderation");
      expect(actionLabel("withdrawn", t)).not.toBe("Review withdrawn");
    }
  },
);
