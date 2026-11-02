import type { ReactNode } from "react";
import ShopArtwork from "./artwork";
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
}: {
  product: PublicProduct;
  children?: ReactNode;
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
  return (
    <div className="shop-product-intro detail-shop-intro">
      <header className="shop-detail-title">
        <p className="eyebrow">
          {source ? productDeliveryLabel(definition) : definition.category}
        </p>
        <h1>{definition.title}</h1>
      </header>
      <ShopArtwork
        source={definition.asset}
        regions={regions}
        alt={definition.asset_alt}
      />
      <section className="shop-detail-summary" aria-label="Product summary">
        <p className="eyebrow">
          {source?.method === "id" ? "Top-up price" : "Product price"}
        </p>
        <PublishedPrice product={product} detail />
        <div className="shop-compatibility">
          <strong>Check your account region</strong>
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
