import { expect, it } from "vitest";
import { SUPPORTED_LOCALES } from "./locale";
import { createTranslator, loadResources } from "./runtime";
import { createFormatters } from "./format";
import { eventNote } from "./event-note";
import english from "./locales/en/eventNotes.json";

it.each(SUPPORTED_LOCALES)(
  "presents persisted event notes in %s with authored text and exact money preserved",
  async (locale) => {
    const t = createTranslator(
      locale,
      await loadResources(locale, ["eventNotes"]),
    );
    const translate = (action: string, message: string) =>
      eventNote("order", action, message, t, locale);
    for (const [group, action, note] of [
      ["order", "payment_verified", english.order.walletPaidHeld],
      ["pay", "work_approved", english.pay.shareVerified],
      ["booking", "cancelled", english.booking.reassigned],
    ] as const) {
      const displayed = eventNote(group, action, note, t, locale);
      if (locale === "en") expect(displayed).toBe(note);
      else expect(displayed).not.toBe(note);
      expect(eventNote(group, "custom", note, t, locale)).toBe(note);
      expect(eventNote(group, action, note + " (edited)", t, locale)).toBe(
        note + " (edited)",
      );
    }
    const note =
      "Staff set your final pay for this order to USD 90071992547409.91, from USD 22.05. Reason: Note A\nملاحظة B";
    const pay = eventNote("pay", "final_set", note, t, locale);
    if (locale === "en") expect(pay).toBe(note);
    else {
      expect(pay).toContain(
        createFormatters(locale).formatMoney("9007199254740991", "USD"),
      );
      expect(pay).toContain(
        createFormatters(locale).formatMoney("2205", "USD"),
      );
    }
    expect(pay).toContain("Note A\nملاحظة B");
    expect(
      translate("handoff_updated", "Details updated: اللاعب #771, Game ID."),
    ).toContain("اللاعب #771, Game ID");
    const forecast =
      "First line\nSecond line\nOperational forecast (Asia/Tehran, rule v1): start 2026-11-01T02:00:00Z – 2026-11-01T03:00:00Z; finish 2026-11-02T02:00:00Z – 2026-11-02T03:00:00Z. Accepted delivery terms unchanged.";
    const displayedForecast = translate("delivery_forecast", forecast);
    expect(displayedForecast).toContain("First line\nSecond line");
    expect(displayedForecast).toContain("Asia/Tehran");
    if (locale !== "en")
      expect(displayedForecast).toContain(
        new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeStyle: "long",
          timeZone: "Asia/Tehran",
        }).format(new Date("2026-11-01T02:00:00Z")),
      );
    expect(translate("delivery_forecast", "Timing agreed by Alex.")).toBe(
      "Timing agreed by Alex.",
    );
  },
);

it("uses the same localized order note in the timeline, latest update and current explanation", async () => {
  const { eventUpdate, explanation, latestUpdate } =
    await import("../orders/order-activity");
  const locale = "ar";
  const t = createTranslator(
    locale,
    await loadResources(locale, ["orders", "eventNotes"]),
  );
  const event = {
    id: "request",
    version: 1,
    action: "payment_verified",
    message: english.order.walletPaid,
    actor_role: "system",
    actor_kind: "system" as const,
    actor_label: "PLAYORA",
    created_at: "2026-11-06T10:00:00Z",
  };
  const expected = t("eventNotes:order.walletPaid");
  expect(eventUpdate(event, { t, locale }).note).toBe(expected);
  expect(latestUpdate(undefined, [event], { t, locale })?.note).toBe(expected);
  expect(explanation("queued", [event], { t, locale })).toEqual({
    message: expected,
    by: "PLAYORA",
  });
  const authored = {
    ...event,
    action: "clarify",
    actor_role: "staff",
    actor_kind: "support" as const,
    actor_label: "Alex",
    message: english.order.walletPaid,
  };
  expect(explanation("needs_information", [authored], { t, locale })).toEqual({
    message: authored.message,
    by: "Alex",
  });
  expect(
    explanation(
      "needs_information",
      [{ ...authored, actor_label: "PLAYORA support" }],
      { t, locale },
    )?.by,
  ).toBe(t("orders:activity.playoraSupport"));
});
