import type {
  RoutingCatalog,
  RoutingSource,
} from "../../../app/suppliers/routing-api";
export function routingSource(): RoutingSource {
  const field = {
    id: "player_id",
    label: "Player ID",
    kind: "text",
    required: true,
    secret: false,
    transient: false,
    options: [],
  };
  return {
    reference: {
      connection: "nexus-production",
      connection_version: 1,
      import_id: "import-one",
      product_id: "offer-product",
      offer_id: "offer-one",
      link_id: "link-one",
      link_version: 1,
      preference: 0,
      reviewed_fields: [],
      inputs: [],
    },
    name: "86 Diamonds",
    game: "MLBB",
    platform: "Bang Bang",
    description: "Standard diamonds; no bonus.",
    region: {
      global: true,
      regions: [],
      countries: [],
      excluded_countries: [],
      policy_kind: "global",
      policy_countries: [],
    },
    offer: {
      id: "offer-one",
      name: "86 Diamonds",
      cost: "4",
      available: true,
      suggested_delivery: "id",
      fields: [field],
      quantity: { kind: "one", min: "1", max: "1", step: "1" },
      instruction: "Player ID required.",
      code_request: false,
      google_prompt: false,
      game_exit: false,
      review_issues: [],
    },
    changed: false,
    blocked: false,
    issues: [],
  };
}
export function routingCatalog(): RoutingCatalog {
  const source = routingSource();
  return {
    product_id: "product-86",
    version: 4,
    game_id: "game-mlbb",
    title: "86 Diamonds · Global",
    mode: "legacy",
    saved: true,
    identity: {
      game_id: "game-mlbb",
      edition: "Bang Bang",
      benefit: "Diamonds",
      units: "86",
      region: "Global",
      delivery: "id",
      conditions: ["Standard diamonds; no bonus."],
    },
    fields: source.offer.fields,
    sources: [source],
    pricing: { markup_bps: 1500, override_minor: "" },
    catalog_quantity: "1",
    catalog_amount_minor: "460",
    catalog_highest_cost: "4",
    issues: ["fresh_supplier_checks_required"],
  };
}
