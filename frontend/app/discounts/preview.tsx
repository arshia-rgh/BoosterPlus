import { useI18n } from "../i18n/provider";
import { errorMessage } from "../identity/api";
import { Disclosure } from "../ui/primitives/disclosure";
import { OfferTag, offLabel, percentLabel } from "../ui/price";
import { Button, StatusBadge, TableRegion } from "../ui/primitives";
import {
  discountError,
  excludedLabel,
  floorLabel,
  priceText,
  type Preview,
  type PreviewItem,
} from "./admin-model";

export type PreviewState =
  | { kind: "idle" }
  | { kind: "blocked" }
  | { kind: "loading"; data?: Preview | undefined }
  | { kind: "ready"; data: Preview; more: boolean }
  | { kind: "error"; error: unknown };

function needsPriceReview(item: PreviewItem) {
  return (
    item.outcome === "limited" &&
    (item.floor_reason === "supplier_cost" ||
      item.floor_reason === "purchase_cost") &&
    !!item.amount_minor &&
    !!item.floor_minor &&
    BigInt(item.amount_minor) < BigInt(item.floor_minor)
  );
}

function Result({ item }: { item: PreviewItem }) {
  const { t, locale } = useI18n("discounts");
  switch (item.outcome) {
    case "discounted":
      return <OfferTag>{offLabel(item.percent_off, t, locale)}</OfferTag>;
    case "limited":
      if (needsPriceReview(item))
        return item.floor_reason ? (
          <small>{floorLabel(item.floor_reason, undefined, t)}</small>
        ) : null;
      return (
        <>
          {(
            item.amount_minor && item.with_minor
              ? BigInt(item.with_minor) < BigInt(item.amount_minor)
              : item.percent_off > 0
          ) ? (
            <OfferTag>{offLabel(item.percent_off, t, locale)}</OfferTag>
          ) : (
            <StatusBadge>
              {t("preview.noReduction", { defaultValue: "No reduction" })}
            </StatusBadge>
          )}
          {item.floor_reason && (
            <small>{floorLabel(item.floor_reason, undefined, t)}</small>
          )}
        </>
      );
    case "better":
      return (
        <StatusBadge>
          {t("preview.betterOffer", {
            defaultValue: "Better offer: {{name}} · {{offer}}",
            name:
              item.better_name ??
              t("preview.anotherDiscount", {
                defaultValue: "another discount",
              }),
            offer: offLabel(
              item.better_percent_off ?? item.percent_off,
              t,
              locale,
            ),
          })}
        </StatusBadge>
      );
    default:
      return (
        <>
          <StatusBadge>
            {t("preview.notIncluded", { defaultValue: "Not included" })}
          </StatusBadge>
          <small>{excludedLabel(item.reason, t)}</small>
        </>
      );
  }
}
function Regular({ item }: { item: PreviewItem }) {
  const { t, locale } = useI18n("discounts");
  return item.amount_minor ? (
    <>{priceText(item.currency, item.amount_minor, locale)}</>
  ) : (
    <span className="discount-muted">
      {t("preview.quoteRequired", { defaultValue: "Quote required" })}
    </span>
  );
}
function Pays({ item }: { item: PreviewItem }) {
  const { t, locale } = useI18n("discounts");
  if (needsPriceReview(item))
    return (
      <StatusBadge tone="warning">
        {t("preview.priceReviewRequired", {
          defaultValue: "Price review required",
        })}
      </StatusBadge>
    );
  if (!item.amount_minor)
    return item.outcome === "excluded" ? (
      <span className="discount-muted">
        {t("preview.quoteRequired", { defaultValue: "Quote required" })}
      </span>
    ) : (
      <strong>
        {t("preview.discountedQuotes", {
          defaultValue: "{{offer}} quotes",
          offer: offLabel(item.percent_off, t, locale),
        })}
      </strong>
    );
  const value =
    item.outcome === "excluded" ? item.amount_minor : item.with_minor;
  return item.outcome === "excluded" || !value ? (
    <>{priceText(item.currency, item.amount_minor, locale)}</>
  ) : (
    <strong>{priceText(item.currency, value, locale)}</strong>
  );
}

/** Server preview: counts, precedence explanation, overlaps and paged items. */
export function PreviewPanel({
  state,
  more,
  retry,
}: {
  state: PreviewState;
  more: () => void;
  retry: () => void;
}) {
  const { t, locale, formatNumber } = useI18n("discounts");
  const data =
    state.kind === "ready" || state.kind === "loading" ? state.data : undefined;
  const counts = new Map(Object.entries(data?.counts.by_outcome ?? {}));
  const count = (key: string) => counts.get(key) ?? 0;
  const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
  const lowers =
    count("discounted") +
    (data?.items.filter(
      (item) =>
        item.outcome === "limited" &&
        item.amount_minor &&
        item.with_minor &&
        BigInt(item.with_minor) < BigInt(item.amount_minor),
    ).length ?? 0);
  const complete =
    !!data && !data.next && !data.truncated && data.items.length === total;
  return (
    <section
      className="discount-panel discount-preview"
      aria-labelledby="discount-preview-heading"
      aria-busy={state.kind === "loading"}
    >
      <h2 id="discount-preview-heading">
        {t("preview.pricePreview", { defaultValue: "Price preview" })}
      </h2>
      <p className="discount-hint">
        {t("preview.theBestAvailablePriceAppliesDiscountsDo", {
          defaultValue:
            "The best available price applies. Discounts do not combine.",
        })}
      </p>
      {state.kind === "blocked" && (
        <p className="discount-hint">
          {t("preview.completeTheDiscountDetailsToPreviewPrices", {
            defaultValue: "Complete the discount details to preview prices.",
          })}
        </p>
      )}
      {state.kind === "idle" && (
        <p className="discount-hint">
          {t("preview.chooseTheDiscountAndItsItemsTo", {
            defaultValue:
              "Choose the discount and its items to preview prices.",
          })}
        </p>
      )}
      {state.kind === "error" && (
        <div role="alert" className="discount-inline-error">
          {discountError(state.error, t) ??
            errorMessage(state.error, t, locale)}
          <Button variant="text" onClick={retry}>
            {t("preview.tryAgain", { defaultValue: "Try again" })}
          </Button>
        </div>
      )}
      {state.kind === "loading" && !data && (
        <p role="status" className="discount-hint">
          {t("preview.updatingPreview", { defaultValue: "Updating preview…" })}
        </p>
      )}
      {data && (
        <div data-updating={state.kind === "loading" || undefined}>
          {state.kind === "loading" && (
            <p role="status" className="discount-hint">
              {t("preview.updatingPreview", {
                defaultValue: "Updating preview…",
              })}
            </p>
          )}
          <dl className="discount-tiles">
            <div>
              <dt>
                {t("preview.lowerPrice", { defaultValue: "Lower price" })}
              </dt>
              <dd>{formatNumber(count("discounted"))}</dd>
            </div>
            <div>
              <dt>
                {t("preview.limitedReduction", {
                  defaultValue: "Limited reduction",
                })}
              </dt>
              <dd>{formatNumber(count("limited"))}</dd>
            </div>
            <div>
              <dt>
                {t("preview.betterDiscount", {
                  defaultValue: "Better discount",
                })}
              </dt>
              <dd>{formatNumber(count("better"))}</dd>
            </div>
            <div>
              <dt>
                {t("preview.notIncluded", { defaultValue: "Not included" })}
              </dt>
              <dd>{formatNumber(count("excluded"))}</dd>
            </div>
          </dl>
          <p className="discount-hint">
            {t("preview.theLowestEligiblePriceAppliesWithOne", {
              defaultValue:
                "The lowest eligible price applies, with one discount per item. Excluded items may still receive another discount.",
            })}
          </p>
          {data.overlaps.length > 0 && (
            <Disclosure
              className="discount-disclosure"
              summary={
                <>
                  {t("preview.overlapCount", {
                    count: data.overlaps.length,
                    countLabel: formatNumber(data.overlaps.length),
                    defaultValue_one: "Also covered by {{countLabel}} offer",
                    defaultValue_other: "Also covered by {{countLabel}} offers",
                  })}
                </>
              }
            >
              <p className="discount-disclosure-body discount-hint">
                {data.overlaps
                  .map((overlap) =>
                    t(
                      overlap.phase === "scheduled"
                        ? "preview.scheduledOverlap"
                        : "preview.overlap",
                      {
                        defaultValue:
                          overlap.phase === "scheduled"
                            ? "{{name}} ({{percent}}, scheduled) covers {{countLabel}} of these items"
                            : "{{name}} ({{percent}}) covers {{countLabel}} of these items",
                        name: overlap.name,
                        percent: percentLabel(overlap.percent, locale),
                        count: overlap.items,
                        countLabel: formatNumber(overlap.items),
                      },
                    ),
                  )
                  .join("; ")}
                .
              </p>
            </Disclosure>
          )}
          {total > 0 &&
            lowers === 0 &&
            (count("limited") === 0 || complete) && (
              <div className="discount-callout" data-tone="warning">
                <strong>
                  {t("preview.thisDiscountDoesNotLowerAnyPrice", {
                    defaultValue:
                      "This discount does not lower any price right now.",
                  })}
                </strong>
              </div>
            )}
          {total === 0 ? (
            <p className="discount-hint">
              {t("preview.noItemsMatchThisDiscountYet", {
                defaultValue: "No items match this discount yet.",
              })}
            </p>
          ) : (
            <TableRegion
              label={t("preview.affectedItems", {
                defaultValue: "Affected items",
              })}
              className="discount-table-region"
            >
              <table className="discount-table discount-preview-table">
                <thead>
                  <tr>
                    <th scope="col">
                      {t("preview.item", { defaultValue: "Item" })}
                    </th>
                    <th scope="col">
                      {t("preview.regularPrice", {
                        defaultValue: "Regular price",
                      })}
                    </th>
                    <th scope="col">
                      {t("preview.customerPrice", {
                        defaultValue: "Customer price",
                      })}
                    </th>
                    <th scope="col">
                      {t("preview.result", { defaultValue: "Result" })}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={`${item.target.kind}:${item.ref}`}>
                      <td
                        data-label={t("table.item", { defaultValue: "Item" })}
                      >
                        <strong>{item.title}</strong>
                        <small>{item.game_name}</small>
                      </td>
                      <td
                        data-label={t("table.regularPrice", {
                          defaultValue: "Regular price",
                        })}
                      >
                        <Regular item={item} />
                      </td>
                      <td
                        data-label={t("table.customerPrice", {
                          defaultValue: "Customer price",
                        })}
                      >
                        <Pays item={item} />
                      </td>
                      <td
                        data-label={t("table.result", {
                          defaultValue: "Result",
                        })}
                        className="discount-result"
                      >
                        <Result item={item} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableRegion>
          )}
          {total > 0 && (
            <p className="discount-hint discount-showing">
              {t(
                data.truncated ? "preview.showingTruncated" : "preview.showing",
                {
                  defaultValue: data.truncated
                    ? "Showing {{shown}} of {{total}} (the preview covers the first items only)"
                    : "Showing {{shown}} of {{total}}",
                  shown: formatNumber(data.items.length),
                  total: formatNumber(total),
                },
              )}
              {data.next && (
                <>
                  {" · "}
                  <Button
                    variant="text"
                    busy={state.kind === "ready" && state.more}
                    busyLabel={t("preview.loading", {
                      defaultValue: "Loading…",
                    })}
                    onClick={more}
                  >
                    {t("preview.showMore", { defaultValue: "Show more" })}
                  </Button>
                </>
              )}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
