import { act, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import type { NavGame } from "../experience/navigation";
import { contactLinks } from "../site/contact-config";
import { pageClearedEvent } from "../identity/portal";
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
const wr: NavGame = {
  slug: "wild-rift",
  name: "Wild Rift",
  live: true,
  paused: false,
  services: ["boost"],
};

function show(path: string, navigation: NavGame[] | null = [mlbb, dota]) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SiteHeader games={navigation} />
      <SiteFooter games={navigation} />
    </MemoryRouter>,
  );
}

const mainNav = () =>
  screen.getByRole("navigation", { name: "Main navigation" });
const navLinks = () =>
  within(mainNav())
    .getAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);

it("links Games, then every service straight to the one live game (D2)", () => {
  show("/");
  expect(navLinks()).toEqual([
    ["Games", "/games"],
    ["Boosting", "/games/mobile-legends/boosting"],
    ["Shop", "/games/mobile-legends/shop"],
    ["Accounts", "/games/mobile-legends/accounts"],
    ["News", "/games/mobile-legends/news"],
  ]);
});

it("makes Games a plain link to the directory, with no games menu, and never links games that are not open (§7.2)", () => {
  const ui = show("/", [
    mlbb,
    dota,
    { ...dota, slug: "valorant", name: "VALORANT", paused: true },
  ]);
  const games = within(mainNav()).getByRole("link", { name: "Games" });
  expect(games).toHaveAttribute("href", "/games");
  expect(games).not.toHaveAttribute("popovertarget");
  expect(games).not.toHaveAttribute("aria-haspopup");
  expect(ui.container.querySelector("#games-menu")).toBeNull();
  expect(
    screen.queryByRole("link", { name: /Dota 2|VALORANT/, hidden: true }),
  ).toBeNull();
});

it("keeps the services in the header on game pages, marks the current one, and hides services no live game offers (R-038)", () => {
  const ui = show("/games/mobile-legends/shop", [
    { ...mlbb, services: ["boost", "shop"] },
  ]);
  expect(navLinks()).toEqual([
    ["Games", "/games"],
    ["Boosting", "/games/mobile-legends/boosting"],
    ["Shop", "/games/mobile-legends/shop"],
  ]);
  expect(within(mainNav()).getByRole("link", { name: "Shop" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // A current service takes the mark from Games: one underline.
  expect(
    within(mainNav()).getByRole("link", { name: "Games" }),
  ).not.toHaveAttribute("aria-current");
  ui.unmount();
  show("/", [{ ...mlbb, services: ["boost", "shop"] }]);
  expect(within(mainNav()).getByRole("link", { name: "Shop" })).toHaveAttribute(
    "href",
    "/games/mobile-legends/shop",
  );
  expect(
    within(mainNav()).queryByRole("link", { name: "Accounts" }),
  ).toBeNull();
  expect(within(mainNav()).queryByRole("link", { name: "News" })).toBeNull();
});

it.each([
  ["/games", "Games"],
  ["/games/mobile-legends", "Games"],
  ["/games/mobile-legends/boosting/rank", "Boosting"],
  ["/games/mobile-legends/packages/starter", "Boosting"],
  ["/games/mobile-legends/news/patch", "News"],
  ["/", null],
  ["/contact", null],
])("on %s marks %s as the current header link", (path, current) => {
  show(path);
  const marked = within(mainNav())
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent);
  expect(marked).toEqual(current ? [current] : []);
});

it("falls back to the games directory when navigation data is unavailable", () => {
  show("/", null);
  expect(
    within(mainNav())
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/games"]);
  // Help is still reachable, from the footer.
  const help = screen.getByRole("navigation", { name: "Help" });
  expect(within(help).getByRole("link", { name: "Contact" })).toHaveAttribute(
    "href",
    "/contact",
  );
  // No live game: the footer offers the directory and selling only.
  const games = screen.getByRole("navigation", { name: "Games" });
  expect(
    within(games)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/games"]);
  const buySell = screen.getByRole("navigation", { name: "Buy and sell" });
  expect(
    within(buySell)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/sell"]);
});

it("keeps language, the account slots, sign-in and the menu button in the header actions", () => {
  const ui = show("/games");
  const actions = ui.container.querySelector(".header-actions") as HTMLElement;
  expect(
    within(actions).getByRole("button", { name: "Language: English (EN)" }),
  ).toHaveAttribute("popovertarget", "language-menu");
  expect(actions.querySelector("#customer-wallet-slot")).not.toBeNull();
  expect(actions.querySelector("#customer-activity-slot")).not.toBeNull();
  const signIn = within(actions).getByRole("link", { name: "Sign in" });
  expect(signIn).toHaveAttribute("href", "/login");
  expect(signIn).toHaveClass("btn", "header-sign-in");
  const menu = within(actions).getByRole("button", { name: "Open menu" });
  expect(menu).toHaveAttribute("popovertarget", "site-menu");
  expect(menu).toHaveAttribute("aria-haspopup", "dialog");
  expect(actions.querySelector("select")).toBeNull();
  // Help moved from the header to the footer's Help column.
  expect(
    within(screen.getByRole("banner")).queryByRole("link", { name: "Help" }),
  ).toBeNull();
});

it("marks the current destination in the menu sheet and offers every destination and sign-in there", () => {
  const ui = show("/games/mobile-legends");
  const sheet = ui.container.querySelector("#site-menu") as HTMLElement;
  expect(sheet).toHaveAttribute("popover", "auto");
  expect(sheet).toHaveAttribute("role", "dialog");
  expect(sheet).toHaveAttribute("aria-modal", "true");
  expect(sheet).toHaveAttribute("aria-label", "Menu");
  const rows = within(sheet).getByRole("navigation", {
    name: "Menu destinations",
    hidden: true,
  });
  expect(
    within(rows)
      .getAllByRole("link", { hidden: true })
      .map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual([
    ["Games", "/games"],
    ["Boosting", "/games/mobile-legends/boosting"],
    ["Shop", "/games/mobile-legends/shop"],
    ["Accounts", "/games/mobile-legends/accounts"],
    ["News", "/games/mobile-legends/news"],
    ["Sign in", "/login"],
  ]);
  expect(
    within(rows).getByRole("link", { name: "Games", hidden: true }),
  ).toHaveAttribute("aria-current", "page");
  expect(
    within(sheet).getByRole("button", { name: "Close menu", hidden: true }),
  ).toHaveAttribute("popovertargetaction", "hide");
  // Signed in, the account chunk portals into this slot.
  expect(rows.querySelector("#customer-menu-slot")).not.toBeNull();
  expect(sheet.querySelector("select")).toHaveValue("en");
});

it("makes the menu sheet modal while open and gives focus back to Open menu on close", () => {
  const ui = show("/games");
  // The page beside the header (root.tsx renders both as body children).
  const page = document.body.appendChild(document.createElement("main"));
  const sheet = ui.container.querySelector("#site-menu") as HTMLElement;
  const bar = ui.container.querySelector(".site-header-inner") as HTMLElement;
  const trigger = screen.getByRole("button", { name: "Open menu" });
  const toggle = (newState: "open" | "closed") => {
    act(() => {
      sheet.dispatchEvent(Object.assign(new Event("toggle"), { newState }));
    });
  };
  try {
    toggle("open");
    expect(document.documentElement).toHaveClass("sheet-open");
    expect(document.activeElement).toHaveClass("site-menu-close");
    expect(page.inert).toBe(true);
    expect(bar.inert).toBe(true);
    // jsdom has no inert property: an element never made inert reads undefined.
    expect(sheet.inert).not.toBe(true);
    toggle("closed");
    expect(document.documentElement).not.toHaveClass("sheet-open");
    expect(page.inert).toBe(false);
    expect(bar.inert).toBe(false);
    expect(document.activeElement).toBe(trigger);
  } finally {
    page.remove();
  }
});

it("closes the menu sheet with the page under it and leaves the focus to the page (card #920)", () => {
  const ui = show("/account/wallet");
  const page = document.body.appendChild(document.createElement("main"));
  const sheet = ui.container.querySelector("#site-menu") as HTMLElement;
  const hide = vi.fn();
  sheet.hidePopover = hide;
  const cleared = () => {
    act(() => {
      window.dispatchEvent(new Event(pageClearedEvent));
    });
  };
  try {
    let open = false;
    sheet.matches = (selector) => selector === ":popover-open" && open;
    cleared();
    expect(hide).not.toHaveBeenCalled();
    // Opened before hydration: nobody heard its toggle.
    open = true;
    cleared();
    expect(hide).toHaveBeenCalledOnce();
    open = false;
    hide.mockClear();
    act(() => {
      sheet.dispatchEvent(
        Object.assign(new Event("toggle"), { newState: "open" }),
      );
    });
    cleared();
    expect(hide).toHaveBeenCalledOnce();
    expect(document.documentElement).not.toHaveClass("sheet-open");
    expect(page.inert).toBe(false);
    expect(document.body).toHaveFocus();
  } finally {
    page.remove();
  }
});

it("draws no storefront header on booster pages (the staff frame carries the booster chrome)", () => {
  for (const path of ["/booster", "/booster/orders", "/booster/login"]) {
    const ui = render(
      <MemoryRouter initialEntries={[path]}>
        <SiteHeader games={[mlbb]} />
      </MemoryRouter>,
    );
    expect(ui.container).toBeEmptyDOMElement();
    ui.unmount();
  }
});

it("gives the public footer four labelled columns, each with its heading (§7.3)", () => {
  show("/games/mobile-legends");
  const footer = screen.getByRole("contentinfo");
  const column = (name: string) => {
    const nav = within(footer).getByRole("navigation", { name });
    expect(
      within(nav).getByRole("heading", { level: 2, name }),
    ).toBeInTheDocument();
    return within(nav)
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]);
  };
  expect(column("Games")).toEqual([
    ["All games", "/games"],
    ["Mobile Legends", "/games/mobile-legends"],
    ["Reviews", "/games/mobile-legends/reviews"],
    ["News & guides", "/games/mobile-legends/news"],
  ]);
  expect(column("Buy and sell")).toEqual([
    ["Boosting", "/games/mobile-legends/boosting"],
    ["Shop", "/games/mobile-legends/shop"],
    ["Accounts", "/games/mobile-legends/accounts"],
    ["Sell an account", "/sell"],
  ]);
  expect(column("Help")).toEqual([
    ["How PLAYORA works", "/how-it-works"],
    ["Contact", "/contact"],
    ["Messages", "/support"],
  ]);
  expect(column("Policies")).toEqual([
    ["Terms and policies", "/terms"],
    ["Your data & privacy", "/privacy"],
  ]);
  expect(footer).toHaveTextContent(
    "Boosts, in-game items and accounts for competitive players. Support answers 24/7.",
  );
});

it("links the social channels in new tabs and offers its own language menu in the footer (§7.3)", () => {
  show("/");
  const footer = screen.getByRole("contentinfo");
  for (const [href, name] of [
    [contactLinks.discord, "Discord"],
    [contactLinks.whatsapp, "WhatsApp"],
    [contactLinks.instagram, "Instagram"],
  ] as const) {
    const link = within(footer).getByRole("link", {
      name: `PLAYORA on ${name} (opens in a new tab)`,
    });
    expect(link).toHaveAttribute("href", href);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  expect(within(footer).queryByRole("combobox")).toBeNull();
  expect(
    within(footer).getByRole("button", { name: "Language: English (EN)" }),
  ).toHaveAttribute("popovertarget", "footer-language-menu");
  const menu = document.getElementById("footer-language-menu") as HTMLElement;
  expect(within(menu).getAllByRole("link", { hidden: true })).toHaveLength(7);
});

it("asks which game a service is for when two live games offer it (03 §2.2)", () => {
  const ui = show("/", [mlbb, wr, dota]);
  // Boosting is offered by both live games: a button opens the question.
  const boosting = within(mainNav()).getByRole("button", { name: "Boosting" });
  expect(boosting).toHaveAttribute("popovertarget", "service-games-boost");
  expect(boosting).toHaveAttribute("aria-haspopup", "dialog");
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
  expect(within(mainNav()).getByRole("link", { name: "Shop" })).toHaveAttribute(
    "href",
    "/games/mobile-legends/shop",
  );
  // Inside a game its own service is a plain link; others keep their target.
  ui.unmount();
  show("/games/wild-rift", [mlbb, wr, dota]);
  expect(
    within(mainNav()).queryByRole("button", { name: "Boosting" }),
  ).toBeNull();
  expect(
    within(mainNav()).getByRole("link", { name: "Boosting" }),
  ).toHaveAttribute("href", "/games/wild-rift/boosting");
  expect(within(mainNav()).getByRole("link", { name: "Shop" })).toHaveAttribute(
    "href",
    "/games/mobile-legends/shop",
  );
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

it("shows no thumbnail in the game question while a game's art is not approved (#374)", () => {
  const ui = show("/", [{ ...mlbb, art: false }, wr]);
  const menu = ui.container.querySelector(
    "#service-games-boost",
  ) as HTMLElement;
  expect(menu.querySelectorAll(".nav-game-thumb img")).toHaveLength(0);
});

it("shows a licensed game thumbnail in the game question as its 64 × 64 square, and never catalog art (asset 3, card #370)", () => {
  // "PUBG Mobile" has no kit files; Mobile Legends has them.
  const ui = show("/", [
    mlbb,
    {
      ...dota,
      slug: "pubg-mobile",
      name: "PUBG Mobile",
      live: true,
      services: ["boost"],
      art: true,
    },
  ]);
  const menu = ui.container.querySelector(
    "#service-games-boost",
  ) as HTMLElement;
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
    .getByRole("link", { name: "PUBG Mobile", hidden: true })
    .closest("li") as HTMLElement;
  expect(row.querySelector("img, .nav-game-thumb")).toBeNull();
  expect(menu.innerHTML).not.toMatch(/catalog-assets/);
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
  expect(navLinks()).toEqual([
    ["Games", "/games"],
    ["Accounts", "/games/dota-2/accounts"],
  ]);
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
  expect(navLinks()).toEqual([["Games", "/games"]]);
});
