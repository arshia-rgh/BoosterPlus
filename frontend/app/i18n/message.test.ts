import { createFormatters } from "./format";
import { expect, it } from "vitest";
import { APIError, errorMessage } from "../identity/api";
import { createTranslator } from "./runtime";
import { localizedText, moneyValue, resolveLocalizedText } from "./message";
const resources = {
  en: {
    fixture: {
      copied: "Code {{number}} copied.",
      item: "Saved item",
      notice: "Updated {{name}}.",
    },
  },
  ar: {
    fixture: {
      copied: "تم نسخ الرمز {{number}}.",
      item: "العنصر المحفوظ",
      notice: "تم تحديث {{name}}.",
    },
  },
  fr: {
    fixture: {
      copied: "Code {{number}} copié.",
      item: "Article enregistré",
      notice: "{{name}} mis à jour.",
    },
  },
};
it("resolves a retained message and numeric display in the current language", () => {
  const message = localizedText("fixture:copied", {
    defaultValue: "Code {{number}} copied.",
    number: 1234,
  });
  expect(
    resolveLocalizedText(message, createTranslator("en", resources), "en"),
  ).toBe("Code 1,234 copied.");
  expect(
    resolveLocalizedText(message, createTranslator("ar", resources), "ar"),
  ).toBe(`تم نسخ الرمز ${new Intl.NumberFormat("ar").format(1234)}.`);
  expect(
    resolveLocalizedText(message, createTranslator("fr", resources), "fr"),
  ).toBe(`Code ${new Intl.NumberFormat("fr").format(1234)} copié.`);
  expect(message.values?.number).toBe(1234);
});
it("resolves nested owned labels while preserving authored text", () => {
  const t = createTranslator("fr", resources);
  const message = localizedText("fixture:notice", {
    defaultValue: "Updated {{name}}.",
    name: localizedText("fixture:item", { defaultValue: "Saved item" }),
  });
  expect(resolveLocalizedText(message, t, "fr")).toBe(
    "Article enregistré mis à jour.",
  );
  expect(resolveLocalizedText("Customer’s own text שלום", t, "fr")).toBe(
    "Customer’s own text שלום",
  );
});
it("resolves an owned API error on each display without changing its identity or metadata", () => {
  const error = new APIError("Code 12 copied.");
  error.code = "invalid_request";
  error.status = 422;
  error.issues = [
    { path: "recipient.player_id", message: "Authored response" },
  ];
  error.presentation = localizedText("fixture:copied", {
    defaultValue: "Code {{number}} copied.",
    number: 12,
  });
  expect(errorMessage(error, createTranslator("fr", resources), "fr")).toBe(
    "Code 12 copié.",
  );
  expect(errorMessage(error, createTranslator("ar", resources), "ar")).toBe(
    `تم نسخ الرمز ${new Intl.NumberFormat("ar").format(12)}.`,
  );
  expect(error).toBeInstanceOf(APIError);
  expect(error.status).toBe(422);
  expect(error.code).toBe("invalid_request");
  expect(error.issues).toEqual([
    { path: "recipient.player_id", message: "Authored response" },
  ]);
  expect(error.message).toBe("Code 12 copied.");
  const authored = new APIError("Private seller message");
  authored.status = 422;
  expect(errorMessage(authored, createTranslator("ar", resources), "ar")).toBe(
    "Private seller message",
  );
});

it("keeps explicit numeric interpolation raw until the translation formatter runs", () => {
  const message = localizedText("fixture:range", {
    defaultValue: "Use 1–{{max, number}}.",
    max: 2000,
  });
  const t = createTranslator("fr", {
    fr: { fixture: { range: "Utilisez 1–{{max, number}}." } },
  });
  expect(resolveLocalizedText(message, t, "fr")).toBe(
    `Utilisez 1–${new Intl.NumberFormat("fr").format(2000)}.`,
  );
});

it("formats retained money in the selected language without losing minor units", () => {
  const amount = "900719925474099307";
  const value = localizedText("fixture:amount", {
    defaultValue: "{{amount}}",
    amount: moneyValue(amount, "EUR"),
  });
  for (const locale of ["en", "fr", "ja"] as const) {
    expect(resolveLocalizedText(value, createTranslator(locale), locale)).toBe(
      createFormatters(locale).formatMoney(amount, "EUR"),
    );
  }
});
