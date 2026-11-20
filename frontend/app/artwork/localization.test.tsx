import { renderToString } from "react-dom/server";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import ArtworkUpload from "./upload";
import { videoWarning } from "./staff-video";

it.each(SUPPORTED_LOCALES)(
  "localizes artwork controls and bitrate guidance in %s",
  async (locale) => {
    const resources = await loadResources(locale, ["artwork", "catalog", "ui"]);
    const t = createTranslator(locale, resources, "artwork");
    const html = renderToString(
      <I18nProvider locale={locale} resources={resources}>
        <ArtworkUpload
          purpose="game"
          pathLabel="Authored field"
          value="/catalog-assets/original.jpg"
          change={() => undefined}
        />
      </I18nProvider>,
    );
    expect(html).toContain("/catalog-assets/original.jpg");
    expect(html).toContain(t("guidance.game.label"));
    const warning = videoWarning(
      {
        id: "fixed-id",
        state: "ready",
        durationMs: 4439,
        codec: "hvc1",
        size: 15004206,
      },
      t,
      locale,
    );
    expect(warning).toContain("H.264");
    expect(warning).toContain("720p");
    if (locale !== "en") {
      expect(html).not.toContain(">Game artwork<");
      expect(warning).not.toContain("this video needs a faster connection");
    }
  },
);

it("updates an existing upload error when language changes without replacing its file control", async () => {
  const fr = await loadResources("fr", ["artwork", "catalog", "ui"]);
  const ar = await loadResources("ar", ["artwork", "catalog", "ui"]);
  const component = (
    <ArtworkUpload
      purpose="game"
      pathLabel="Authored field"
      value="/catalog-assets/original.jpg"
      change={() => undefined}
    />
  );
  const view = render(
    <I18nProvider locale="fr" resources={fr}>
      {component}
    </I18nProvider>,
  );
  const input = screen.getByLabelText("Choisir une image de remplacement");
  fireEvent.change(input, {
    target: {
      files: [
        new File(["invalid"], "private-name.txt", { type: "text/plain" }),
      ],
    },
  });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Choisissez une image JPEG",
  );
  view.rerender(
    <I18nProvider locale="ar" resources={ar}>
      {component}
    </I18nProvider>,
  );
  expect(screen.getByLabelText("اختر صورة بديلة")).toBe(input);
  expect(screen.getByRole("alert")).toHaveTextContent("اختر صورة JPEG");
  expect(view.container.querySelector("img")).toHaveAttribute(
    "src",
    "/catalog-assets/original.jpg",
  );
});
