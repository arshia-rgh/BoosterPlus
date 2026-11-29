import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { AccountCard, ProductTerms } from "./account-presentation";
import type { PublicListing } from "./model";

const listing: PublicListing = {
  id: "account",
  release_id: "release",
  game: "Mobile Legends",
  slug: "mobile-legends",
  state: "published",
  images: [],
  product: {
    title: "Collector account",
    description: "Exact published description",
    region: "Europe",
    rank: "Mythic",
    attributes: [
      { label: "Heroes", value: "120" },
      { label: "Skins", value: "240" },
      { label: "Collection", value: "Exact third attribute" },
    ],
    media_ids: [],
    currency: "USD",
    amount_minor: "10500",
    commission: {
      version: "account_commission_v1",
      base_minor: "10000",
      fee_minor: "500",
      total_minor: "10500",
    },
    sale_terms: "Exact sale agreement",
    transfer_requirements: "Exact transfer requirements",
    dispute_terms: "Exact dispute terms",
    acknowledgement_terms: "Exact acknowledgement terms",
    dispute_hours: 168,
    delivery_min_hours: 24,
    delivery_max_hours: 72,
  },
};

it("makes rank, region, selected facts and inclusive total scannable without inventing screenshots", () => {
  render(
    <MemoryRouter>
      <AccountCard listing={listing} />
    </MemoryRouter>,
  );
  const card = screen.getByRole("article", { name: "Collector account" });
  expect(within(card).getByRole("heading", { level: 3 })).toHaveTextContent(
    "Collector account",
  );
  expect(within(card).getByText("Rank").nextElementSibling).toHaveTextContent(
    "Mythic",
  );
  expect(within(card).getByText("Region").nextElementSibling).toHaveTextContent(
    "Europe",
  );
  expect(within(card).getByText("Heroes").nextElementSibling).toHaveTextContent(
    "120",
  );
  expect(
    within(card).queryByText("Exact third attribute"),
  ).not.toBeInTheDocument();
  expect(card.querySelector(".account-total > strong")).toHaveTextContent(
    "USD 105.00",
  );
  expect(within(card).getByText("105.00")).toBeVisible();
  expect(within(card).getByText("Includes 5% buyer commission")).toBeVisible();
  // P-2: the card's plate is typographic (rank emblem and skin count),
  // decorative, and never shared key art or a caption.
  expect(card.querySelector(".tile-plate-body")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(within(card).queryByText(/screenshot/i)).not.toBeInTheDocument();
  expect(within(card).queryByRole("img")).not.toBeInTheDocument();
  expect(
    within(card).getByRole("link", { name: "View account" }),
  ).toHaveAttribute("href", "/games/mobile-legends/accounts/account");
});

it("retains every authored term and feature in the read-only accepted record", () => {
  render(<ProductTerms listing={listing} />);
  // One gallery (04 §7.2): no separate thumbnail block on the detail.
  expect(screen.queryByText("No account thumbnail")).not.toBeInTheDocument();
  // R-070: the detail shows the typographic card, never stand-in art.
  expect(document.querySelector(".account-type-card")).toHaveAttribute(
    "data-size",
    "detail",
  );
  expect(screen.queryByText(/Reviewed screenshot/)).not.toBeInTheDocument();
  expect(screen.getByText("Exact third attribute")).toBeVisible();
  expect(screen.getByText("24–72 hours after verified payment")).toBeVisible();
  expect(
    screen.getByText("168 hours after you acknowledge delivery"),
  ).toBeVisible();
  expect(
    screen.getByText(/inspection period does not end your protected/),
  ).toBeVisible();
  for (const [label, text] of [
    ["Sale agreement", "Exact sale agreement"],
    ["Ownership transfer", "Exact transfer requirements"],
    ["Disputes & acknowledgement", "Exact dispute terms"],
  ] as const) {
    expect(screen.getByText(text)).not.toBeVisible();
    fireEvent.click(screen.getByText(label));
    expect(screen.getByText(text)).toBeVisible();
  }
  expect(screen.getByText("Exact acknowledgement terms")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: /reserve/i }),
  ).not.toBeInTheDocument();
});

it("keeps historical totals and private previews truthful", () => {
  const historical = structuredClone(listing);
  delete historical.product.commission;
  historical.state = "draft";
  historical.product.media_ids = ["private-image"];
  render(<AccountCard listing={historical} heading="h4" preview />);
  expect(screen.queryByText(/buyer commission/)).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 4 })).toHaveTextContent(
    "Collector account",
  );
  expect(screen.getByText("Preview image not loaded")).toBeVisible();
  expect(screen.getByText("Account card preview · private")).toBeVisible();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("shows the reviewed totals and selling point on the card, keeping skin names inside details", () => {
  const account = structuredClone(listing);
  account.product.hero_count = 133;
  account.product.skin_count = 412;
  account.product.skin_collection = {
    groups: [
      { category: "Collector", count: "2", names: ["Aldous", "Yu Zhong"] },
    ],
  };
  account.product.selling_point =
    "A focused collector roster for EXP-lane mains.";
  const view = render(
    <MemoryRouter>
      <AccountCard listing={account} />
    </MemoryRouter>,
  );
  expect(screen.getByText("Heroes").nextElementSibling).toHaveTextContent(
    "133",
  );
  expect(screen.getByText("Skins").nextElementSibling).toHaveTextContent("412");
  expect(screen.getByText(account.product.selling_point)).toBeVisible();
  expect(screen.queryByText("Aldous")).not.toBeInTheDocument();
  view.unmount();
  render(<ProductTerms listing={account} />);
  expect(screen.queryByText("120", { selector: "dd" })).not.toBeInTheDocument();
  expect(screen.getByText("Aldous")).not.toBeVisible();
  const group = screen.getByRole("button", {
    name: /^Collector/,
    hidden: true,
  });
  expect(group).not.toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /^Skin collection/ }));
  expect(group).toBeVisible();
  expect(group).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByText("Aldous")).not.toBeVisible();
  fireEvent.click(group);
  expect(screen.getByText("Aldous")).toBeVisible();
  expect(screen.getByText("Yu Zhong")).toBeVisible();
});

it("distinguishes unknown legacy counts from confirmed zero", () => {
  const account = structuredClone(listing);
  account.product.attributes = [];
  const view = render(
    <MemoryRouter>
      <AccountCard listing={account} />
    </MemoryRouter>,
  );
  expect(screen.getByText("Heroes").nextElementSibling).toHaveTextContent(
    "Not specified",
  );
  expect(screen.getByText("Skins").nextElementSibling).toHaveTextContent(
    "Not specified",
  );
  account.product.hero_count = 0;
  account.product.skin_collection = { groups: [] };
  view.rerender(
    <MemoryRouter>
      <AccountCard listing={account} />
    </MemoryRouter>,
  );
  expect(screen.getByText("Heroes").nextElementSibling).toHaveTextContent("0");
  expect(screen.getByText("Skins").nextElementSibling).toHaveTextContent("0");
});

describe("the Skins fact never treats the named groups as the total", () => {
  const named = {
    groups: [
      { category: "Collector", count: "2", names: ["Aldous", "Yu Zhong"] },
    ],
  };
  const scenes: [
    string,
    number | undefined,
    typeof named | { groups: [] } | undefined,
    string,
    string | null,
  ][] = [
    [
      "total with groups",
      412,
      named,
      "412",
      "Skin collection · 2 of 412 listed",
    ],
    ["total with no collection", 412, undefined, "412", null],
    ["total with empty groups", 412, { groups: [] }, "412", null],
    [
      "groups with no total",
      undefined,
      named,
      "Not specified",
      "Skin collection · 2 listed",
    ],
    ["zero with empty groups", 0, { groups: [] }, "0", "Skin collection"],
    [
      "explicit empty with no total",
      undefined,
      { groups: [] },
      "0",
      "Skin collection",
    ],
    ["zero with no collection", 0, undefined, "0", null],
    ["nothing known", undefined, undefined, "Not specified", null],
  ];
  it.each(scenes)("%s", (_name, total, collection, fact, heading) => {
    const account = structuredClone(listing);
    account.product.attributes = [];
    if (total === undefined) delete account.product.skin_count;
    else account.product.skin_count = total;
    if (collection) account.product.skin_collection = collection;
    else delete account.product.skin_collection;
    render(<ProductTerms listing={account} />);
    expect(screen.getByText("Skins").nextElementSibling).toHaveTextContent(
      fact,
    );
    const region = document.querySelector<HTMLElement>(
      "section.account-skin-collection",
    );
    if (heading === null) expect(region).not.toBeInTheDocument();
    else {
      const summary = within(region as HTMLElement)
        .getByRole("heading", { name: /^Skin collection/ })
        .querySelector(".disclosure-summary");
      expect(summary?.textContent).toBe(heading);
    }
    if (collection?.groups.length === 0 && heading)
      expect(
        screen.getByText("This account has no skins."),
      ).toBeInTheDocument();
  });

  it("uses a legacy Skins attribute until a total exists, and shows it once", () => {
    const account = structuredClone(listing);
    account.product.attributes = [{ label: "Skins", value: "240" }];
    account.product.skin_collection = named;
    delete account.product.skin_count;
    const view = render(<ProductTerms listing={account} />);
    const fact = () =>
      within(
        view.container.querySelector<HTMLElement>(".account-key-facts") ??
          document.body,
      ).getByText("Skins").nextElementSibling;
    expect(fact()).toHaveTextContent("240");
    expect(screen.getAllByText("240")).toHaveLength(2);
    account.product.skin_count = 412;
    view.rerender(<ProductTerms listing={account} />);
    expect(fact()).toHaveTextContent("412");
    expect(screen.queryByText("240")).not.toBeInTheDocument();
  });

  it("keeps what the buyer saw on an older accepted record", () => {
    const account = structuredClone(listing);
    account.product.attributes = [{ label: "Skins", value: "240" }];
    account.product.skin_collection = named;
    delete account.product.skin_count;
    render(<ProductTerms listing={account} accepted />);
    expect(screen.getByText("Skins").nextElementSibling).toHaveTextContent("2");
    expect(screen.queryByText("240")).not.toBeInTheDocument();
    expect(
      screen
        .getByRole("heading", { name: /^Skin collection/ })
        .querySelector(".disclosure-summary")?.textContent,
    ).toBe("Skin collection");
  });

  it("shows an accepted total when the record has one", () => {
    const account = structuredClone(listing);
    account.product.attributes = [];
    account.product.skin_collection = named;
    account.product.skin_count = 412;
    render(<ProductTerms listing={account} accepted />);
    expect(screen.getByText("Skins").nextElementSibling).toHaveTextContent(
      "412",
    );
    expect(
      screen
        .getByRole("heading", { name: /^Skin collection/ })
        .querySelector(".disclosure-summary")?.textContent,
    ).toBe("Skin collection · 2 of 412 listed");
  });
});

it("marks cards with a video using readable text and passes staff media to the detail gallery", () => {
  const account = structuredClone(listing);
  const view = render(
    <MemoryRouter>
      <AccountCard listing={account} />
    </MemoryRouter>,
  );
  expect(screen.queryByText("Video")).not.toBeInTheDocument();
  account.images = [
    "/api/v1/accounts/account/images/0?release=11111111-1111-4111-8111-111111111111",
    "/api/v1/accounts/account/images/1?release=11111111-1111-4111-8111-111111111111",
  ];
  account.thumbnail = true;
  account.video = {
    url: "/api/v1/videos/22222222-2222-4222-8222-222222222222",
    duration_ms: 0,
    width: 0,
    height: 0,
  };
  view.rerender(
    <MemoryRouter>
      <AccountCard listing={account} />
    </MemoryRouter>,
  );
  const card = screen.getByRole("article", { name: "Collector account" });
  // The chip is part of the card's readable text, not decoration.
  expect(within(card).getByText("Video")).toBeVisible();
  // P-2: screenshots stay in the account's gallery, off the card.
  expect(
    within(card).queryByRole("img", { name: /listing preview/ }),
  ).not.toBeInTheDocument();
  view.unmount();
  render(<ProductTerms listing={account} />);
  // The card-only thumbnail stays on the card: the detail shows one gallery.
  expect(
    screen.queryByRole("img", {
      name: "Collector account — account thumbnail",
    }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("img", { name: "Collector account — reviewed view 1" }),
  ).toHaveAttribute("src", account.images[1]);
  expect(screen.getByRole("button", { name: "Video" })).toBeVisible();
});

it("keeps the private card preview truthful for staff-built media", () => {
  const draft = structuredClone(listing);
  draft.product.thumbnail_id = "33333333-3333-4333-8333-333333333333";
  render(<AccountCard listing={draft} heading="h4" preview />);
  expect(screen.getByText("Preview image not loaded")).toBeVisible();
});

it("shows the listing's own thumbnail on the card, never the shared game art", () => {
  const own =
    "/api/v1/accounts/account/images/0?release=11111111-1111-4111-8111-111111111111";
  const view = render(
    <MemoryRouter>
      <AccountCard listing={{ ...listing, images: [own] }} />
    </MemoryRouter>,
  );
  let card = screen.getByRole("article", { name: "Collector account" });
  expect(
    within(card).getByRole("img", { name: "Collector account — title image" }),
  ).toHaveAttribute("src", own);
  expect(card.querySelector(".plate-account")).toBeNull();
  view.rerender(
    <MemoryRouter>
      <AccountCard
        listing={{ ...listing, images: ["/catalog-assets/game-mlbb.avif"] }}
      />
    </MemoryRouter>,
  );
  card = screen.getByRole("article", { name: "Collector account" });
  // R-070: the shared key art is not the account; the typographic plate stands in.
  expect(within(card).queryByRole("img")).not.toBeInTheDocument();
  expect(card.querySelector(".tile-plate")).not.toBeNull();
});

it("falls back to the typographic plate when the thumbnail fails", () => {
  render(
    <MemoryRouter>
      <AccountCard
        listing={{ ...listing, images: ["/api/v1/accounts/account/images/0"] }}
      />
    </MemoryRouter>,
  );
  const card = screen.getByRole("article", { name: "Collector account" });
  fireEvent.error(within(card).getByRole("img"));
  expect(within(card).queryByRole("img")).not.toBeInTheDocument();
  expect(card.querySelector(".plate-account")).not.toBeNull();
});
