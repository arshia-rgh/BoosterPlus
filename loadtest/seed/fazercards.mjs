import { randomUUID, createHash } from "node:crypto";
import { shopDefinition } from "./definitions.mjs";

// A single isolated account/offer is reviewed and published through the staff UI's APIs.
// All fixture buyers can quote this non-stock top-up; each order and buyer remain distinct.
export async function publishFazerTopup(factory, poll) {
  const owner = factory.owner,
    game = factory.catalog.games[0],
    connection = "fazercards-production";
  const sku =
    "fzr:" +
    createHash("sha256")
      .update(JSON.stringify(["topup", "loadtest-topups", "synthetic-86"]))
      .digest("hex");
  await owner.recent();
  const getConnection = async () =>
    (await owner.call("GET", "/api/v1/admin/shop/suppliers")).items.find((c) => c.id === connection);
  let c = await getConnection();
  if (!c?.configured || !c.purchase_allowed)
    throw new Error("Dedicated FazerCards stub and isolated top-up capability required");
  const task = await owner.call("POST", `/api/v1/admin/shop/suppliers/${connection}/imports`, {
    request_id: randomUUID(),
  });
  await poll(
    () => owner.call("GET", `/api/v1/admin/shop/supplier-imports/${task.id}`),
    (v) => v.state === "complete",
    "FazerCards simulator catalog import",
  );
  const lib = await owner.call(
    "GET",
    `/api/v1/admin/shop/suppliers/${connection}/library?q=${encodeURIComponent(sku)}`,
  );
  const source = lib.items.find((p) => p.id === sku);
  if (!source?.offers.some((o) => o.id === "synthetic-86")) throw new Error("Exact native top-up offering missing");
  c = await getConnection();
  if (!c.purchases_enabled)
    c = await owner.call("POST", `/api/v1/admin/shop/suppliers/${connection}/purchasing`, {
      version: c.version,
      enabled: true,
    });
  if (!c.purchases_enabled || c.current_import !== task.id)
    throw new Error("Isolated FazerCards authority not current");
  let product = await owner.call("POST", "/api/v1/admin/shop/products", {
    game_id: game.id,
    definition: { ...shopDefinition(), title: "Synthetic native top-up" },
  });
  const id = product.id,
    base = `/api/v1/admin/shop/products/${id}`;
  const fields = [
    { id: "player_id", label: "Player ID", kind: "text", required: true, secret: false, transient: false, options: [] },
  ];
  const routed = await owner.call("POST", base + "/routing", {
    version: product.version,
    identity: {
      game_id: game.id,
      edition: "Synthetic top-up",
      benefit: "diamonds",
      units: "86",
      region: "Global",
      delivery: "id",
      conditions: [],
    },
    fields,
    sources: [
      {
        connection,
        connection_version: c.version,
        import_id: task.id,
        product_id: sku,
        offer_id: "synthetic-86",
        link_id: "",
        link_version: 0,
        preference: 0,
        reviewed_fields: fields,
        inputs: [{ field_id: "player_id", provider_field_id: "player_id" }],
      },
    ],
    pricing: { markup_bps: 1500, override_minor: "" },
  });
  if (!routed.saved || routed.sources.length !== 1 || routed.sources[0].reference.connection !== connection)
    throw new Error("Expected one reviewed FazerCards source");
  product = await owner.call("POST", base + "/routing/adopt", { binding_id: id, version: routed.version });
  product = await owner.call("POST", base + "/draft", {
    version: product.version,
    definition: { ...product.draft, reviewed: true },
  });
  product = await owner.call("POST", base + "/publish", { version: product.version });
  if (!product.current_release) throw new Error("Synthetic top-up publication missing");
  return {
    id,
    game: game.slug,
    release_id: product.current_release,
    connection,
    supplier_product_id: sku,
    supplier_offer_id: "synthetic-86",
    import_id: task.id,
    variant: "supplier",
    recipient: { player_id: "synthetic-player" },
    amount: "230",
    cost: "2",
  };
}
