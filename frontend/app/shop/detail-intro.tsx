import { useI18n } from "../i18n/provider";
import type { ReactNode } from "react";
import { ShopItemArt } from "./artwork";
import { TitleText } from "../ui/title-text";
import { Note } from "../ui/note";
import type { PublicProduct } from "./model";
import { PublishedPrice } from "./published-price";
import { ProductNotices } from "./product-notices";
import { productDeliveryLabel } from "./delivery-method";
import type { Locale } from "../i18n/locale";
import { Disclosure } from "../ui/primitives/disclosure";
import { ShopTerms } from "./shop-terms";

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

function enabledRegions(product: PublicProduct) {
  return Array.from(
    new Set(
      product.definition.variants
        .filter((v) => v.enabled)
        .map((v) => v.region)
        .filter(Boolean),
    ),
  );
}

/**
 * Canvas ShopProduct: the item's picture and "About this product" beside
 * the title, price, steps and the step's card. Phones and tablets stack the
 * picture first, as the boards draw them; the title stays first in the
 * document (heading order).
 */
export function ShopDetailIntro({
  product,
  crumbs,
  before,
  waiting = false,
  children,
}: {
  product: PublicProduct;
  crumbs: ReactNode;
  /** Above the steps: a load problem, a saved request (#858). */
  before?: ReactNode;
  /** Keeps the steps and their entries mounted, but not shown. */
  waiting?: boolean;
  /** The steps and the current step's card. */
  children?: ReactNode;
}) {
  const { t, locale } = useI18n("shop");
  const { definition } = product,
    source = definition.supplier;
  return (
    <div className="shop-pd">
      <div className="shop-pd-main">
        {crumbs}
        <h1 className="game-h1 shop-pd-title">
          <bdi>
            <TitleText text={definition.title} />
          </bdi>
        </h1>
        <div className="shop-pd-price">
          <PublishedPrice product={product} detail />
          <span className="game-subtle">
            {t("detailIntro.priceKindDelivery", {
              defaultValue: "{{kind}} · Delivery: {{delivery}}",
              kind:
                source?.method === "id"
                  ? t("detailIntro.topUpPrice", {
                      defaultValue: "Top-up price",
                    })
                  : t("detailIntro.productPrice", {
                      defaultValue: "Product price",
                    }),
              delivery: productDeliveryLabel(definition, t, locale),
            })}
          </span>
          {source?.testing && (
            <span className="game-pill" data-tone="paused">
              {t("detailIntro.sandboxProductSimulatedDelivery", {
                defaultValue: "Sandbox product · simulated delivery",
              })}
            </span>
          )}
        </div>
        {before}
        {children && (
          <div className="shop-order-form" hidden={waiting}>
            {children}
          </div>
        )}
      </div>
      <div className="shop-pd-media">
        <div className="shop-pd-art">
          <ShopItemArt
            title={definition.title}
            source={definition.asset}
            alt={definition.asset_alt}
            placement="content"
            priority
          />
        </div>
        <section className="shop-pd-about" aria-labelledby="shop-pd-about">
          <h2 id="shop-pd-about" className="game-h3">
            {t("detailIntro.aboutThisProduct", {
              defaultValue: "About this product",
            })}
          </h2>
          <p className="game-muted" dir="auto">
            {definition.description}
          </p>
          <p className="game-muted">
            {!source
              ? t("detailIntro.manualDeliveryByPLAYORAStaffAfterVerified", {
                  defaultValue:
                    "Manual delivery by PLAYORA staff after verified payment.",
                })
              : source.method === "code"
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
          {/* Owner, 21 Dec 2026 (#561 Q3): the terms, readable before choosing. */}
          <Disclosure
            className="shop-pd-terms"
            summary={t("detailIntro.deliveryAndRefundTerms", {
              defaultValue: "Delivery and refund terms",
            })}
          >
            <ShopTerms policy={definition.policy} />
          </Disclosure>
        </section>
      </div>
    </div>
  );
}

/**
 * The delivery step's region note (canvas: "Check your account region.
 * This pack works only in [Region]."), with the published country limits
 * and the server's account restrictions under it.
 */
export function ShopRegionNote({
  product,
  region,
}: {
  product: PublicProduct;
  /** The chosen pack's region; without one, every enabled pack's. */
  region?: string | undefined;
}) {
  const { t, locale } = useI18n("shop");
  const { definition } = product,
    source = definition.supplier;
  const regions = enabledRegions(product);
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
  const named = region
    ? [region]
    : regions.length
      ? regions
      : (eligibility?.regions ?? []);
  const isGlobal = (value: string) => value.trim().toLowerCase() === "global";
  const global = named.length > 0 && named.every(isGlobal);
  // "Works only in Global, Brazil" would be false: say it neutrally.
  const mixed = !global && named.some(isGlobal);
  return (
    <>
      <Note tone="info">
        {named.length === 0 || mixed
          ? t("detailIntro.checkThePublishedOptionsAndDeliveryTerms", {
              defaultValue:
                "Check the published options and delivery terms for compatibility.",
            })
          : global
            ? t("detailIntro.globalPack", {
                defaultValue:
                  "Check your account region. This is a Global pack.",
              })
            : t("detailIntro.packWorksOnlyIn", {
                defaultValue:
                  "Check your account region. This pack works only in {{region}}.",
                region: named.join(", "),
              })}
        {supported.length > 0 && (
          <>
            {" "}
            {t("detailIntro.supportedCountries", {
              defaultValue: "Supported account countries: {{countries}}.",
              countries: countries(supported, locale),
            })}
          </>
        )}
        {excluded.length > 0 && (
          <>
            {" "}
            {t("detailIntro.excludedCountries", {
              defaultValue: "Not available for accounts in {{countries}}.",
              countries: countries(excluded, locale),
            })}
          </>
        )}
        {!!policyCountries.length &&
          eligibility &&
          !["allow", "deny"].includes(eligibility.policy_kind) && (
            <>
              {" "}
              {eligibility.policy_kind}: {countries(policyCountries, locale)}.
            </>
          )}
      </Note>
      <ProductNotices notices={product.notices} />
    </>
  );
}
