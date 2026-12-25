import { useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "../i18n/provider";
import { errorMessage } from "../identity/api";
import { Disclosure } from "../ui/primitives/disclosure";
import { offLabel, percentLabel } from "../ui/price";
import { Button } from "../ui/primitives";
import { Note } from "../ui/note";
import { Pill } from "../admin/staff-page";
import type { Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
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

// The price table may run a few pixels past its column (Russian at 1440,
// #1050): it then scrolls inside the card, and only then is it a tab stop,
// so keyboard users can scroll it (WCAG 2.1.1, as purchase-steps.tsx).
function TableWrap({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setScrolls(element.scrollWidth > element.clientWidth + 1);
    });
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => {
      observer.disconnect();
    };
  }, []);
  return (
    <div
      className="staff-table-wrap"
      ref={ref}
      tabIndex={scrolls ? 0 : undefined}
      role={scrolls ? "region" : undefined}
      aria-label={scrolls ? label : undefined}
    >
      {children}
    </div>
  );
}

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

/** The board's Result pill: one word per outcome (AdmDiscountNew). */
function Result({ item }: { item: PreviewItem }) {
  const { t } = useI18n("discounts");
  switch (item.outcome) {
    case "discounted":
      return (
        <Pill tone="done">
          {t("preview.lowerPrice", { defaultValue: "Lower price" })}
        </Pill>
      );
    case "limited":
      // Below a known cost floor the price needs review, not "no reduction".
      if (needsPriceReview(item))
        return item.floor_reason ? (
          <span className="staff-small staff-subtle">
            {floorLabel(item.floor_reason, false, t)}
          </span>
        ) : null;
      return (
        item.amount_minor && item.with_minor
          ? BigInt(item.with_minor) >= BigInt(item.amount_minor)
          : item.percent_off <= 0
      ) ? (
        <Pill tone="closed">
          {t("preview.noReduction", { defaultValue: "No reduction" })}
        </Pill>
      ) : (
        <Pill tone="action">
          {t("preview.limitedReduction", {
            defaultValue: "Limited reduction",
          })}
        </Pill>
      );
    case "better":
      return (
        <Pill tone="working">
          {t("preview.betterDiscount", { defaultValue: "Better discount" })}
        </Pill>
      );
    default:
      return (
        <Pill tone="closed">
          {t("preview.notIncluded", { defaultValue: "Not included" })}
        </Pill>
      );
  }
}
/** Why an item did not take the full discount, for the footnote line. */
function detail(item: PreviewItem, t: Translator, locale: Locale): string {
  switch (item.outcome) {
    case "limited":
      // A price-review item already names its floor in the Result cell.
      return item.floor_reason && !needsPriceReview(item)
        ? t("preview.limitedByDetail", {
            defaultValue: "limited by {{floor}}",
            floor: floorLabel(item.floor_reason, true, t),
          })
        : "";
    case "better":
      return t("preview.betterOfferDetail", {
        defaultValue: "better offer {{name}} · {{offer}}",
        name: item.better_name
          ? `\u2068${item.better_name}\u2069`
          : t("preview.anotherDiscount", { defaultValue: "another discount" }),
        offer: offLabel(item.better_percent_off ?? item.percent_off, t, locale),
      });
    case "excluded":
      return excludedLabel(item.reason, t);
    default:
      return "";
  }
}
function Regular({ item }: { item: PreviewItem }) {
  const { t, locale } = useI18n("discounts");
  return item.amount_minor ? (
    <span className="staff-money">
      {priceText(item.currency, item.amount_minor, locale)}
    </span>
  ) : (
    <span className="staff-muted">
      {t("preview.quoteRequired", { defaultValue: "Quote required" })}
    </span>
  );
}
function Pays({ item }: { item: PreviewItem }) {
  const { t, locale } = useI18n("discounts");
  if (needsPriceReview(item))
    return (
      <Pill tone="action">
        {t("preview.priceReviewRequired", {
          defaultValue: "Price review required",
        })}
      </Pill>
    );
  if (!item.amount_minor)
    return item.outcome === "excluded" ? (
      <span className="staff-muted">
        {t("preview.quoteRequired", { defaultValue: "Quote required" })}
      </span>
    ) : (
      <span>
        {t("preview.onQuotes", {
          defaultValue: "{{offer}} on quotes",
          offer: offLabel(item.percent_off, t, locale),
        })}
      </span>
    );
  const value =
    item.outcome === "excluded" ? item.amount_minor : item.with_minor;
  return (
    <span className="staff-money">
      {priceText(
        item.currency,
        item.outcome === "excluded" || !value ? item.amount_minor : value,
        locale,
      )}
    </span>
  );
}

/** Server preview: counts, precedence explanation, overlaps and paged items. */
export function PreviewPanel({
  state,
  more,
  retry,
  live = false,
}: {
  state: PreviewState;
  more: () => void;
  retry: () => void;
  /** The rule is live, so its changes reach new purchases now. */
  live?: boolean;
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
  const heads = {
    item: t("preview.item", { defaultValue: "Item" }),
    regular: t("preview.regularPrice", { defaultValue: "Regular price" }),
    customer: t("preview.customerPrice", { defaultValue: "Customer price" }),
    result: t("preview.result", { defaultValue: "Result" }),
  };
  const notes = (data?.items ?? [])
    .map((item) => [item.title, detail(item, t, locale)] as const)
    .filter(([, why]) => why)
    .map(([title, why]) =>
      t("preview.itemNote", {
        defaultValue: "{{title}}: {{detail}}.",
        title: `\u2068${title}\u2069`,
        detail: why,
      }),
    )
    .join(" ");
  return (
    <section
      className="ui-card discount-preview"
      aria-labelledby="discount-preview-heading"
      aria-busy={state.kind === "loading"}
    >
      <h2 id="discount-preview-heading" className="staff-h3">
        {t("preview.pricePreview", { defaultValue: "Price preview" })}
      </h2>
      <p className="staff-small staff-muted">
        {t("preview.theLowestEligiblePriceAppliesWithOne", {
          defaultValue:
            "The lowest eligible price applies, with one discount per item. Excluded items may still receive another discount.",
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
                        name: `\u2068${overlap.name}\u2069`,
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
              <Note tone="warning">
                {t("preview.thisDiscountDoesNotLowerAnyPrice", {
                  defaultValue:
                    "This discount does not lower any price right now.",
                })}
              </Note>
            )}
          {total === 0 ? (
            <p className="discount-hint">
              {t("preview.noItemsMatchThisDiscountYet", {
                defaultValue: "No items match this discount yet.",
              })}
            </p>
          ) : (
            <>
              <TableWrap
                label={t("preview.affectedItems", {
                  defaultValue: "Affected items",
                })}
              >
                <table className="staff-t" data-cards="xl">
                  <caption>
                    {t("preview.affectedItems", {
                      defaultValue: "Affected items",
                    })}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" data-w="34">
                        {heads.item}
                      </th>
                      <th scope="col" data-w="22" data-end>
                        {heads.regular}
                      </th>
                      <th scope="col" data-w="22" data-end>
                        {heads.customer}
                      </th>
                      <th scope="col" data-w="22">
                        {heads.result}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={`${item.target.kind}:${item.ref}`}>
                        <td data-label={heads.item}>
                          <span className="staff-cell">
                            <span>{item.title}</span>
                            <span className="staff-small staff-subtle">
                              {item.game_name}
                            </span>
                          </span>
                        </td>
                        <td data-label={heads.regular} data-end>
                          <Regular item={item} />
                        </td>
                        <td data-label={heads.customer} data-end>
                          <Pays item={item} />
                        </td>
                        <td data-label={heads.result}>
                          <Result item={item} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
              {notes && <p className="staff-small staff-subtle">{notes}</p>}
            </>
          )}
          {total > 0 && (
            <p className="staff-small staff-subtle discount-showing">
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
          {live && (
            <Note tone="info">
              {t("editor.newPurchasesUseThesePricesExistingOrders", {
                defaultValue:
                  "New purchases use these prices. Existing orders keep their agreed price.",
              })}
            </Note>
          )}
        </div>
      )}
    </section>
  );
}
