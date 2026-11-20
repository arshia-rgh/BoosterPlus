import { expect, it } from "vitest";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { reportCell, reportLabel } from "./labels";

it.each(SUPPORTED_LOCALES)(
  "formats report previews exactly without changing recorded strings in %s",
  async (locale) => {
    const t = createTranslator(
      locale,
      await loadResources(locale, ["reports"]),
      "reports",
    );
    const amount = "99999999999999999999.012345678901234567";
    const result = reportCell(amount, "amount", t, locale);
    if (locale === "en") expect(result).toBe(amount);
    else {
      const digits = new Intl.NumberFormat(locale, { useGrouping: false });
      expect(result).toContain(
        new Intl.NumberFormat(locale).format(99999999999999999999n),
      );
      expect(result).toContain(
        "012345678901234567".replace(/\d/g, (digit) =>
          digits.format(BigInt(digit)),
        ),
      );
      expect(reportCell("reviewed", "state", t, locale)).toBe("reviewed");
      expect(reportLabel("Order ID", t)).not.toBe("Order ID");
    }
    expect(reportCell("Authored الاسم", "name", t, locale)).toBe(
      "Authored الاسم",
    );
    expect(reportCell("2026-11-14T00:01:00Z", "created_at", t, locale)).toBe(
      locale === "en"
        ? "2026-11-14T00:01:00Z"
        : new Intl.DateTimeFormat(locale, {
            dateStyle: "medium",
            timeStyle: "long",
            timeZone: "UTC",
          }).format(new Date("2026-11-14T00:01:00Z")),
    );
    expect(reportLabel("Authored unknown label", t)).toBe(
      "Authored unknown label",
    );
  },
);
