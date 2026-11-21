import { renderToString } from "react-dom/server";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "../portal-router";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import Contact from "./contact";
import HowItWorks from "./how-it-works";
import { meta as contactMetadata } from "../routes/contact";
import PolicyDocument from "./policy-document";
import { validateContentDraft } from "./validation";
import { defaultHome } from "./content";
import { ContentFields } from "./content-fields";
import { useHomeNavigation } from "./home-editor";

it.each(SUPPORTED_LOCALES)(
  "renders contact and policy navigation in %s while preserving published terms",
  async (locale) => {
    const resources = await loadResources(locale, ["site", "ui"]);
    const t = createTranslator(locale, resources, "site");
    const policy =
      "1. Authored policy heading\n\nExact accepted policy — 未翻訳 123.45 USD.\n\n2. Another authored heading\n\nKeep every original byte.";
    const html = renderToString(
      <I18nProvider locale={locale} resources={resources}>
        <MemoryRouter>
          <Contact
            email="review+locale@example.com"
            hours="Authored hours 09:00 UTC"
          />
          <PolicyDocument
            data={{
              text: policy,
              version: "stable-version-1",
              sections: [],
              preview: false,
              date: "2026-01-01T00:00:00Z",
            }}
          />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(new DOMParser().parseFromString(html, "text/html").title).toBe(
      `${t("policyDocument.accountTerms")} — PLAYORA`,
    );
    expect(html).toContain(t("contact.contactPLAYORA"));
    expect(html).toContain('href="mailto:review+locale@example.com"');
    expect(html).toContain("Authored hours 09:00 UTC");
    expect(html).toContain("Exact accepted policy — 未翻訳 123.45 USD.");
    expect(html).toContain("Keep every original byte.");
    expect(html).not.toContain("contact.contactPLAYORA");
    if (locale !== "en") {
      expect(html).not.toContain(">Contact PLAYORA<");
      expect(html).not.toContain(">Print this policy<");
      expect(html).not.toContain("Contents · 2 sections");
    }
  },
);

it.each(SUPPORTED_LOCALES)(
  "uses a single PLAYORA signature in %s contact and how-it-works titles",
  async (locale) => {
    const resources = await loadResources(locale, ["metadata", "site"]);
    const t = createTranslator(locale, resources, "site");
    const matches = [
      {
        id: "root",
        pathname: "/",
        loaderData: { locale, resources },
        params: {},
        meta: [],
      },
    ];
    const contact = contactMetadata({ matches }).find((tag) => "title" in tag);
    render(
      <I18nProvider locale={locale} resources={resources}>
        <MemoryRouter>
          <HowItWorks content={defaultHome} />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(contact?.title).toBe(t("metadata:pages.contact"));
    expect(document.title).toBe(t("howItWorks.howPLAYORAWorksPLAYORA"));
    for (const title of [contact?.title, document.title]) {
      expect(title).toMatch(/ — PLAYORA$/);
      expect(title?.match(/PLAYORA/g)).toHaveLength(1);
    }
    if (locale !== "en") {
      expect(contact?.title).not.toBe("Contact us — PLAYORA");
      expect(document.title).not.toBe("How it works — PLAYORA");
    }
  },
);

it.each(SUPPORTED_LOCALES)(
  "keeps validation paths and authored values stable in %s",
  async (locale) => {
    const resources = await loadResources(locale, ["site"]);
    const t = createTranslator(locale, resources, "site");
    const draft = {
      ...defaultHome,
      headline: "Authored headline 日本語",
      description: "Authored description العربية",
    };
    expect(validateContentDraft("home", draft, t, locale)).toEqual(draft);
    try {
      validateContentDraft("home", { ...draft, headline: "" }, t, locale);
      throw new Error("invalid content was accepted");
    } catch (error) {
      expect(error).toMatchObject({
        code: "content_invalid",
        status: 422,
        issues: [{ path: "headline" }],
      });
      if (locale !== "en")
        expect(String(error)).not.toContain("Review the content fields below");
    }
  },
);

function DraftEditor() {
  const navigation = useHomeNavigation();
  return (
    <form>
      <ContentFields
        kind="home"
        content={{
          kind: "home",
          version: 1,
          release_id: "",
          label: "",
          data: defaultHome,
          updated_at: "",
        }}
        homeNavigation={navigation}
      />
    </form>
  );
}

it("retains authored draft text, focus and canonical fields when switching French to Arabic", async () => {
  const fr = await loadResources("fr", ["site", "ui", "catalogAdmin"]);
  const ar = await loadResources("ar", ["site", "ui", "catalogAdmin"]);
  const view = render(
    <I18nProvider locale="fr" resources={fr}>
      <DraftEditor />
    </I18nProvider>,
  );
  const input = screen.getByLabelText("Titre principal");
  input.focus();
  fireEvent.change(input, {
    target: { value: "Private authored 日本語 draft" },
  });
  const form = view.container.querySelector("form");
  if (!form) throw new Error("Draft form missing");
  const fields = new FormData(form);
  view.rerender(
    <I18nProvider locale="ar" resources={ar}>
      <DraftEditor />
    </I18nProvider>,
  );
  expect(screen.getByLabelText("العنوان الرئيسي")).toBe(input);
  expect(input).toHaveFocus();
  expect(input).toHaveValue("Private authored 日本語 draft");
  expect(input).toHaveAttribute("dir", "auto");
  expect(view.container.querySelector("form")).toBe(form);
  expect([...new FormData(form).entries()]).toEqual([...fields.entries()]);
});
