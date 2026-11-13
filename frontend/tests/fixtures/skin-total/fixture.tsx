// Mirror root.tsx: the token layer loads first and declares the cascade
// layer order that every other stylesheet relies on (DESIGN.md §13).
import "../../../app/ui/tokens.css";
// Synthetic public Total skins states. No backend, account data or external request.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import {
  AccountCard,
  ProductTerms,
} from "../../../app/resale/account-presentation";
import IntakeEditor from "../../../app/catalog/intake-editor";
import {
  configurationSchema,
  emptyConfiguration,
} from "../../../app/catalog/model";
import type { Product, PublicListing } from "../../../app/resale/model";
import configuration from "../account-skins/configuration.json";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/styles.css";
// The root layout's SiteFooter brings the shared icon and chrome rules.
import "../../../app/ui/site-chrome.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/workspace.css";

const named = {
  groups: [
    { category: "Collector", count: "2", names: ["Aldous", "Yu Zhong"] },
    { category: "Epic", count: "1", names: ["Ling"] },
  ],
};
const empty = { groups: [] };
const scenes: Record<string, Partial<Product>> = {
  total_groups: { skin_count: 412, skin_collection: named },
  total_only: { skin_count: 412 },
  total_empty: { skin_count: 412, skin_collection: empty },
  groups_only: { skin_collection: named },
  zero_empty: { skin_count: 0, skin_collection: empty },
  empty_only: { skin_collection: empty },
  zero_only: { skin_count: 0 },
  unknown: {},
  long: { skin_count: 10000, skin_collection: named },
};
const params = new URLSearchParams(location.search);
const scene = scenes[params.get("scene") ?? ""] ?? {};
const listing: PublicListing = {
  id: "account",
  release_id: "release",
  game: "Mobile Legends",
  slug: "mobile-legends",
  state: "published",
  images: [],
  product: {
    title: "Mythic account with a collector roster",
    description: "Synthetic account description for layout review only.",
    region: "Europe",
    rank: "Mythic",
    hero_count: 125,
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: "10500",
    sale_terms: "Synthetic buyer sale terms for layout review only.",
    transfer_requirements: "Synthetic transfer terms for layout review only.",
    dispute_terms: "Synthetic dispute terms for layout review only.",
    acknowledgement_terms: "Synthetic acknowledgement for layout review only.",
    dispute_hours: 168,
    delivery_min_hours: 1,
    delivery_max_hours: 24,
    ...scene,
  },
};
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
function Intake() {
  const [config, setConfig] = useState(
    configurationSchema.parse({
      ...emptyConfiguration("Mobile Legends"),
      ...configuration,
    }),
  );
  return (
    <IntakeEditor
      config={config}
      change={(intake) => {
        setConfig({ ...config, intake });
      }}
    />
  );
}
createRoot(root).render(
  <MemoryRouter>
    <main className="page" style={{ maxWidth: 1280, margin: "auto" }}>
      <h1>Total skins</h1>
      {params.get("view") === "intake" ? (
        <Intake />
      ) : (
        <>
          <div style={{ maxWidth: 420, marginBottom: "2rem" }}>
            <AccountCard listing={listing} />
          </div>
          <ProductTerms listing={listing} accepted={params.has("accepted")} />
        </>
      )}
    </main>
  </MemoryRouter>,
);
