import { loadResources, createTranslator } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { stateLabel, failureLabel } from "./model";
import { expect, it } from "vitest";
import { kindLabel } from "./model";
it("distinguishes supported financial work without changing unknown-task handling", () => {
  const labels = [
    "payments.refund",
    "payments.payout",
    "payments.seller_obligation",
    "payments.outgoing_reconcile",
  ].map((kind) => kindLabel(kind));
  expect(labels).toEqual([
    "Approved customer refund",
    "Approved seller payout",
    "Seller payout eligibility review",
    "Refund and payout evidence reconciliation",
  ]);
  expect(new Set(labels).size).toBe(4);
  expect(kindLabel("telegram.alert")).toBe("Telegram alert");
  expect(kindLabel("unrecognized.private-payload")).toBe(
    "Unsupported background task",
  );
});

it.each(SUPPORTED_LOCALES)(
  "translates task states and safe failure labels in %s",
  async (locale) => {
    const t = createTranslator(
      locale,
      await loadResources(locale, ["operations"]),
      "operations",
    );
    const states = {
      en: "Running",
      ar: "قيد التشغيل",
      fr: "En cours",
      id: "Berjalan",
      ja: "実行中",
      "zh-Hans": "运行中",
      ru: "Выполняется",
    };
    expect(stateLabel("running", t)).toBe(
      new Map(Object.entries(states)).get(locale),
    );
    expect(kindLabel("secret-payload", t)).not.toContain("secret-payload");
    expect(failureLabel("private-scanner-token", t)).not.toContain(
      "private-scanner-token",
    );
    if (locale !== "en")
      expect(failureLabel("handler_failed", t)).not.toBe(
        "The task could not finish successfully.",
      );
  },
);
