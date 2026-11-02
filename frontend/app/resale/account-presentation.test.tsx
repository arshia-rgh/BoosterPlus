import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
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
  expect(within(card).getByText("No account screenshot")).toBeVisible();
  expect(within(card).queryByRole("img")).not.toBeInTheDocument();
  expect(
    within(card).getByRole("link", { name: "Review account" }),
  ).toHaveAttribute("href", "/games/mobile-legends/accounts/account");
});

it("retains every authored term and feature in the read-only accepted record", () => {
  render(<ProductTerms listing={listing} />);
  expect(screen.getByText("No account thumbnail")).toBeVisible();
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
  expect(screen.getByText("Skins").nextElementSibling).toHaveTextContent("2");
  expect(screen.getByText(account.product.selling_point)).toBeVisible();
  expect(screen.queryByText("Aldous")).not.toBeInTheDocument();
  view.unmount();
  render(<ProductTerms listing={account} />);
  expect(screen.queryByText("120", { selector: "dd" })).not.toBeInTheDocument();
  expect(screen.getByText("Aldous")).not.toBeVisible();
  const group = screen.getByText("Collector", { selector: "summary" });
  expect(group).not.toBeVisible();
  fireEvent.click(screen.getByRole("heading", { name: "Skin collection" }));
  expect(group).toBeVisible();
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
  expect(
    within(card).getByRole("img", { name: /listing preview/ }),
  ).toHaveAttribute("src", account.images[0]);
  view.unmount();
  render(<ProductTerms listing={account} />);
  expect(
    screen.getByRole("img", { name: "Collector account — account thumbnail" }),
  ).toHaveAttribute("src", account.images[0]);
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
