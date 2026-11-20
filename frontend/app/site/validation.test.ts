import { expect, it } from "vitest";
import { APIError, errorMessage } from "../identity/api";
import { homeDiscoverySchema, legalSchema } from "./model";
import { parseContent, validateContentDraft } from "./validation";
import { defaultHome } from "./model";
import { createTranslator, loadResources } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { fieldIssueMessage } from "../ui/form-validation";
import { z } from "../validation";

function displayedIssues(
  error: APIError,
  t = createTranslator(),
  locale: Locale = "en",
) {
  return error.issues.map(({ path, message }) => ({
    path,
    message: fieldIssueMessage(message, t, locale),
  }));
}
it("turns invalid content into actionable field issues, never an outage", () => {
  try {
    parseContent(homeDiscoverySchema, {
      metrics: {
        window_days: 0,
        minimum_sample: 2,
        maximum_age_seconds: 90000,
      },
      introductions: ["boost", "accounts", "shop", "payment", "news"].map(
        (kind) => ({ kind, title: "", description: "" }),
      ),
    });
    throw new Error("Expected authoring errors");
  } catch (error) {
    expect(error).toBeInstanceOf(APIError);
    if (!(error instanceof APIError)) throw error;
    expect(errorMessage(error)).not.toMatch(/unavailable/i);
    expect(displayedIssues(error)).toContainEqual({
      path: "introductions.0.title",
      message: "Enter a title.",
    });
    expect(displayedIssues(error)).toContainEqual({
      path: "metrics.minimum_sample",
      message: "Enter a whole number from 5 to 1,000,000 records.",
    });
  }
  try {
    parseContent(legalSchema, {
      text: "Complete approved account terms.",
      sections: [{ kind: "privacy", title: "Privacy", text: "Too short" }],
    });
    throw new Error("Expected policy error");
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    expect(displayedIssues(error)).toContainEqual({
      path: "sections.0.text",
      message: "Use at least 20 characters.",
    });
  }
});
it("rejects unsafe offering destinations and invalid copy before sending a content draft", () => {
  expect(() => validateContentDraft("home", defaultHome)).not.toThrow();
  for (const href of [
    "https://example.test",
    "/games//evil",
    "/games/mlbb?redirect=evil",
    "/accounts/../admin",
  ]) {
    try {
      validateContentDraft("home", {
        ...defaultHome,
        featured: [{ label: "Retained label", href }],
      });
      throw new Error("Expected field rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(APIError);
      if (!(error instanceof APIError)) throw error;
      expect(displayedIssues(error)).toContainEqual({
        path: "featured.0.href",
        message: "Use a supported /games or /accounts destination.",
      });
    }
  }
  expect(() =>
    validateContentDraft("notifications", {
      activity_subject: "Subject\r\nBcc: target",
      activity_intro: "Message",
      availability_subject: "Available",
      availability_intro: "Details",
      footer: "",
    }),
  ).toThrow(APIError);
});

it("updates an existing authoring error, including Zod refinements and their limits, in the new language", async () => {
  const french = createTranslator("fr", await loadResources("fr", ["site"]));
  const japanese = createTranslator("ja", await loadResources("ja", ["site"]));
  const draft = {
    ...defaultHome,
    headline: "",
    contact_email: "invalid",
    featured: [{ label: "Untouched label", href: "/wrong" }],
  };
  try {
    validateContentDraft("home", draft, french, "fr");
    throw new Error("Expected authoring errors");
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    for (const [locale, t] of [
      ["fr", french],
      ["ja", japanese],
    ] as const) {
      expect(errorMessage(error, t, locale)).toBe(t("site:validation.review"));
      expect(displayedIssues(error, t, locale)).toEqual(
        expect.arrayContaining([
          {
            path: "headline",
            message: t("site:validation.meaningfulRange", {
              minimum: 1,
              maximum: 80,
            }),
          },
          { path: "contact_email", message: t("site:validation.email") },
          {
            path: "featured.0.href",
            message: t("site:validation.destination"),
          },
        ]),
      );
    }
    expect(draft.featured[0]?.label).toBe("Untouched label");
  }
  const custom = z
    .string()
    .refine(() => false, { message: "An external rule." });
  try {
    parseContent(custom, "");
    throw new Error("Expected custom rejection");
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    expect(displayedIssues(error, japanese, "ja")).toEqual([
      { path: "", message: "An external rule." },
    ]);
  }
});
