import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { I18nProvider } from "../i18n/provider";
import { DiscountEditor } from "./editor";
import { post } from "../identity/api";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn().mockResolvedValue({ games: [], next: "" }),
  post: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import {
  kindLabel,
  ruleStatus,
  priceText,
  formIssues,
  emptyForm,
  scopeSummary,
} from "./admin-model";

it.each(SUPPORTED_LOCALES)(
  "localizes discount controls without changing amounts or rules in %s",
  async (locale) => {
    const resources = await loadResources(locale, ["discounts"]);
    const t = createTranslator(locale, resources, "discounts");
    const displayed = priceText("USD", "9007199254740993123", locale);
    expect(displayed).toContain(
      locale === "en"
        ? "90071992547409931.23"
        : new Intl.NumberFormat(locale).format(90071992547409931n),
    );
    if (locale !== "en") {
      expect(kindLabel("boost_service", false, t)).not.toBe("Custom service");
      expect(
        ruleStatus({ status: "active", phase: "scheduled" }, t).label,
      ).not.toBe("Scheduled");
    }
    const form = {
      ...emptyForm(),
      name: "Owner authored",
      percent: "51",
      scope: "all" as const,
    };
    expect(
      formIssues(form, false, Date.now(), t, locale).map((issue) => issue.path),
    ).toContain("percent");
    expect(formIssues(form, true, Date.now(), t, locale)).toEqual([]);
  },
);

it("uses the Russian count in the 21-item singular form", async () => {
  const resources = await loadResources("ru", ["discounts"]),
    t = createTranslator("ru", resources, "discounts");
  const definition = {
    name: "Authored",
    percent: 10,
    scope: "items",
    starts_at: "2026-01-01T00:00:00Z",
    items: Array.from({ length: 21 }, (_, i) => ({
      kind: "shop_product" as const,
      id: String(i),
    })),
  };
  expect(scopeSummary(definition, t, "ru")[0]).toBe("21 позиция");
});

it("keeps a discount draft, focused field and validation when changing language", async () => {
  const fr = await loadResources("fr", [
    "discounts",
    "ui",
    "catalog",
    "identity",
  ]);
  const ar = await loadResources("ar", [
    "discounts",
    "ui",
    "catalog",
    "identity",
  ]);
  const frT = createTranslator("fr", fr, "discounts"),
    arT = createTranslator("ar", ar, "discounts");
  const saved = vi.fn();
  const router = createMemoryRouter([
    {
      path: "/",
      element: (
        <DiscountEditor
          initial={emptyForm()}
          owner={false}
          onSaved={saved}
          cancelTo="/"
        />
      ),
    },
  ]);
  const view = render(
    <I18nProvider locale="fr" resources={fr}>
      <RouterProvider router={router} />
    </I18nProvider>,
  );
  await screen.findByRole("button", { name: frT("editor.saveDraft") });
  const name = screen.getByLabelText(frT("editor.name"));
  fireEvent.change(name, { target: { value: "Private seller 日本語" } });
  const percent = screen.getByLabelText(frT("editor.discount"));
  fireEvent.change(percent, { target: { value: "51" } });
  fireEvent.click(
    screen.getByRole("button", { name: frT("editor.saveDraft") }),
  );
  expect(
    await screen.findAllByText(
      frT("model.discountsAbove50NeedTheOwnerEnter50OrLess"),
    ),
  ).not.toHaveLength(0);
  percent.focus();
  view.rerender(
    <I18nProvider locale="ar" resources={ar}>
      <RouterProvider router={router} />
    </I18nProvider>,
  );
  expect(screen.getByLabelText(arT("editor.name"))).toBe(name);
  expect(name).toHaveValue("Private seller 日本語");
  expect(percent).toHaveValue("51");
  expect(percent).toHaveFocus();
  expect(
    screen.getAllByText(arT("model.discountsAbove50NeedTheOwnerEnter50OrLess")),
  ).not.toHaveLength(0);
  expect(saved).not.toHaveBeenCalled();
  expect(post).not.toHaveBeenCalled();
});
