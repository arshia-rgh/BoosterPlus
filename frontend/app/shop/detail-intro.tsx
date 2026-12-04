import { useI18n } from "../i18n/provider";
import type { ReactNode } from "react";
import ShopArtwork from "./artwork";
import { TitleText } from "../ui/title-text";
import { Icon } from "../ui/icon";
import type { PublicProduct } from "./model";
import { PublishedPrice } from "./published-price";
import { ProductNotices } from "./product-notices";
import { productDeliveryLabel } from "./delivery-method";
import type { Locale } from "../i18n/locale";

function countries(values: string[], locale: Locale) {
  const countryNames = new Intl.DisplayNames([locale], {
    type: "region",
    fallback: "none",
  });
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
  const { t, locale } = useI18n("shop");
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
  return (
    <div className="shop-product-intro detail-shop-intro">
      {/* R-068: no 3D scene and no inspect controls. The art in the card
          aperture (§5.5): the item's own art, or its asset-2 picture, or
          the typed amount (shop/artwork.tsx). */}
      {art}
      {/* The buy panel holds the h1 (DESIGN §7.4 product detail, 04 §6.2). */}
      <section
        className="shop-detail-summary"
        aria-label={t("detailIntro.productSummary", {
          defaultValue: "Product summary",
        })}
      >
        <header className="shop-detail-title">
          {!source && <p className="eyebrow">{definition.category}</p>}
          <h1>
            <TitleText text={definition.title} />
          </h1>
        </header>
        <p className="eyebrow">
          {source?.method === "id"
            ? t("detailIntro.topUpPrice", { defaultValue: "Top-up price" })
            : t("detailIntro.productPrice", { defaultValue: "Product price" })}
        </p>
        <PublishedPrice product={product} detail />
        {/* Delivery time is a fact of the purchase, not a title kicker. */}
        {source && (
          <p className="shop-delivery-fact">
            {t("detailIntro.deliveryFact", {
              defaultValue: "Delivery: {{delivery}}",
              delivery: productDeliveryLabel(definition, t, locale),
            })}
          </p>
        )}
        {/* A notice is an icon and a word, not colour (§3.5). */}
        <div className="shop-compatibility">
          <strong>
            <Icon name="warning-circle" size="sm" />
            {t("detailIntro.checkYourAccountRegion", {
              defaultValue: "Check your account region",
            })}
          </strong>
          {regions.map((region) => (
            <p key={region}>{region}</p>
          ))}
          {supported.length > 0 && (
            <p>
              {t("detailIntro.supportedCountries", {
                defaultValue: "Supported account countries: {{countries}}.",
                countries: countries(supported, locale),
              })}
            </p>
          )}
          {excluded.length > 0 && (
            <p>
              {t("detailIntro.excludedCountries", {
                defaultValue: "Not available for accounts in {{countries}}.",
                countries: countries(excluded, locale),
              })}
            </p>
          )}
          {!!policyCountries.length &&
            eligibility &&
            !["allow", "deny"].includes(eligibility.policy_kind) && (
              <p>
                {eligibility.policy_kind}: {countries(policyCountries, locale)}.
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
                {t("detailIntro.checkThePublishedOptionsAndDeliveryTerms", {
                  defaultValue:
                    "Check the published options and delivery terms for compatibility.",
                })}
              </p>
            )}
        </div>
        <ProductNotices notices={product.notices} />
        {required.length > 0 && (
          <p className="shop-recipient-note">
            <strong>
              {t("detailIntro.requiredForDelivery", {
                defaultValue: "Required for delivery",
              })}
            </strong>
            <br />
            {required.join(" · ")}
          </p>
        )}
        {source?.testing && (
          <p className="supplier-badge">
            {t("detailIntro.sandboxProductSimulatedDelivery", {
              defaultValue: "Sandbox product · simulated delivery",
            })}
          </p>
        )}
        {source && (
          <p className="shop-payment-note">
            {source.method === "code"
              ? t("detailIntro.codeDeliveryStarts", {
                  defaultValue:
                    "Code delivery starts after verified payment and complete delivery details.",
                })
              : source.method === "id"
                ? t("detailIntro.topUpDeliveryStarts", {
                    defaultValue:
                      "Top-up delivery starts after verified payment and complete delivery details.",
                  })
                : t("detailIntro.accountDeliveryStarts", {
                    defaultValue:
                      "Account delivery starts after verified payment and complete delivery details.",
                  })}
          </p>
        )}
        {children}
        {buy}
      </section>
      <div className="shop-product-description">
        <h2>
          {t("detailIntro.aboutThisProduct", {
            defaultValue: "About this product",
          })}
        </h2>
        <p>{definition.description}</p>
        {!source && (
          <p>
            {t("detailIntro.manualDeliveryByPLAYORAStaffAfterVerified", {
              defaultValue:
                "Manual delivery by PLAYORA staff after verified payment.",
            })}
          </p>
        )}
      </div>
    </div>
  );
}
