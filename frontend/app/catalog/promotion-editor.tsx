import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import ArticlePromotionTarget from "./article-promotion-target";
import ShopPromotionTarget from "./shop-promotion-target";
import { useEffect, useRef, useState } from "react";
import {
  Action,
  Check,
  ErrorNotice,
  NumberInput,
  Select,
  Text,
} from "./controls";
import { price, type Configuration } from "./model";
import type { Promotion } from "./discovery-model";
import { useResource } from "../orders/resource";
import { publicListingsSchema } from "../resale/model";
import { Disclosure } from "../ui/primitives/disclosure";
import { StaffEmpty } from "../admin/staff-page";

/** Optional purchase limit. Empty means no limit; an invalid entry is kept
 *  as 0 so the server rejects it on this field instead of dropping it. */
function PurchaseLimit({
  name,
  value,
  change,
}: {
  name: string;
  value: number | undefined;
  change: (value: number | undefined) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const [draft, setDraft] = useState({
    value,
    text: value == null ? "" : String(value),
  });
  if (!Object.is(value, draft.value))
    setDraft({ value, text: value == null ? "" : String(value) });
  const trimmed = draft.text.trim();
  const invalid =
    trimmed !== "" &&
    !(
      /^\d+$/.test(trimmed) &&
      Number(trimmed) >= 1 &&
      Number(trimmed) <= 10000
    );
  return (
    <Text
      name={name}
      label={t("promotionEditor.purchaseLimitOptional", {
        defaultValue: "Purchase limit (optional)",
      })}
      inputMode="numeric"
      value={draft.text}
      help={t("promotionEditor.paidPurchasesOfThisItemCountFrom", {
        defaultValue:
          "Paid purchases of this item count from the offer's start time. The offer disappears from the game page when the limit is reached. Leave empty for no limit.",
      })}
      error={
        invalid
          ? t("promotionEditor.purchaseLimitError", {
              defaultValue:
                "Enter a whole number from 1 to 10,000, or leave it empty.",
            })
          : undefined
      }
      change={(text) => {
        const next = text.trim();
        const parsed =
          next === ""
            ? undefined
            : /^\d+$/.test(next) && Number(next) >= 1 && Number(next) <= 10000
              ? Number(next)
              : 0;
        setDraft({ value: parsed, text });
        change(parsed);
      }}
    />
  );
}

function AccountTarget({
  slug,
  value,
  change,
}: {
  slug: string;
  value: Promotion;
  change: (patch: Partial<Promotion>) => void;
}) {
  const { t, i18n, locale } = useI18n("catalogAdmin");
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/accounts?slug=${encodeURIComponent(slug)}&after=${encodeURIComponent(after)}`,
    publicListingsSchema,
  );
  const items =
    resource.data?.items.filter(
      (item) => item.slug === slug && item.state === "published",
    ) ?? [];
  const selected = items.some(
    (item) =>
      item.id === value.listing_id && item.release_id === value.release_id,
  );
  return (
    <>
      <p>
        {t("promotionEditor.chooseACurrentPublishedListingItsExact", {
          defaultValue:
            "Choose a current published listing. Its exact release and price are checked again at publication and purchase.",
        })}
      </p>
      <ErrorNotice error={resource.error} />
      {!resource.data && !resource.error && (
        <p role="status">
          {t("promotionEditor.loadingPublishedAccounts", {
            defaultValue: "Loading published accounts…",
          })}
        </p>
      )}
      <Select
        label={t("promotionEditor.publishedAccount", {
          defaultValue: "Published account",
        })}
        value={selected ? value.listing_id : ""}
        options={[
          [
            "",
            value.listing_id
              ? t("promotionEditor.savedSelectionChooseAgainToReplace", {
                  defaultValue:
                    "Choose another account to replace the saved selection",
                })
              : t("promotionEditor.chooseAnAccount", {
                  defaultValue: "Choose an account",
                }),
          ],
          ...items.map(
            (item) =>
              [
                item.id,
                `${item.product.title} · ${price(item.product, t, locale)}`,
              ] as const,
          ),
        ]}
        change={(id) => {
          const item = items.find((candidate) => candidate.id === id);
          if (item)
            change({ listing_id: item.id, release_id: item.release_id });
        }}
      />
      {value.listing_id && (
        <p className="quiet">
          <Trans
            t={t}
            i18n={i18n}
            i18nKey="promotionEditor.savedListingRevision"
            defaults="Saved listing: <listing>{{listing}}</listing>. Saved revision: <revision>{{revision}}</revision>."
            values={{ listing: value.listing_id, revision: value.release_id }}
            components={{
              listing: <bdi className="record-id" dir="ltr" />,
              revision: <bdi className="record-id" dir="ltr" />,
            }}
          />
        </p>
      )}
      {resource.data != null && items.length === 0 && (
        <p>
          {t("promotionEditor.noPublishedAccountsOnThisPage", {
            defaultValue: "No published accounts on this page.",
          })}
        </p>
      )}
      <div className="catalog-actions">
        {after && (
          <Action
            onClick={() => {
              setAfter("");
            }}
          >
            {t("promotionEditor.firstAccounts", {
              defaultValue: "First accounts",
            })}
          </Action>
        )}
        {resource.data?.next && (
          <Action
            onClick={() => {
              setAfter(resource.data?.next ?? "");
            }}
          >
            {t("promotionEditor.moreAccounts", {
              defaultValue: "More accounts",
            })}
          </Action>
        )}
        {resource.error != null && (
          <Action onClick={resource.reload}>
            {t("promotionEditor.retryAccounts", {
              defaultValue: "Retry accounts",
            })}
          </Action>
        )}
      </div>
    </>
  );
}

export default function PromotionEditor({
  config,
  slug,
  value,
  change,
}: {
  config: Configuration;
  slug: string;
  value: Promotion[];
  change: (value: Promotion[]) => void;
}) {
  const { t, formatNumber } = useI18n("catalogAdmin");
  const patch = (key: string, fields: Partial<Promotion>) => {
    change(value.map((p) => (p.key === key ? { ...p, ...fields } : p)));
  };
  // The first add replaces the empty block (and its button): go to the new
  // offer's title, which also suits every later add.
  const section = useRef<HTMLElement>(null);
  // The length the add should produce: a dropped add never steals focus later.
  const added = useRef(-1);
  useEffect(() => {
    const target = added.current;
    added.current = -1;
    if (target !== value.length) return;
    section.current
      ?.querySelector<HTMLElement>(
        `[name="discovery.promotions.${String(value.length - 1)}.title"]`,
      )
      ?.focus();
  }, [value.length]);
  const addOffer = (
    <Action
      disabled={value.length >= 12}
      onClick={() => {
        added.current = value.length + 1;
        change([
          ...value,
          {
            key: `offer_${crypto.randomUUID().replaceAll("-", "")}`,
            title: "",
            description: "",
            enabled: false,
            target: "package",
            package: "",
            variant: "",
            listing_id: "",
            release_id: "",
            coupon_code: "",
            coupon_version: 0,
            starts_at: new Date().toISOString(),
            priority: 0,
            show_quantity: false,
          },
        ]);
      }}
    >
      {t("promotionEditor.addFeaturedOffer", {
        defaultValue: "Add featured offer",
      })}
    </Action>
  );
  return (
    <section
      ref={section}
      className="featured-promotion-editor"
      aria-label={t("promotionEditor.featuredOffers", {
        defaultValue: "Featured offers",
      })}
    >
      <h2 className="catalog-section-title">
        {t("promotionEditor.featuredOffers", {
          defaultValue: "Featured offers",
        })}
      </h2>
      <p>
        {t("promotionEditor.pinReviewedPackagesAccountsShopProductsOr", {
          defaultValue:
            "Pin reviewed packages, accounts, shop products or editorial updates. Articles have no purchase price. Prices come from the selected offering; this editor cannot invent a sale price. Dates use UTC and the end is exclusive. Offers disappear when they expire, run out or no longer match their reviewed revision.",
        })}
      </p>
      {value.length === 0 && (
        <StaffEmpty
          icon="tag"
          title={t("promotionEditor.noFeaturedOffersConfigured", {
            defaultValue: "No featured offers configured.",
          })}
          action={addOffer}
        />
      )}
      {value.map((p, i) => (
        <fieldset key={p.key} className="catalog-item">
          <legend>
            {t("promotionEditor.offerNumber", {
              defaultValue: "Offer {{number}}",
              number: formatNumber(i + 1),
            })}
            {p.title ? ` · \u2068${p.title}\u2069` : ""}
          </legend>
          <Text
            label={t("promotionEditor.offerTitle", {
              defaultValue: "Offer title",
            })}
            name={`discovery.promotions.${String(i)}.title`}
            value={p.title}
            change={(title) => {
              patch(p.key, { title });
            }}
          />
          <Text
            label={t("promotionEditor.offerDescription", {
              defaultValue: "Offer description",
            })}
            multiline
            name={`discovery.promotions.${String(i)}.description`}
            value={p.description}
            change={(description) => {
              patch(p.key, { description });
            }}
          />
          <Select
            label={t("promotionEditor.offerType", {
              defaultValue: "Offer type",
            })}
            name={`discovery.promotions.${String(i)}.target`}
            value={p.target}
            options={[
              [
                "package",
                t("promotionEditor.boostPackage", {
                  defaultValue: "Boost package",
                }),
              ],
              [
                "account",
                t("promotionEditor.accountListing", {
                  defaultValue: "Account listing",
                }),
              ],
              [
                "shop",
                t("promotionEditor.shopProduct", {
                  defaultValue: "Shop product",
                }),
              ],
              [
                "news",
                t("promotionEditor.newsArticle", {
                  defaultValue: "News article",
                }),
              ],
            ]}
            change={(target) => {
              patch(p.key, {
                target:
                  target === "news"
                    ? "news"
                    : target === "shop"
                      ? "shop"
                      : target === "account"
                        ? "account"
                        : "package",
                product_id: "",
                article_id: "",
                article_slug: "",
                package: "",
                variant: "",
                listing_id: "",
                release_id: "",
                coupon_code: "",
                coupon_version: 0,
                show_quantity: false,
                count_limit: undefined,
              });
            }}
          />
          {p.target === "package" ? (
            <>
              <Select
                label={t("promotionEditor.package", {
                  defaultValue: "Package",
                })}
                name={`discovery.promotions.${String(i)}.package`}
                value={p.package}
                options={[
                  [
                    "",
                    t("promotionEditor.chooseAPackage", {
                      defaultValue: "Choose a package",
                    }),
                  ],
                  ...config.packages.map(
                    (pack) => [pack.key, pack.name] as const,
                  ),
                ]}
                change={(pack) => {
                  patch(p.key, {
                    package: pack,
                    variant: "",
                    show_quantity: false,
                  });
                }}
              />
              <Select
                label={t("promotionEditor.packageVariant", {
                  defaultValue: "Package variant",
                })}
                name={`discovery.promotions.${String(i)}.variant`}
                value={p.variant}
                options={[
                  [
                    "",
                    t("promotionEditor.chooseAVariant", {
                      defaultValue: "Choose a variant",
                    }),
                  ],
                  ...(
                    config.packages.find((pack) => pack.key === p.package)
                      ?.variants ?? []
                  ).map((v) => [v.key, v.name] as const),
                ]}
                change={(variant) => {
                  patch(p.key, { variant, show_quantity: false });
                }}
              />
              <Disclosure
                summary={t("promotionEditor.optionalReviewedCoupon", {
                  defaultValue: "Optional reviewed coupon",
                })}
              >
                <p>
                  {t("promotionEditor.enterTheExactCodeAndCurrentVersion", {
                    defaultValue:
                      "Enter the exact code and current version from Coupon management. The coupon must cover the complete offer interval and this package. Leave empty for the standard price.",
                  })}
                </p>
                <Text
                  label={t("promotionEditor.couponCode", {
                    defaultValue: "Coupon code",
                  })}
                  name={`discovery.promotions.${String(i)}.coupon_code`}
                  value={p.coupon_code}
                  change={(coupon_code) => {
                    patch(p.key, {
                      coupon_code,
                      coupon_version: coupon_code ? p.coupon_version : 0,
                    });
                  }}
                />
                {p.coupon_code && (
                  <NumberInput
                    label={t("promotionEditor.reviewedCouponVersion", {
                      defaultValue: "Reviewed coupon version",
                    })}
                    name={`discovery.promotions.${String(i)}.coupon_version`}
                    value={p.coupon_version}
                    change={(coupon_version) => {
                      patch(p.key, { coupon_version });
                    }}
                  />
                )}
              </Disclosure>
            </>
          ) : p.target === "news" ? (
            <ArticlePromotionTarget
              slug={slug}
              value={p}
              change={(fields) => {
                patch(p.key, fields);
              }}
            />
          ) : p.target === "shop" ? (
            <ShopPromotionTarget
              slug={slug}
              value={p}
              change={(fields) => {
                patch(p.key, fields);
              }}
            />
          ) : (
            <AccountTarget
              slug={slug}
              value={p}
              change={(fields) => {
                patch(p.key, fields);
              }}
            />
          )}
          <div className="catalog-grid">
            <Text
              label={t("promotionEditor.startsAtUTC", {
                defaultValue: "Starts at (UTC)",
              })}
              name={`discovery.promotions.${String(i)}.starts_at`}
              value={p.starts_at}
              help={t("promotionEditor.example20261001T120000Z", {
                defaultValue: "Example: 2026-10-01T12:00:00Z",
              })}
              change={(starts_at) => {
                patch(p.key, { starts_at });
              }}
            />
            <Text
              label={t("promotionEditor.endsAtUTC", {
                defaultValue: "Ends at (UTC)",
              })}
              name={`discovery.promotions.${String(i)}.ends_at`}
              value={p.ends_at ?? ""}
              help={
                p.coupon_code
                  ? t("promotionEditor.setAnEndTimeWithinTheReviewed", {
                      defaultValue:
                        "Set an end time within the reviewed coupon’s validity.",
                    })
                  : p.target === "package" || p.target === "shop"
                    ? t("promotionEditor.setAnEndTimeAPurchaseLimit", {
                        defaultValue:
                          "Set an end time, a purchase limit, or both. The offer disappears when either limit is reached.",
                      })
                    : t("promotionEditor.anEndTimeIsRequiredUseZ", {
                        defaultValue:
                          "An end time is required. Use Z or a timezone offset.",
                      })
              }
              change={(ends_at) => {
                patch(p.key, { ends_at: ends_at || undefined });
              }}
            />
            {(p.target === "package" || p.target === "shop") && (
              <PurchaseLimit
                name={`discovery.promotions.${String(i)}.count_limit`}
                value={p.count_limit}
                change={(count_limit) => {
                  patch(p.key, { count_limit });
                }}
              />
            )}
            <NumberInput
              label={t("promotionEditor.priority0100HighestFirst", {
                defaultValue: "Priority (0–100, highest first)",
              })}
              name={`discovery.promotions.${String(i)}.priority`}
              value={p.priority}
              change={(priority) => {
                patch(p.key, { priority });
              }}
            />
          </div>
          {p.target !== "news" && (
            <Check
              label={
                p.target === "account"
                  ? t("promotionEditor.showStockLeftFromRealInventory", {
                      defaultValue: "Show stock left from real inventory",
                    })
                  : t("promotionEditor.alsoShowStockLeftFromRealInventory", {
                      defaultValue: "Also show stock left from real inventory",
                    })
              }
              hint={
                p.target === "package" || p.target === "shop"
                  ? t("promotionEditor.customersSeeOneNRemainingCount", {
                      defaultValue:
                        "Customers see how many are left. The count uses the lower of the stock remaining and the remaining purchase limit.",
                    })
                  : undefined
              }
              name={`discovery.promotions.${String(i)}.show_quantity`}
              value={p.show_quantity}
              change={(show_quantity) => {
                patch(p.key, { show_quantity });
              }}
            />
          )}
          <Check
            label={t("promotionEditor.includeThisOfferWhenTheCatalogIs", {
              defaultValue: "Include this offer when the catalog is published",
            })}
            name={`discovery.promotions.${String(i)}.enabled`}
            value={p.enabled}
            change={(enabled) => {
              patch(p.key, { enabled });
            }}
          />
          <Action
            onClick={() => {
              change(value.filter((item) => item.key !== p.key));
            }}
          >
            {t("promotionEditor.removeOfferNumber", {
              defaultValue: "Remove offer {{number}}",
              number: formatNumber(i + 1),
            })}
          </Action>
        </fieldset>
      ))}
      {value.length > 0 && addOffer}
    </section>
  );
}
