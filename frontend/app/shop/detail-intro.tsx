import type { ReactNode } from "react";
import ShopArtwork, { itemAmount, sharedGameArt } from "./artwork";
import { validArtwork } from "../artwork/model";
import { ItemStage, diamondTier } from "../scenes/item-stage";
import { TitleText } from "../ui/title-text";
import { Icon } from "../ui/icon";
import type { PublicProduct } from "./model";
import { PublishedPrice } from "./published-price";
import { ProductNotices } from "./product-notices";
import { productDeliveryLabel } from "./delivery-method";

const countryNames = new Intl.DisplayNames(["en"], {
  type: "region",
  fallback: "none",
});
function countries(values: string[]) {
  return Array.from(new Set(values))
    .map((code) => {
      const name = /^[A-Z]{2}$/.test(code) ? countryNames.of(code) : undefined;
      return name ? `${name} (${code})` : code;
    })
    .join(", ");
}

export function ShopDetailIntro({
  product,
  children,
  buy,
}: {
  product: PublicProduct;
  children?: ReactNode;
  /** Options, details and the step primary, in the buy panel (04 §6.2). */
  buy?: ReactNode;
}) {
  const { definition } = product,
    source = definition.supplier;
  const regions = Array.from(
    new Set(
      definition.variants
        .filter((v) => v.enabled)
        .map((v) => v.region)
        .filter(Boolean),
    ),
  );
  const eligibility = source?.eligibility;
  const supported = [...(eligibility?.countries ?? [])],
    excluded = [...(eligibility?.excluded_countries ?? [])];
  const policyCountries = eligibility?.policy_countries ?? [];
  if (eligibility?.policy_kind === "allow") supported.push(...policyCountries);
  if (eligibility?.policy_kind === "deny") excluded.push(...policyCountries);
  // Existing automatic releases also publish standardized country clauses in the description.
  if (source) {
    for (const sentence of definition.description.split(". ")) {
      const deny = "Not available for accounts in ";
      const allow = "Supported account countries: ";
      const clause = [deny, allow].find((prefix) =>
        sentence.startsWith(prefix),
      );
      if (!clause) continue;
      const codes = sentence
        .slice(clause.length)
        .replace(/\.$/, "")
        .split(", ");
      if (codes.every((code) => /^[A-Z]{2}$/.test(code))) {
        (clause === deny ? excluded : supported).push(...codes);
      }
    }
  }
  const required =
    source?.fields
      .filter((field) => field.required)
      .map((field) => field.label) ?? [];
  const art = (
    <div className="shop-detail-art aperture" data-size="card">
      <ShopArtwork
        source={definition.asset}
        regions={regions}
        alt={definition.asset_alt}
        amountTile={definition.title}
      />
    </div>
  );
  // The tier comes from the title only, with the card's own tests (§9.3).
  const crystals = diamondTier(
    sharedGameArt(definition.asset) || !validArtwork(definition.asset),
    itemAmount(definition.title),
  );
  return (
    <div className="shop-product-intro detail-shop-intro">
      {/* The art in the card aperture (§5.5); shared game art shows the
          amount tile like the list card (§6.7). */}
      {crystals ? (
        // §9.3: shared-art diamond items only, with the scene's own poster.
        <div className="shop-detail-art">
          <ItemStage crystals={crystals} />
        </div>
      ) : (
        art
      )}
      {/* The buy panel holds the h1 (DESIGN §7.4 product detail, 04 §6.2). */}
      <section className="shop-detail-summary" aria-label="Product summary">
        <header className="shop-detail-title">
          {!source && <p className="eyebrow">{definition.category}</p>}
          <h1>
            <TitleText text={definition.title} />
          </h1>
        </header>
        <p className="eyebrow">
          {source?.method === "id" ? "Top-up price" : "Product price"}
        </p>
        <PublishedPrice product={product} detail />
        {/* Delivery time is a fact of the purchase, not a title kicker. */}
        {source && (
          <p className="shop-delivery-fact">
            Delivery: {productDeliveryLabel(definition)}
          </p>
        )}
        {/* A notice is an icon and a word, not colour (§3.5). */}
        <div className="shop-compatibility">
          <strong>
            <Icon name="warning-circle" size="sm" />
            Check your account region
          </strong>
          {regions.map((region) => (
            <p key={region}>{region}</p>
          ))}
          {supported.length > 0 && (
            <p>Supported account countries: {countries(supported)}.</p>
          )}
          {excluded.length > 0 && (
            <p>Not available for accounts in {countries(excluded)}.</p>
          )}
          {!!policyCountries.length &&
            eligibility &&
            !["allow", "deny"].includes(eligibility.policy_kind) && (
              <p>
                {eligibility.policy_kind}: {countries(policyCountries)}.
              </p>
            )}
          {!!eligibility?.regions?.length && !regions.length && (
            <p>{eligibility.regions.join(", ")}</p>
          )}
          {!regions.length &&
            !supported.length &&
            !excluded.length &&
            !eligibility?.regions?.length &&
            !eligibility?.policy_countries?.length && (
              <p>
                Check the published options and delivery terms for
                compatibility.
              </p>
            )}
        </div>
        <ProductNotices notices={product.notices} />
        {required.length > 0 && (
          <p className="shop-recipient-note">
            <strong>Required for delivery</strong>
            <br />
            {required.join(" · ")}
          </p>
        )}
        {source?.testing && (
          <p className="supplier-badge">Sandbox product · simulated delivery</p>
        )}
        {source && (
          <p className="shop-payment-note">
            {source.method === "code"
              ? "Code delivery"
              : source.method === "id"
                ? "Top-up delivery"
                : "Account delivery"}{" "}
            starts after verified payment and complete delivery details.
          </p>
        )}
        {children}
        {buy}
      </section>
      <div className="shop-product-description">
        <h2>About this product</h2>
        <p>{definition.description}</p>
        {!source && (
          <p>Manual delivery by PLAYORA staff after verified payment.</p>
        )}
      </div>
    </div>
  );
}
