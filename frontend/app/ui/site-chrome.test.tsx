import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import type { NavGame } from "../experience/navigation";
import { SiteFooter, SiteHeader } from "./site-chrome";

const mlbb: NavGame = {
  slug: "mobile-legends",
  name: "Mobile Legends",
  asset: "/catalog-assets/game-mlbb-1536.jpg",
  live: true,
  services: ["boost", "shop", "accounts", "news"],
};
const dota: NavGame = {
  slug: "dota-2",
  name: "Dota 2",
  asset: "",
  live: false,
  services: [],
};

function show(path: string, navigation: NavGame[] | null = [mlbb, dota]) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SiteHeader games={navigation} />
      <SiteFooter games={navigation} />
    </MemoryRouter>,
  );
}

it("links every service straight to the one live game (D2)", () => {
  show("/");
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual([
    ["Boosting", "/games/mobile-legends/boosting"],
    ["Shop", "/games/mobile-legends/shop"],
    ["Accounts", "/games/mobile-legends/accounts"],
    ["News", "/games/mobile-legends/news"],
  ]);
  expect(within(nav).getByRole("button", { name: "Games" })).toHaveAttribute(
    "popovertarget",
    "games-menu",
  );
});

it("lists live games with their services, then the games still to come", () => {
  const ui = show("/");
  const menu = ui.container.querySelector("#games-menu");
  expect(menu).toHaveAttribute("popover", "auto");
  const live = within(menu as HTMLElement).getByRole("list", {
    name: "Available games",
    hidden: true,
  });
  expect(
    within(live).getByRole("link", { name: "Mobile Legends", hidden: true }),
  ).toHaveAttribute("href", "/games/mobile-legends");
  expect(menu).toHaveTextContent("More games coming: Dota 2");
  expect(
    within(menu as HTMLElement).queryByRole("link", {
      name: "Dota 2",
      hidden: true,
    }),
  ).toBeNull();
});

it("marks the current section and hides services no live game offers", () => {
  show("/games/mobile-legends/shop", [
    { ...mlbb, services: ["boost", "shop"] },
  ]);
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect(within(nav).getByRole("link", { name: "Shop" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(within(nav).queryByRole("link", { name: "Accounts" })).toBeNull();
  expect(within(nav).queryByRole("link", { name: "News" })).toBeNull();
});

it("falls back to the games directory when navigation data is unavailable", () => {
  show("/", null);
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/games"]);
  expect(screen.getByRole("link", { name: "Help" })).toHaveAttribute(
    "href",
    "/contact",
  );
});

it("keeps Help, sign-in and the menu sheet in the same header position", () => {
  const ui = show("/games");
  expect(screen.getByRole("link", { name: "Help" })).toHaveAttribute(
    "href",
    "/contact",
  );
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/login",
  );
  expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
    "popovertarget",
    "site-menu",
  );
  expect(ui.container.querySelector("#customer-wallet-slot")).not.toBeNull();
  expect(ui.container.querySelector("#customer-activity-slot")).not.toBeNull();
  expect(ui.container.querySelector(".header-actions select")).toBeNull();
  expect(ui.container.querySelector("#site-menu select")).toHaveValue("en");
  expect(
    within(screen.getByRole("contentinfo")).getByRole("combobox"),
  ).toHaveValue("en");
});

it("gives the public footer four labelled groups with functional help", () => {
  show("/games/mobile-legends");
  const footer = screen.getByRole("contentinfo");
  for (const name of ["Services", "Help and policies", "Policies", "PLAYORA"])
    expect(
      within(footer).getByRole("navigation", { name }),
    ).toBeInTheDocument();
  expect(
    within(footer).getByRole("link", { name: "Contact and support" }),
  ).toHaveAttribute("href", "/contact");
  expect(footer).toHaveTextContent("Operated by the PLAYORA team.");
});

it("keeps staff footer destinations within the admin workspace", () => {
  show("/admin/orders");
  const nav = screen.getByRole("navigation", { name: "Help and policies" });
  expect(within(nav).getByRole("link", { name: "Messages" })).toHaveAttribute(
    "href",
    "/admin/support",
  );
  expect(
    within(nav).getByRole("link", { name: "Site content" }),
  ).toHaveAttribute("href", "/admin/content");
});

it("names the booster workspace and its existing assignment entry", () => {
  show("/booster/orders");
  expect(
    screen.getByRole("link", { name: "PLAYORA booster workspace" }),
  ).toHaveAttribute("href", "/booster");
  expect(
    screen.getByRole("link", { name: "Assignment conversations" }),
  ).toHaveAttribute("href", "/booster/orders");
  expect(
    screen.queryByRole("button", { name: "Games" }),
  ).not.toBeInTheDocument();
});

it.each(["/login", "/admin/login", "/booster/login", "/login/"])(
  "keeps %s to its header with no footer",
  (path) => {
    show(path);
    expect(screen.getByRole("banner")).toBeVisible();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  },
);

it("marks the current destination in the menu sheet and offers sign-in there", () => {
  const ui = show("/games/mobile-legends/shop");
  const sheet = ui.container.querySelector("#site-menu") as HTMLElement;
  expect(sheet).toHaveAttribute("aria-modal", "true");
  expect(
    within(sheet).getByRole("link", { name: "Shop", hidden: true }),
  ).toHaveAttribute("aria-current", "page");
  expect(
    within(sheet).getByRole("link", { name: "Sign in", hidden: true }),
  ).toHaveAttribute("href", "/login");
  expect(screen.getByRole("button", { name: "Games" })).not.toHaveAttribute(
    "aria-haspopup",
  );
});

it("turns footer groups into disclosures that expand on request", () => {
  show("/");
  const services = screen.getByRole("navigation", { name: "Services" });
  const toggle = within(services).getByRole("button", { name: "Services" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(services).toHaveAttribute("data-open", "true");
});

it("asks which game a service is for when two live games offer it (03 §2.2)", () => {
  const wr: NavGame = {
    slug: "wild-rift",
    name: "Wild Rift",
    asset: "",
    live: true,
    services: ["boost"],
  };
  const ui = show("/", [mlbb, wr, dota]);
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  // Boosting is offered by both live games: a button opens the question.
  const boosting = within(nav).getByRole("button", { name: "Boosting" });
  expect(boosting).toHaveAttribute("popovertarget", "service-games-boost");
  const menu = ui.container.querySelector(
    "#service-games-boost",
  ) as HTMLElement;
  expect(menu).toHaveAttribute("popover", "auto");
  expect(menu).toHaveTextContent("Boosting for which game?");
  expect(
    within(menu)
      .getAllByRole("link", { hidden: true })
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/games/mobile-legends/boosting", "/games/wild-rift/boosting"]);
  // Shop is offered by one live game only: it still goes straight there.
  expect(within(nav).getByRole("link", { name: "Shop" })).toHaveAttribute(
    "href",
    "/games/mobile-legends/shop",
  );
  // Inside a game the link points to that game's section.
  ui.unmount();
  show("/games/wild-rift", [mlbb, wr, dota]);
  expect(
    within(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).getByRole("link", { name: "Boosting" }),
  ).toHaveAttribute("href", "/games/wild-rift/boosting");
});

it("lists contact channels and payments in text in the footer (§7.3)", () => {
  show("/");
  const footer = screen.getByRole("contentinfo");
  const help = within(footer).getByRole("navigation", {
    name: "Help and policies",
  });
  expect(
    within(help).getByRole("link", { name: /Email support@playoragames.com/ }),
  ).toHaveAttribute("href", "mailto:support@playoragames.com");
  for (const name of [
    /^Discord\s+\(opens in a new tab\)$/,
    /^WhatsApp\s+\(opens in a new tab\)$/,
    /^Instagram\s+\(opens in a new tab\)$/,
  ])
    expect(within(help).getByRole("link", { name })).toHaveAttribute(
      "target",
      "_blank",
    );
  const payments = within(footer).getByRole("list", { name: "Payments" });
  expect(payments).toHaveTextContent("NOWPayments");
  expect(payments).toHaveTextContent("USDT");
  expect(payments).toHaveTextContent("BNB Smart Chain");
});

it("gives the booster header slots for the wallet chip, bell and avatar", () => {
  const ui = show("/booster/orders");
  expect(ui.container.querySelector("#customer-wallet-slot")).not.toBeNull();
  expect(ui.container.querySelector("#customer-activity-slot")).not.toBeNull();
  expect(within(screen.getByRole("banner")).queryByRole("combobox")).toBeNull();
  expect(
    within(screen.getByRole("contentinfo")).getByRole("combobox"),
  ).toHaveValue("en");
  ui.unmount();
  const entry = show("/booster/login");
  expect(entry.container.querySelector("#customer-activity-slot")).toBeNull();
  expect(within(screen.getByRole("banner")).getByRole("combobox")).toHaveValue(
    "en",
  );
});
