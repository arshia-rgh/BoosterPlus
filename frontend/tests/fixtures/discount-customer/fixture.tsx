// Same stylesheet order as the app roots: tokens.css declares the cascade
// layer order, so it loads before any component stylesheet.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// Every app root loads the site chrome, which holds the global icon sizes.
import "../../../app/ui/site-chrome.css";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { BoostingPage, PackagePage } from "../../../app/catalog/public";
import PriceEstimate from "../../../app/catalog/price-estimate";
import { couponOutcome } from "../../../app/catalog/dynamic-form";
import { GameShop } from "../../../app/shop/public";
import {
  AccountPrice,
  AccountCard,
  ProductTerms,
} from "../../../app/resale/account-presentation";
import { Agreement } from "../../../app/orders/parts";
import Checkout from "../../../app/payments/checkout";
import OrderList from "../../../app/orders/list";
import SellerDiscount from "../../../app/submissions/seller-discount";
import { DiscountedPrice, PriceLines } from "../../../app/ui/price";
import { PriceRange } from "../../../app/ui/price-range";
import { detailSchema } from "../../../app/orders/model";
import { emptyConfiguration, type Release } from "../../../app/catalog/model";
import type { Estimate } from "../../../app/catalog/model";
import type { PublicListing } from "../../../app/resale/model";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/workspace.css";
import "../../../app/experience/experience.css";

const sale = (percent: number, off: string, ends?: string) => ({
  percent_off: percent,
  amount_off_minor: off,
  token: `d:00000000-0000-4000-8000-00000000000${String(percent % 10)}:1`,
  ...(ends ? { ends_at: ends } : {}),
});
const config = emptyConfiguration("Mobile Legends");
const variant = (
  key: string,
  name: string,
  amount: string,
  min: number,
  max: number,
) => ({
  key,
  name,
  currency: "USD",
  amount_minor: amount,
  delivery_min_hours: min,
  delivery_max_hours: max,
  required_fields: [],
  preset_answers: {},
});
export const release = {
  id: "release",
  game_id: "game",
  slug: "mobile-legends",
  version: 1,
  paused: false,
  created_at: "2026-10-22T00:00:00Z",
  configuration: {
    ...config,
    asset: "/catalog-assets/game-mlbb-1536.jpg",
    reviewed: true,
    discovery: {
      capabilities: ["boost", "accounts", "shop", "news"].map((service) => ({
        service,
        state: "active",
        description: "",
        reason: "",
      })),
    },
    services: [
      {
        key: "rank_boost",
        name: "Rank boost",
        description:
          "Pick your current and target rank, heroes and delivery speed.",
        evaluator: "pricing-v1",
        fields: [],
        rules: [],
        pricing: {
          currency: "USD",
          base_minor: "1000",
          minimum_minor: "100",
          maximum_minor: "100000",
          rules: [],
          cases: [],
        },
      },
    ],
    packages: [
      {
        key: "mythic",
        name: "Mythic Placement",
        description: "Five placement matches played by a vetted booster.",
        service: "rank_boost",
        asset: "/catalog-assets/mlbb-mythic-climb.webp",
        variants: [
          variant("solo", "Solo queue · 5 matches", "4500", 24, 48),
          variant("duo", "Play together · 5 matches", "8000", 24, 72),
        ],
      },
      {
        key: "pass",
        name: "Star Pass Rush",
        asset: "/catalog-assets/mlbb-legend-climb.webp",
        description: "Complete the season pass objectives.",
        service: "rank_boost",
        variants: [variant("standard", "Standard", "1800", 12, 24)],
      },
    ],
  },
  prices: {
    "mythic/solo": {
      currency: "USD",
      amount_minor: "4050",
      original_minor: "4500",
      discount: sale(10, "450", "2026-10-31T23:59:00Z"),
    },
    "mythic/duo": {
      currency: "USD",
      amount_minor: "7200",
      original_minor: "8000",
      discount: sale(10, "800", "2026-10-31T23:59:00Z"),
    },
    "pass/standard": { currency: "USD", amount_minor: "1800" },
  },
  service_sales: { rank_boost: { percent_off: 15 } },
} as unknown as Release;

const mixedPackage = release.configuration.packages[0];
if (!mixedPackage) throw new Error("Missing synthetic package");
const mixedRelease: Release = {
  ...release,
  configuration: {
    ...release.configuration,
    packages: [
      ...release.configuration.packages,
      {
        ...mixedPackage,
        key: "mixed",
        name: "Mixed option discounts",
        asset: "/catalog-assets/mlbb-honor-climb.webp",
        variants: [
          variant("first", "First option", "1000", 24, 48),
          variant("second", "Second option", "2000", 24, 48),
        ],
      },
    ],
  },
  prices: {
    ...release.prices,
    "mixed/first": {
      currency: "USD",
      amount_minor: "900",
      original_minor: "1000",
      discount: sale(10, "100"),
    },
    "mixed/second": {
      currency: "USD",
      amount_minor: "800",
      original_minor: "2000",
      discount: sale(60, "1200"),
    },
  },
};

const estimate = {
  release_id: "release",
  version: 1,
  evaluator: "pricing-v1",
  expires_at: "2099-01-01T00:00:00Z",
  outcome: "estimated",
  currency: "USD",
  amount_minor: "6375",
  original_minor: "7500",
  sale: sale(15, "1125"),
  answers: {},
  lines: [
    { key: "base", label: "Epic → Legend (3 tiers)", amount_minor: "5500" },
    { key: "heroes", label: "Hero count: 2", amount_minor: "1000" },
    { key: "delivery", label: "Delivery in 48 hours", amount_minor: "1000" },
    { key: "discount", label: "Discount (15%)", amount_minor: "-1125" },
  ],
  issues: [],
} as unknown as Estimate;

const couponEstimate = {
  ...estimate,
  amount_minor: "6000",
  original_minor: undefined,
  sale: undefined,
  coupon_outcome: "applied",
  discount: {
    coupon_id: "coupon",
    version: 1,
    code: "CLIMB20",
    amount_minor: "1500",
    indicative: true,
  },
  lines: [
    { key: "base", label: "Epic → Legend (3 tiers)", amount_minor: "5500" },
    { key: "heroes", label: "Hero count: 2", amount_minor: "1000" },
    { key: "delivery", label: "Delivery in 48 hours", amount_minor: "1000" },
    { key: "coupon", label: "Coupon CLIMB20", amount_minor: "-1500" },
  ],
} as unknown as Estimate;

export const listing = {
  id: "00000000-0000-4000-8000-0000000000aa",
  release_id: "00000000-0000-4000-8000-0000000000ab",
  game: "Mobile Legends",
  slug: "mobile-legends",
  state: "published",
  product: {
    commission: {
      version: "account_commission_v1",
      base_minor: "20000",
      fee_minor: "1000",
      total_minor: "21000",
    },
    title: "Mythical Glory · 132 heroes",
    description: "Long-held account with every season’s rewards.",
    region: "SEA",
    rank: "Mythical Glory",
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: "21000",
    sale_terms: "Ownership transfers after verified payment.",
    transfer_requirements: "Change the email and password at handover.",
    dispute_terms: "Report problems within seven days.",
    acknowledgement_terms: "Confirm access once you have tested it.",
    dispute_hours: 168,
    delivery_min_hours: 1,
    delivery_max_hours: 24,
  },
  price: {
    currency: "USD",
    amount_minor: "18900",
    original_minor: "21000",
    discount: sale(10, "2100"),
  },
  price_breakdown: {
    base_minor: "20000",
    fee_minor: "1000",
    total_minor: "18900",
    discount_minor: "2000",
    discounted_base_minor: "18000",
    discounted_fee_minor: "900",
    original_total_minor: "21000",
    saving_minor: "2100",
  },
  images: ["/catalog-assets/game-mlbb-640.jpg"],
} as unknown as PublicListing;

const contract = {
  quote_id: "",
  revision: 1,
  currency: "USD",
  subtotal_minor: "7500",
  amount_minor: "6375",
  price_adjustment: {
    percent_off: 15,
    original_minor: "7500",
    amount_off_minor: "1125",
  },
  lines: [
    { key: "scope", label: "Epic → Legend (3 tiers)", amount_minor: "7500" },
    { key: "discount", label: "Discount (15%)", amount_minor: "-1125" },
  ],
  scope: "Mobile Legends rank boost, Epic to Legend",
  reason: "Reviewed request",
  delivery_min_hours: 24,
  delivery_max_hours: 48,
  delivery_basis: "payment_and_access_v1",
  expires_at: "2099-01-01T00:00:00Z",
  terms_version: "fixture",
};
const detail = detailSchema.parse({
  order: {
    id: "fixture-checkout",
    version: 1,
    kind: "custom",
    state: "awaiting_payment",
    slug: "mobile-legends",
    service: "rank_boost",
    package: "",
    variant: "",
    game_name: "Mobile Legends",
    created_at: "2026-10-14T00:00:00Z",
    updated_at: "2026-10-14T00:00:00Z",
  },
  offer: { ...release, prices: undefined, service_sales: undefined },
  answers: {},
  estimate,
  coupon_code: "",
  contract: { id: "contract", payment_state: "unissued", data: contract },
});

function Page() {
  const view = new URLSearchParams(location.search).get("view") ?? "boost";
  return (
    <main
      className="customer-workspace"
      style={{ maxWidth: "72rem", margin: "1.5rem auto", padding: "0 1rem" }}
    >
      {view !== "agreement" && (
        <h1 style={{ overflowWrap: "anywhere" }}>Discount review: {view}</h1>
      )}
      {view === "boost" && (
        <>
          <BoostingPage />
          <section aria-label="Estimate summary" style={{ maxWidth: "28rem" }}>
            <PriceEstimate estimate={estimate} state="ready" />
          </section>
        </>
      )}
      {view === "cards" && (
        <div className="experience browse-experience">
          <BoostingPage />
          <h2>Accounts</h2>
          <div className="account-card-grid">
            <AccountCard listing={listing} />
            <AccountCard
              listing={{
                ...listing,
                id: "fallback",
                images: [],
                product: {
                  ...listing.product,
                  title:
                    "Long collection title with a missing image and saved discount",
                },
              }}
            />
          </div>
        </div>
      )}
      {view === "orders" && (
        <>
          <h2>Accepted orders</h2>
          <OrderList />
        </>
      )}
      {view === "coupon" && (
        <section aria-label="Coupon outcome" style={{ maxWidth: "28rem" }}>
          <h2>Rank boost estimate</h2>
          <PriceEstimate estimate={couponEstimate} state="ready" />
          <p role="status">{couponOutcome(couponEstimate, "CLIMB20", 15)}</p>
          <p role="status">
            {couponOutcome(
              { ...estimate, coupon_outcome: "discount_better" },
              "CLIMB5",
              15,
            )}
          </p>
        </section>
      )}
      {view === "quote" && (
        <>
          <h2>Your quote</h2>
          <Agreement data={contract} />
        </>
      )}
      {view === "account" && (
        <>
          <section
            style={{ maxWidth: "22rem" }}
            aria-label="Account card price"
          >
            <AccountPrice listing={listing} />
          </section>
          <h2>Account details</h2>
          <ProductTerms listing={listing} gallery={<p>No photos yet.</p>} />
        </>
      )}
      {view === "agreement" && (
        <>
          <h1>Complete your payment</h1>
          <Agreement data={detail.contract?.data ?? contract} accepted />
          <Checkout detail={detail} admin={false} changed={() => {}} />
        </>
      )}
      {view === "seller" && (
        <>
          <h2>Account sale</h2>
          <SellerDiscount id="submission" />
        </>
      )}
      {view === "tiny" && (
        <section className="catalog-section" aria-label="Small savings">
          <h2>Exact small savings</h2>
          <DiscountedPrice
            price={{
              currency: "USD",
              amount_minor: "100",
              original_minor: "101",
              discount: sale(0, "1"),
            }}
            showSaving
          />
          <PriceRange
            prices={[
              {
                currency: "USD",
                amount_minor: "100",
                original_minor: "101",
                discount: sale(0, "1"),
              },
              {
                currency: "USD",
                amount_minor: "999",
                original_minor: "1000",
                discount: sale(0, "1"),
              },
            ]}
          />
          <PriceLines
            currency="USD"
            lines={[{ key: "discount", label: "Discount", amount_minor: "-1" }]}
            totalLabel="Agreed price"
            total="100"
            struck="101"
            percent={0}
          />
        </section>
      )}
    </main>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <RouterProvider
    router={createBrowserRouter([
      {
        path: "/games/:slug/packages/:pack",
        loader: () =>
          sessionStorage.getItem("package-sale-ended") === "yes"
            ? { ...release, prices: undefined }
            : release,
        element: (
          <main
            className="customer-workspace"
            style={{
              maxWidth: "72rem",
              margin: "1.5rem auto",
              padding: "0 1rem",
            }}
          >
            <h1>Package</h1>
            <PackagePage />
          </main>
        ),
      },
      {
        path: "/games/:slug/shop",
        loader: () => release,
        element: (
          <main
            className="experience browse-experience"
            style={{
              maxWidth: "72rem",
              margin: "1.5rem auto",
              padding: "0 1rem",
            }}
          >
            <h1>Shop</h1>
            <GameShop />
          </main>
        ),
      },
      {
        path: "/games/:slug/shop/:id",
        loader: () => release,
        element: (
          <main
            className="customer-workspace"
            style={{
              maxWidth: "72rem",
              margin: "1.5rem auto",
              padding: "0 1rem",
            }}
          >
            <h1>Shop product</h1>
            <GameShop detail />
          </main>
        ),
      },
      {
        // BoostingPage reads its release from the route (card #560).
        path: "*",
        loader: ({ request }) =>
          new URL(request.url).searchParams.get("view") === "cards"
            ? mixedRelease
            : release,
        element: <Page />,
      },
    ])}
  />,
);
