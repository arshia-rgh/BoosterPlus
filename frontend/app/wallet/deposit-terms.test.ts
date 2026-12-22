import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// #570 round 1: Deposits builds `staffHistory.terms.<rate>.<fee>` at run
// time, which the static i18n checks cannot see; every pair must exist.
it.each(["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"])(
  "has every deposit terms message in %s",
  (locale) => {
    const catalog = JSON.parse(
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed locale list
      readFileSync(`app/i18n/locales/${locale}/wallet.json`, "utf8"),
    ) as { staffHistory: { terms: Record<string, Record<string, string>> } };
    for (const rate of ["fixed", "floating"])
      for (const fee of ["customer", "merchant"])
        // eslint-disable-next-line security/detect-object-injection -- the fixed rate and fee lists above.
        expect(catalog.staffHistory.terms[rate]?.[fee]).toBeTruthy();
  },
);
