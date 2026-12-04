import { describe, expect, it } from "vitest";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { timeLabel } from "../fulfillment/calendar-model";
import { formatDate } from "../i18n/date";
import { stateLabel as submissionState } from "../submissions/model";
import { nextAction, orderKind } from "./presentation";
import { orderStatusName, paymentStateName } from "./model";

describe("shared localized workflow labels", () => {
  it("uses the caller's locale for all supported languages without changing states", async () => {
    for (const locale of SUPPORTED_LOCALES) {
      const t = createTranslator(
        locale,
        await loadResources(locale, ["orders", "submissions"]),
      );
      const labels = [
        orderKind("shop", t),
        nextAction(
          { kind: "shop", state: "completed", shop_resolution: "failed" },
          t,
        ),
        orderStatusName(
          { kind: "shop", state: "queued", shop_resolution: "processing" },
          t,
        ),
        paymentStateName("settled", t),
        submissionState("accepted", t),
      ];
      expect(
        labels.every(
          (label) => typeof label === "string" && !label.includes(":"),
        ),
      ).toBe(true);
      if (locale === "en")
        expect(labels).toEqual([
          "Shop purchase",
          "Review the delivery decision and contact support",
          "Delivery processing",
          "Paid",
          "Seller agreement accepted",
        ]);
      else
        expect(
          labels.every(
            (label, index) =>
              label !==
              [
                "Shop purchase",
                "Review the delivery decision and contact support",
                "Delivery processing",
                "Paid",
                "Seller agreement accepted",
              ].at(index),
          ),
        ).toBe(true);
    }
  });

  it("preserves the requested appointment zone when language changes", () => {
    const instant = "2026-11-13T12:00:00Z";
    const zone = "Asia/Tehran";
    // R-006: session style; the zone is named only when it differs.
    expect(timeLabel(instant, zone, "en", zone)).toBe("Fri 13 Nov, 15:30");
    for (const locale of SUPPORTED_LOCALES)
      expect(timeLabel(instant, zone, locale, zone)).toBe(
        formatDate(instant, {
          locale,
          style: "session",
          timeZone: zone,
          viewerZone: zone,
        }),
      );
  });
});
