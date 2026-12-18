// Synthetic discount fixtures shared by component tests; never imported by routes.
import type {
  Discount,
  Effective,
  Preview,
  SellerDiscount,
  TargetView,
} from "./admin-model";

export const gameID = "11111111-1111-4111-8111-111111111111";
export const ruleID = "22222222-2222-4222-8222-222222222222";
export const shopID = "33333333-3333-4333-8333-333333333333";
export const listingID = "44444444-4444-4444-8444-444444444444";
export const requestID = "55555555-5555-4555-8555-555555555555";
const day = 86_400_000;
export const iso = (offsetDays: number) =>
  new Date(
    Math.floor(Date.now() / 1000) * 1000 + offsetDays * day,
  ).toISOString();

export function rule(overrides: Partial<Discount> = {}): Discount {
  return {
    id: ruleID,
    version: 3,
    status: "active",
    phase: "live",
    definition: {
      name: "Autumn boost sale",
      percent: 15,
      scope: "category",
      category: "boost",
      games: [],
      items: [],
      exclusions: [],
      starts_at: iso(-2),
      ends_at: iso(8),
      show_end_date: false,
    },
    created_at: iso(-3),
    updated_at: iso(-1),
    updated_by: "staff",
    updated_by_name: "Sara",
    ...overrides,
  };
}
export const shopView: TargetView = {
  target: { kind: "shop_product", id: shopID },
  ref: shopID,
  title: "Weekly Diamond Pass",
  game_id: gameID,
  game_name: "Mobile Legends",
  currency: "USD",
  amount_minor: "200",
  disabled: false,
};
export function preview(overrides: Partial<Preview> = {}): Preview {
  return {
    preview_hash: "hash-1",
    counts: {
      boost: 0,
      shop: 3,
      accounts: 0,
      by_outcome: { discounted: 1, limited: 1, better: 1, excluded: 0 },
    },
    overlaps: [
      {
        discount_id: "other",
        name: "Weekend shop",
        percent: 25,
        phase: "live",
        items: 1,
      },
    ],
    items: [
      {
        ...shopView,
        with_minor: "170",
        percent_off: 15,
        outcome: "discounted",
      },
      {
        ...shopView,
        target: { kind: "shop_product", id: "a" },
        ref: "a",
        title: "Starlight Membership",
        with_minor: "188",
        percent_off: 6,
        outcome: "limited",
        floor_reason: "supplier_cost",
        floor_minor: "188",
      },
      {
        ...shopView,
        target: { kind: "shop_product", id: "b" },
        ref: "b",
        title: "Twilight Pass",
        with_minor: "150",
        percent_off: 25,
        outcome: "better",
        better_id: "other",
        better_name: "Weekend shop",
        better_percent_off: 25,
      },
    ],
    next: "",
    truncated: false,
    ...overrides,
  };
}
export function effective(overrides: Partial<Effective> = {}): Effective {
  return {
    target: shopView,
    price: {
      currency: "USD",
      amount_minor: "3825",
      original_minor: "4500",
      discount: { percent_off: 15, amount_off_minor: "675", token: "t" },
    },
    discount: rule({
      definition: { ...rule().definition, ends_at: "2026-10-31T20:00:00Z" },
    }),
    configured_percent: 15,
    ...overrides,
  };
}
const figures = (buyer: string, base: string, net: string) => ({
  buyer_total_minor: buyer,
  base_minor: base,
  buyer_fee_minor: "1000",
  seller_fee_minor: "2000",
  net_minor: net,
  net_amount: `${String(Number(net) / 100)}.000000`,
  commission_minor: "3000",
});
export function sellerRequest(
  overrides: Partial<SellerDiscount> = {},
): SellerDiscount {
  return {
    id: requestID,
    version: 1,
    listing_id: listingID,
    title: "Mythical Glory · 132 heroes",
    game: "MLBB",
    state: "pending",
    view: "pending",
    percent: 10,
    expires_at: new Date(Date.now() + 51 * 3_600_000).toISOString(),
    reservation_state: "none",
    consented_at: iso(-1),
    created_at: iso(-1),
    figures: {
      percent: 10,
      percent_off: 10,
      now: figures("21000", "20000", "18000"),
      if_approved: {
        ...figures("18900", "18000", "16200"),
        commission_minor: "2700",
      },
      currency: "usdtbsc",
      network: "bsc",
      asset_label: "USDT on BNB Smart Chain (BEP20)",
      consent_text: "I agree",
      preview_hash: "seller-hash",
    },
    ...overrides,
  };
}
