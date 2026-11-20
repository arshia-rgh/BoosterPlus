import { resolveLocalizedText } from "../i18n/message";
import { expect, it } from "vitest";
import { createTranslator, loadResources } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { releaseBlockLabel } from "./model";
import { workNextStep } from "../fulfillment/work-presentation";
import { profileIssues } from "../fulfillment/validation";
import { calendarRange } from "../fulfillment/calendar-range";

it.each<Locale>(["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"])(
  "localizes work, scheduling validation and pay blockers in %s",
  async (locale) => {
    const t = createTranslator(
      locale,
      await loadResources(locale, ["fulfillment", "earnings"]),
      "fulfillment",
    );
    const blocker = releaseBlockLabel("agreement_not_accepted", false, t);
    const next = workNextStep(
      { state: "queued", completion_pending: false },
      t,
    );
    const issue = profileIssues(
      {
        version: 1,
        timezone: "invalid",
        enabled: true,
        game_tags: [],
        region_tags: [],
      },
      t,
    )[0]?.message;
    expect(issue).toBeDefined();
    const invalid = resolveLocalizedText(issue ?? "", t, locale);
    expect([blocker, next, invalid].join(" ")).not.toMatch(
      /fulfillment:|earnings:|\{\{/,
    );
    if (locale === "en")
      expect(blocker).toBe("Waiting for you to accept the pay.");
    else {
      expect(blocker).not.toBe("Waiting for you to accept the pay.");
      expect(next).not.toBe("Open it to see whether you can start.");
      expect(invalid).not.toBe(
        "Enter an IANA time zone such as UTC, Europe/London or Asia/Tehran.",
      );
    }
    const start = "2026-11-01T05:15:00Z",
      end = "2026-11-01T06:15:00Z";
    const range = calendarRange(start, end, "America/New_York", locale);
    expect(range).toContain("America/New_York");
    expect(range).not.toContain("Invalid Date");
  },
);
