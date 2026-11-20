import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { post } from "../identity/api";
import { Subscribe } from "./pages";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => vi.clearAllMocks());

it.each<Locale>(["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"])(
  "localizes alert consent while preserving the selected product and explicit consent in %s",
  async (locale) => {
    vi.mocked(post).mockResolvedValue({});
    const resources = await loadResources(locale, ["availability"]);
    render(
      <MemoryRouter>
        <I18nProvider locale={locale} resources={resources}>
          <Subscribe
            slug="Authored-שלום"
            pack="original"
            variant="private-variant"
          />
        </I18nProvider>
      </MemoryRouter>,
    );
    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
    if (locale !== "en")
      expect(button).not.toHaveAccessibleName("Enable availability emails");
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(button);
    await waitFor(() => {
      expect(post).toHaveBeenCalledWith(
        "/availability",
        {
          slug: "Authored-שלום",
          package: "original",
          variant: "private-variant",
          accept: true,
          consent_version: "availability-v1",
        },
        expect.anything(),
      );
    });
  },
);
