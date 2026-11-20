import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { MemoryRouter } from "../portal-router";
import { I18nProvider } from "../i18n/provider";
import { SiteHeader, SiteFooter } from "./site-chrome";

it("localizes navigation and its accessible names without changing destinations", () => {
  render(
    <I18nProvider
      locale="ar"
      resources={{
        ar: {
          ui: {
            navigation: {
              allGames: "كل الألعاب",
              mainNavigation: "التنقل الرئيسي",
              games: "الألعاب",
              help: "المساعدة",
              signIn: "تسجيل الدخول",
              menu: "القائمة",
            },
          },
        },
      }}
    >
      <MemoryRouter>
        <SiteHeader />
        <SiteFooter />
      </MemoryRouter>
    </I18nProvider>,
  );
  expect(
    screen.getByRole("navigation", { name: "التنقل الرئيسي" }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "الألعاب" })).toHaveAttribute(
    "href",
    "/games",
  );
  expect(
    screen.getAllByRole("link", { name: "تسجيل الدخول" })[0],
  ).toHaveAttribute("href", "/login");
});
