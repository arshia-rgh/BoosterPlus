import { render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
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

it("ends the language list under its control in page coordinates when the page is scrolled sideways", () => {
  vi.stubGlobal("scrollX", 30);
  Object.defineProperty(document.documentElement, "clientWidth", {
    value: 1000,
    configurable: true,
  });
  const { container } = render(
    <MemoryRouter initialEntries={["/"]}>
      <I18nProvider locale="en" resources={{}} pathMode>
        <div className="wrap">
          <HeaderLanguage />
        </div>
      </I18nProvider>
    </MemoryRouter>,
  );
  const wrap = container.querySelector(".wrap") as HTMLElement;
  const trigger = container.querySelector("[popovertarget]") as HTMLElement;
  const menu = document.getElementById("language-menu") as HTMLElement;
  wrap.getBoundingClientRect = () => ({ left: 32, right: 968 }) as DOMRect;
  trigger.getBoundingClientRect = () => ({ left: 700, right: 744 }) as DOMRect;
  menu.getBoundingClientRect = () => ({ width: 280 }) as DOMRect;
  menu.dispatchEvent(Object.assign(new Event("toggle"), { newState: "open" }));
  // 256 px from the window's right edge, less the 30 px scrolled sideways.
  expect(menu.style.getPropertyValue("--menu-end")).toBe("226px");
  vi.unstubAllGlobals();
});
