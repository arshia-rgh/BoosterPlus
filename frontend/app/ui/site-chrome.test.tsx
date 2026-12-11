import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import type { NavGame } from "../experience/navigation";
import { SiteFooter, SiteHeader } from "./site-chrome";

const mlbb: NavGame = {
  slug: "mobile-legends",
  name: "Mobile Legends",
  live: true,
  paused: false,
  services: ["boost", "shop", "accounts", "news"],
  art: true,
};
const dota: NavGame = {
  slug: "dota-2",
  name: "Dota 2",
  live: false,
  paused: false,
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
  expect(menu).toHaveTextContent("Not open yet: Dota 2");
  expect(
    within(menu as HTMLElement).queryByRole("link", {
      name: "Dota 2",
      hidden: true,
    }),
  ).toBeNull();
});

it("keeps sections out of the header on game pages and hides services no live game offers (R-038)", () => {
  const ui = show("/games/mobile-legends/shop", [
    { ...mlbb, services: ["boost", "shop"] },
  ]);
  // Inside a game the game bar carries the sections: the header keeps the
  // Games menu only, so there is one underline.
  let nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect(within(nav).queryByRole("link", { name: "Shop" })).toBeNull();
  expect(within(nav).queryByRole("link", { name: "Boosting" })).toBeNull();
  expect(within(nav).getByRole("button", { name: "Games" })).toBeVisible();
  ui.unmount();
  show("/", [{ ...mlbb, services: ["boost", "shop"] }]);
  nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect(within(nav).getByRole("link", { name: "Shop" })).toHaveAttribute(
    "href",
    "/games/mobile-legends/shop",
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
  const ui = show("/games/mobile-legends");
  const sheet = ui.container.querySelector("#site-menu") as HTMLElement;
  expect(sheet).toHaveAttribute("aria-modal", "true");
  expect(
    within(sheet).getByRole("link", { name: mlbb.name, hidden: true }),
  ).toHaveAttribute("aria-current", "page");
  // R-038: the game's sections live in its game bar, not in the sheet.
  expect(
    within(sheet).queryByRole("link", { name: "Shop", hidden: true }),
  ).toBeNull();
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
    live: true,
    paused: false,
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
  // Inside a game the sections move to the game bar (R-038).
  ui.unmount();
  show("/games/wild-rift", [mlbb, wr, dota]);
  expect(
    within(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).queryByRole("button", { name: "Boosting" }),
  ).toBeNull();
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

it("gives the booster header slots for the wallet chip, bell, avatar and language", () => {
  const ui = show("/booster/orders");
  expect(ui.container.querySelector("#customer-wallet-slot")).not.toBeNull();
  expect(ui.container.querySelector("#customer-activity-slot")).not.toBeNull();
  const banner = () => within(screen.getByRole("banner"));
  expect(banner().queryByRole("combobox")).toBeNull();
  expect(
    banner().getByRole("button", { name: "Language: English (EN)" }),
  ).toBeInTheDocument();
  expect(
    within(screen.getByRole("contentinfo")).getByRole("combobox"),
  ).toHaveValue("en");
  ui.unmount();
  const entry = show("/booster/login");
  expect(entry.container.querySelector("#customer-activity-slot")).toBeNull();
  expect(
    banner().getByRole("button", { name: "Language: English (EN)" }),
  ).toBeInTheDocument();
});

it("lists every language as a link to the same page, marking the current one", () => {
  show("/games");
  const menu = document.getElementById("language-menu") as HTMLElement;
  const rows = within(menu).getAllByRole("link", { hidden: true });
  expect(rows.map((row) => row.getAttribute("hreflang"))).toEqual([
    "en",
    "ar",
    "fr",
    "id",
    "ja",
    "zh-Hans",
    "ru",
  ]);
  expect(
    within(menu).getByRole("link", { name: "English", hidden: true }),
  ).toHaveAttribute("aria-current", "true");
  expect(
    within(menu).getByRole("link", { name: "العربية", hidden: true }),
  ).toHaveAttribute("lang", "ar");
});

it("shows no thumbnail in the Games menu while a game's art is not approved (#374)", () => {
  const ui = show("/", [{ ...mlbb, art: false }]);
  const menu = ui.container.querySelector("#games-menu") as HTMLElement;
  expect(menu.querySelectorAll(".nav-game-thumb img")).toHaveLength(0);
});

it("shows a licensed game thumbnail in the Games menu as its 64 × 64 square, and never catalog art (asset 3, card #370)", () => {
  // League of Legends has no kit files yet (Dota 2 and VALORANT have).
  const ui = show("/", [
    mlbb,
    {
      ...dota,
      slug: "league-of-legends",
      name: "League of Legends",
      live: true,
      art: true,
    },
  ]);
  const menu = ui.container.querySelector("#games-menu") as HTMLElement;
  const thumbs = [...menu.querySelectorAll(".nav-game-thumb img")];
  expect(thumbs[0]).toHaveAttribute(
    "srcset",
    "/artwork/game-thumbs/mlbb-thumb-160x90.webp 1x, /artwork/game-thumbs/mlbb-thumb-320x180.webp 2x",
  );
  expect(thumbs[0]).toHaveAttribute("width", "64");
  expect(thumbs[0]).toHaveAttribute("height", "64");
  // A live game without an approved thumbnail shows its name alone.
  expect(thumbs).toHaveLength(1);
  const row = within(menu)
    .getByRole("link", { name: "League of Legends", hidden: true })
    .closest("li") as HTMLElement;
  expect(row.querySelector("img, .nav-game-thumb")).toBeNull();
  expect(menu.innerHTML).not.toMatch(/catalog-assets/);
});

it("puts paused games on their own plain line, never with the not-open games (card #370)", () => {
  const ui = show("/", [
    mlbb,
    { ...dota, paused: true },
    { ...dota, slug: "valorant", name: "VALORANT" },
    { ...dota, slug: "wild-rift", name: "Wild Rift", paused: true },
  ]);
  const menu = ui.container.querySelector("#games-menu") as HTMLElement;
  const lines = [...menu.querySelectorAll(".games-menu-later p")].map(
    (line) => line.textContent,
  );
  expect(lines).toEqual([
    "Not open yet: VALORANT.",
    "Paused: Dota 2, Wild Rift.",
  ]);
  expect(
    within(menu).queryByRole("link", {
      name: /Dota 2|Wild Rift/,
      hidden: true,
    }),
  ).toBeNull();
  const paused = menu.querySelectorAll(".games-menu-later p")[1] as HTMLElement;
  expect(paused.querySelector("img, a")).toBeNull();
  // No "Paused:" line without paused games.
  ui.unmount();
  const plain = show("/");
  expect(plain.container.querySelector("#games-menu")).not.toHaveTextContent(
    "Paused:",
  );
});

it("on home, links only the selected game's active services, and none without a game (card #456)", () => {
  const ui = render(
    <MemoryRouter initialEntries={["/"]}>
      <SiteHeader
        games={[mlbb, { ...dota, live: true, services: ["accounts"] }]}
        homeGame={{ slug: "dota-2", services: ["accounts"] }}
      />
      <SiteFooter games={[mlbb]} />
    </MemoryRouter>,
  );
  const nav = screen.getByRole("navigation", { name: "Main navigation" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual([["Accounts", "/games/dota-2/accounts"]]);
  // The footer says whose marks the game names are (#373).
  expect(screen.getByRole("contentinfo")).toHaveTextContent(
    "Game names and marks belong to their owners.",
  );
  ui.unmount();
  render(
    <MemoryRouter initialEntries={["/"]}>
      <SiteHeader games={[mlbb]} homeGame={null} />
    </MemoryRouter>,
  );
  expect(
    within(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).queryAllByRole("link"),
  ).toEqual([]);
});
