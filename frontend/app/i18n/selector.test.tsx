import { render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { I18nProvider } from "./provider";
import { HeaderLanguage } from "./selector";

function links(path: string): Record<string, string | null> {
  render(
    <MemoryRouter initialEntries={[path]}>
      <I18nProvider locale="ru" resources={{}} pathMode>
        <HeaderLanguage />
      </I18nProvider>
    </MemoryRouter>,
  );
  const menu = document.getElementById("language-menu") as HTMLElement;
  return Object.fromEntries(
    within(menu)
      .getAllByRole("link", { hidden: true })
      .map((row) => [
        row.getAttribute("hreflang") ?? "",
        row.getAttribute("href"),
      ]),
  );
}

it("links each storefront language to its path, English through /en so the choice is saved", () => {
  const deep = links("/games/mlbb?q=a%2fb#top");
  expect(deep.en).toBe("/en/games/mlbb?q=a%2fb#top");
  expect(deep["zh-Hans"]).toBe("/zh-hans/games/mlbb?q=a%2fb#top");
  expect(deep.ru).toBe("/ru/games/mlbb?q=a%2fb#top");
  document.body.innerHTML = "";
  const home = links("/");
  expect(home.en).toBe("/en");
  expect(home.ar).toBe("/ar");
});
