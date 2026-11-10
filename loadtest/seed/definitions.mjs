// Synthetic definitions derived from integration/catalog_test.go,
// shop_catalog_test.go, fulfillment_test.go and resale_test.go. Every record is
// created through the normal application API in a disposable namespace.
export const fixtureText =
  "Synthetic isolated load-test terms. No real game account, payment, delivery or commercial offer exists.";
export const artwork = "/catalog-assets/game-mlbb-1536.jpg";
export function gameConfiguration() {
  return {
    schema_version: 1,
    name: "Load-test synthetic game",
    description: fixtureText,
    asset: artwork,
    asset_alt: "Synthetic load-test fixture",
    reviewed: true,
    references: [],
    faqs: [],
    services: [
      {
        key: "boost",
        name: "Synthetic boost",
        evaluator: "manual-review-v1",
        fields: [
          {
            key: "mode",
            label: "Mode",
            type: "select",
            stage: "estimate",
            required: true,
            options: [
              { key: "solo", label: "Solo" },
              { key: "duo", label: "Duo" },
            ],
          },
          { key: "note", label: "Ordinary instructions", type: "short_text", stage: "order", max_length: 100 },
          {
            key: "player",
            label: "Synthetic player identifier",
            type: "short_text",
            stage: "fulfillment",
            required: true,
            min_length: 1,
            max_length: 80,
          },
        ],
        rules: [],
        fulfillment: {
          mode: "selection",
          field: "mode",
          account_value: "solo",
          together_value: "duo",
          secret_hours: 72,
          share_fields: ["mode", "player"],
        },
        delivery: {
          calendar: {
            zone: "UTC",
            windows: Array.from({ length: 7 }, (_, weekday) => ({ weekday, start: "00:00", end: "24:00" })),
            closures: [],
          },
          rules: ["account", "together"].map((mode) => ({
            key: `synthetic_${mode}`,
            mode,
            min_minutes: 30,
            max_minutes: 60,
            wait_min_minutes: 0,
            wait_max_minutes: 0,
            workload_minutes: 0,
          })),
        },
      },
    ],
    packages: [
      {
        key: "pack",
        name: "Synthetic package",
        service: "boost",
        variants: [
          {
            key: "basic",
            name: "Synthetic variant",
            currency: "USD",
            amount_minor: "1234",
            capacity: 1000000,
            delivery_min_hours: 1,
            delivery_max_hours: 24,
            required_fields: ["mode", "note"],
            preset_answers: {},
          },
        ],
      },
    ],
    intake: {
      name: "Synthetic ownership intake",
      fields: [
        { key: "region", label: "Account region", type: "short_text", stage: "order", required: true, max_length: 80 },
      ],
      rules: [],
    },
    review_policy: { content: fixtureText, fields: [], rules: [] },
    discovery: {
      capabilities: ["boost", "accounts", "shop", "news"].map((service) => ({
        service,
        state: "active",
        description: fixtureText,
        reason: "",
      })),
      promotions: [],
    },
  };
}
export function shopDefinition() {
  return {
    title: "Synthetic fixture item",
    description: fixtureText,
    category: "Fixture",
    asset: artwork,
    asset_alt: "Synthetic fixture item",
    asset_source: "Repository fixture artwork",
    reviewed: true,
    variants: [
      {
        key: "fixture",
        label: "Test variant",
        region: "Test region",
        platform: "Test platform",
        server: "Test server",
        currency: "USD",
        unit_amount_minor: "1234",
        min_quantity: 1,
        max_quantity: 2,
        enabled: true,
      },
    ],
    recipient: [
      {
        key: "player_id",
        label: "Synthetic player identifier",
        help: "Synthetic delivery only.",
        required: true,
        max_length: 80,
      },
    ],
    policy: {
      delivery_min_hours: 1,
      delivery_max_hours: 24,
      reservation_minutes: 30,
      evidence_required: true,
      delivery_terms: fixtureText,
      cancellation_terms: fixtureText,
      refund_terms: fixtureText,
      fees: fixtureText,
    },
  };
}
export function paymentPolicy() {
  return {
    method: "wallet",
    label: "Isolated simulated payment terms",
    text: fixtureText,
    currencies: ["USD"],
    routes: [{ code: "usdttrc20", label: "Synthetic USDT Tron", network: "trx" }],
    fee_mode: "merchant",
    rate_mode: "fixed",
    window_minutes: 60,
    remedies: {
      cancellation: fixtureText,
      partial_work: fixtureText,
      no_show: fixtureText,
      missed_target: fixtureText,
      refund_basis: fixtureText,
      refund_fees: fixtureText,
      dispute_hours: 168,
      appeal_hours: 48,
      max_appeals: 1,
    },
  };
}
export function sellerTerms() {
  return {
    model: "consignment",
    currency: "usd",
    network: "wallet",
    amount: "10.570000",
    proceeds_basis: fixtureText,
    fees: fixtureText,
    transfer_requirements: fixtureText,
    dispute_terms: fixtureText,
    withdrawal_terms: fixtureText,
    payout_delay_hours: 0,
    payout_deadline_hours: 48,
    commission: {
      version: "account_commission_v1",
      base_minor: "1175",
      fee_minor: "118",
      net_minor: "1057",
      rate: "1",
      rate_source: "Synthetic fixture quote",
      quoted_at: new Date().toISOString(),
      net_amount: "10.570000",
    },
  };
}
export function accountProduct(cover) {
  return {
    title: "Synthetic reviewed account",
    description: fixtureText,
    region: "Synthetic region",
    rank: "Synthetic rank",
    currency: "USD",
    amount_minor: "1234",
    sale_terms: fixtureText,
    transfer_requirements: fixtureText,
    dispute_terms: fixtureText,
    acknowledgement_terms: fixtureText,
    attributes: [],
    media_ids: [cover],
    cover_media_id: cover,
    dispute_hours: 168,
    delivery_min_hours: 1,
    delivery_max_hours: 24,
    commission: { version: "account_commission_v1", base_minor: "1175", fee_minor: "59", total_minor: "1234" },
  };
}
export function articleDefinition(suffix) {
  return {
    title: "Synthetic load-test news",
    slug: `loadtest-news-${suffix}`,
    summary: fixtureText,
    author: "Load-test fixture",
    source: "Synthetic isolated fixture",
    source_url: "",
    game_version: "fixture",
    asset: artwork,
    asset_alt: "Synthetic article",
    asset_source: "Repository fixture artwork",
    kind: "guide",
    reviewed: true,
    blocks: [{ kind: "paragraph", text: fixtureText }],
  };
}
