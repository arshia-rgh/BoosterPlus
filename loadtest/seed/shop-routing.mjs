import { createHash } from "node:crypto";
import { gameConfiguration, shopDefinition } from "./definitions.mjs";

// Use the real MLBB-only rule and the simulator's 78 + 8 Indonesian top-up.
// No rule, listing or import from a previous fixture epoch is admissible.
export async function prepareShopRouting(factory) {
  const owner = factory.owner;
  await owner.recent();
  const listing = await owner.call("GET", "/api/v1/admin/shop/automation");
  const supported = listing.rules.filter((rule) => rule.supported);
  if (supported.length > 1 || supported[0]?.version > 0) throw new Error("Use a fresh isolated MLBB rule");
  let game;
  if (supported.length) {
    game = await owner.call("GET", "/api/v1/admin/catalog/games/" + supported[0].game_id);
  } else {
    game = await owner.call("POST", "/api/v1/admin/catalog/games", {
      slug: "mobile-legends",
      configuration: gameConfiguration(),
    });
  }
  if (game.slug !== "mobile-legends" || game.archived || game.paused) throw new Error("Isolated MLBB game unavailable");
  if (!game.published) {
    game = await owner.call("POST", `/api/v1/admin/catalog/games/${game.id}/publish`, {
      revision: game.revision,
      configuration: game.configuration,
    });
  }
  if (!game.current_release) throw new Error("Isolated MLBB catalog has no published release");
  const product = await owner.call("POST", "/api/v1/admin/shop/products", {
    game_id: game.id,
    definition: { ...shopDefinition(), title: "Synthetic Indonesia template" },
  });
  if (product.current_release) throw new Error("Expected a new unpublished routing draft");
  const offerID = "78_8_diamonds";
  const nativeIdentity = ["topup", "mobile_legends_indonesia", offerID];
  const productID = "fzr:" + createHash("sha256").update(JSON.stringify(nativeIdentity)).digest("hex");
  return {
    id: product.id,
    game_id: game.id,
    slug: game.slug,
    connection: "fazercards-production",
    product_id: productID,
    offer_id: offerID,
  };
}
