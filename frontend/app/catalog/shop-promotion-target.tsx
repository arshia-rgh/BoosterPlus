import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { Action, ErrorNotice, Select } from "./controls";
import type { Promotion } from "./discovery-model";
import { useResource } from "../orders/resource";
import { publicPageSchema, publicProductSchema } from "../shop/model";

export default function ShopPromotionTarget({
  slug,
  value,
  change,
}: {
  slug: string;
  value: Promotion;
  change: (patch: Partial<Promotion>) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/games/${encodeURIComponent(slug)}/shop?after=${encodeURIComponent(after)}`,
    publicPageSchema,
  );
  const items = resource.data?.items ?? [];
  return (
    <>
      <p>
        {t("shopPromotionTarget.publishTheGameSShopServiceAndProduct", {
          defaultValue:
            "Publish the game’s Shop service and product first. Featured offers use the current published price for the minimum quantity. Editing a product release requires reviewing its offer again. Coupon discounts are unavailable for shop purchases.",
        })}
      </p>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("shopPromotionTarget.loadingPublishedShopProducts", {
            defaultValue: "Loading published shop products…",
          })}
        </p>
      )}
      <fieldset
        disabled={resource.loading || !!resource.error}
        className="catalog-item"
      >
        <legend>
          {t("shopPromotionTarget.reviewedShopSelection", {
            defaultValue: "Reviewed shop selection",
          })}
        </legend>
        <Select
          label={t("shopPromotionTarget.publishedShopProduct", {
            defaultValue: "Published shop product",
          })}
          value={value.product_id ?? ""}
          options={[
            [
              "",
              t("shopPromotionTarget.chooseAPublishedProduct", {
                defaultValue: "Choose a published product",
              }),
            ],
            ...(value.product_id &&
            !items.some((item) => item.id === value.product_id)
              ? [
                  [
                    value.product_id,
                    t("shopPromotionTarget.selectedProductDetailsBelow", {
                      defaultValue: "Selected product — details below",
                    }),
                  ] as const,
                ]
              : []),
            ...items.map((item) => [item.id, item.definition.title] as const),
          ]}
          change={(id) => {
            const item = items.find((candidate) => candidate.id === id);
            if (item)
              change({
                product_id: item.id,
                release_id: item.release_id,
                variant: "",
              });
          }}
        />
      </fieldset>
      {!!value.product_id && (
        <SelectedProduct
          key={value.product_id}
          slug={slug}
          value={value}
          change={change}
        />
      )}
      {resource.data && items.length === 0 && (
        <p>
          {t("shopPromotionTarget.noPublishedShopProductsOnThisPage", {
            defaultValue: "No published shop products on this page.",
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
            {t("shopPromotionTarget.firstProducts", {
              defaultValue: "First products",
            })}
          </Action>
        )}
        {resource.data?.next && (
          <Action
            disabled={resource.loading}
            onClick={() => {
              setAfter(resource.data?.next ?? "");
            }}
          >
            {t("shopPromotionTarget.moreProducts", {
              defaultValue: "More products",
            })}
          </Action>
        )}
        {!!resource.error && (
          <Action disabled={resource.loading} onClick={resource.reload}>
            {t("shopPromotionTarget.retryShopProducts", {
              defaultValue: "Retry shop products",
            })}
          </Action>
        )}
      </div>
    </>
  );
}

function SelectedProduct({
  slug,
  value,
  change,
}: {
  slug: string;
  value: Promotion;
  change: (patch: Partial<Promotion>) => void;
}) {
  const { t, formatMoney, formatNumber } = useI18n("catalogAdmin");
  const current = useResource(
    `/games/${encodeURIComponent(slug)}/shop/${encodeURIComponent(value.product_id ?? "")}`,
    publicProductSchema,
  );
  const product = current.data;
  const revised = !!product && product.release_id !== value.release_id;
  const selected = product?.definition.variants.find(
    (v) => v.key === value.variant && v.enabled,
  );
  const total =
    selected &&
    /^[1-9][0-9]{0,11}$/.test(selected.unit_amount_minor) &&
    selected.min_quantity >= 1 &&
    selected.min_quantity <= 100
      ? (
          BigInt(selected.unit_amount_minor) * BigInt(selected.min_quantity)
        ).toString()
      : null;
  return (
    <section
      className="catalog-section"
      aria-label={t("shopPromotionTarget.selectedShopProduct", {
        defaultValue: "Selected shop product",
      })}
    >
      {current.loading && (
        <p role="status">
          {t("shopPromotionTarget.checkingSelectedProduct", {
            defaultValue: "Checking selected product…",
          })}
        </p>
      )}
      <ErrorNotice error={current.error} />
      {!!current.error && (
        <p>
          {t(
            "shopPromotionTarget.theSelectedProductCannotCurrentlyBeVerified",
            {
              defaultValue:
                "The selected product cannot currently be verified. Its saved offer stays in your draft. Retry or choose another published product above; publication rechecks availability.",
            },
          )}
        </p>
      )}
      <Action
        variant="secondary"
        disabled={current.loading}
        onClick={current.reload}
      >
        {t("shopPromotionTarget.refreshSelectedProduct", {
          defaultValue: "Refresh selected product",
        })}
      </Action>
      {product && (
        <>
          <h3 className="catalog-promotion-target-title">
            {product.definition.title}
          </h3>
          <p>
            {t("shopPromotionTarget.publishedRevisionDetails", {
              defaultValue:
                "Published revision {{revision}}. This named selection stays visible when browsing other product pages.",
              revision: product.version,
            })}
          </p>
          {revised && (
            <section role="alert">
              <p>
                {t("shopPromotionTarget.theProductHasANewerPublicationYour", {
                  defaultValue:
                    "The product has a newer publication. Your offer still references the earlier revision and will not appear publicly. Review the current price and terms before replacing that selection.",
                })}
              </p>
              <Action
                disabled={current.loading || !!current.error}
                onClick={() => {
                  change({ release_id: product.release_id, variant: "" });
                }}
              >
                {t("shopPromotionTarget.useCurrentPublishedRevision", {
                  defaultValue: "Use current published revision",
                })}
              </Action>
            </section>
          )}
          <fieldset
            disabled={current.loading || !!current.error || revised}
            className="catalog-item"
          >
            <legend>
              {t("shopPromotionTarget.featuredShopVariant", {
                defaultValue: "Featured shop variant",
              })}
            </legend>
            <Select
              label={t("shopPromotionTarget.shopVariant", {
                defaultValue: "Shop variant",
              })}
              value={value.variant}
              options={[
                [
                  "",
                  t("shopPromotionTarget.chooseAVariant", {
                    defaultValue: "Choose a variant",
                  }),
                ],
                ...product.definition.variants
                  .filter((v) => v.enabled)
                  .map(
                    (v) =>
                      [
                        v.key,
                        `${v.label} · ${v.region} · ${v.platform} · ${v.server} · ${formatNumber(v.min_quantity)} × ${formatMoney(v.unit_amount_minor, v.currency)}`,
                      ] as const,
                  ),
              ]}
              change={(variant) => {
                change({ variant });
              }}
            />
          </fieldset>
          {selected && (
            <section
              aria-label={t("shopPromotionTarget.selectedVariantDetails", {
                defaultValue: "Selected variant details",
              })}
            >
              <h4>
                {revised
                  ? t("shopPromotionTarget.currentPublishedVariant", {
                      defaultValue: "Current published variant",
                    })
                  : t("shopPromotionTarget.selectedVariant", {
                      defaultValue: "Selected variant",
                    })}
                : {selected.label}
              </h4>
              <dl>
                <dt>
                  {t("shopPromotionTarget.region", { defaultValue: "Region" })}
                </dt>
                <dd>{selected.region}</dd>
                <dt>
                  {t("shopPromotionTarget.platform", {
                    defaultValue: "Platform",
                  })}
                </dt>
                <dd>{selected.platform}</dd>
                <dt>
                  {t("shopPromotionTarget.server", { defaultValue: "Server" })}
                </dt>
                <dd>{selected.server}</dd>
                <dt>
                  {t("shopPromotionTarget.minimumPurchase", {
                    defaultValue: "Minimum purchase",
                  })}
                </dt>
                <dd>
                  {formatNumber(selected.min_quantity)} ×{" "}
                  {formatMoney(selected.unit_amount_minor, selected.currency)}
                </dd>
                <dt>
                  {t("shopPromotionTarget.featuredTotal", {
                    defaultValue: "Featured total",
                  })}
                </dt>
                <dd>
                  {total
                    ? formatMoney(total, selected.currency)
                    : t("shopPromotionTarget.unavailableReviewThisVariant", {
                        defaultValue: "Unavailable — review this variant",
                      })}
                </dd>
              </dl>
            </section>
          )}
        </>
      )}
    </section>
  );
}
