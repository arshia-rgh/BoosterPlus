import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { SUPPORTED_LOCALES } from "./locale";
import { I18nProvider } from "./provider";
import { createTranslator, loadResources } from "./runtime";
import { OwnedTerm } from "./owned-term";
import { ownedTerm } from "./owned-terms";
import { attentionExplanation } from "../shop/attention-explanation";
import { submissionEventMessage } from "../submissions/event-message";
import english from "./locales/en/terms.json";
import shop from "./locales/en/shop.json";
import submissions from "./locales/en/submissions.json";

it.each(SUPPORTED_LOCALES)(
  "keeps accepted terms and authored event notes intact in %s",
  async (locale) => {
    const resources = await loadResources(locale, [
      "terms",
      "shop",
      "submissions",
    ]);
    const t = createTranslator(locale, resources);
    const custom = english.reviewPolicy + " Updated.";
    render(
      <I18nProvider resources={resources} locale={locale}>
        <OwnedTerm value={english.reviewPolicy} accepted />
        <OwnedTerm value={custom} />
      </I18nProvider>,
    );
    expect(screen.getByText(english.reviewPolicy)).toBeVisible();
    expect(screen.getByText(custom)).toBeVisible();
    if (locale !== "en") {
      expect(ownedTerm(english.reviewPolicy, t)).not.toBe(english.reviewPolicy);
      expect(
        screen.getByText(ownedTerm(english.reviewPolicy, t)),
      ).toBeVisible();
    }
    for (const [code, text] of Object.entries(
      shop.supplierAttention.explanation,
    )) {
      const localized = attentionExplanation(code, text, t);
      if (locale === "en") expect(localized).toBe(text);
      else expect(localized).not.toBe(text);
      expect(attentionExplanation("unknown", text, t)).toBe(text);
      expect(attentionExplanation(code, text + "!", t)).toBe(text + "!");
    }
    const text = submissions.history.discountRejected;
    const rejection = submissionEventMessage("discount_rejectd", text, t);
    if (locale !== "en") expect(rejection).not.toBe(text);
    expect(submissionEventMessage("staff_note", text, t)).toBe(text);
    expect(submissionEventMessage("discount_rejectd", custom, t)).toBe(custom);
  },
);
