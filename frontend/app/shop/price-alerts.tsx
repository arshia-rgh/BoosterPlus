import { makeMessage, resolveMessage, type Message } from "./messages";
import { Trans } from "react-i18next";
import { productStateLabel } from "./labels";
import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { AutomationStatus } from "./automation-status";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { Feedback } from "../ui/feedback";
import { StatusBadge, Button } from "../ui/primitives";
import { Disclosure } from "../ui/primitives/disclosure";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import {
  priceReviewSchema,
  priceSyncSchema,
  queuedSyncSchema,
  type PriceReview,
  type PriceSync,
} from "./model";
import {
  alertBody,
  automaticAction,
  belowCost,
  bySeverity,
  clockTime,
  costLabel,
  intervalLabel,
  priceBadge,
  shortDate,
  shortTime,
  showAmounts,
  supplierLink,
  usdCents,
  usdDecimal,
} from "./price-format";
import { ListSkeleton } from "../ui/list-rows";

const recentWindow = 7 * 24 * 60 * 60 * 1000;
const refreshHintDefault =
  "To change a fixed price or refresh a product: open it in the supplier catalog, save any change, choose Refresh draft from supplier settings, then publish the new draft.";

function Hidden({ children }: { children?: ReactNode }) {
  return <span className="ui-visually-hidden">{children}</span>;
}
function When({ iso, date = false }: { iso: string; date?: boolean }) {
  const { locale } = useI18n("shop");
  return (
    <time dateTime={iso}>
      {date
        ? shortDate(iso, undefined, locale)
        : shortTime(iso, undefined, locale)}
    </time>
  );
}
function Arrow() {
  const { t } = useI18n("shop");
  return (
    <>
      <span aria-hidden="true">
        {" "}
        <Icon name="arrow-right" directional />{" "}
      </span>
      <Hidden> {t("priceAlerts.to", { defaultValue: "to" })} </Hidden>
    </>
  );
}

// Acknowledgement keeps the current selling price; it never changes a release.
async function acknowledge(review: PriceReview) {
  return post(
    `/admin/shop/price-sync/${encodeURIComponent(review.product_id)}/acknowledge`,
    { version: review.version },
    priceReviewSchema,
  );
}
function conflict(error: unknown) {
  return (
    error instanceof APIError &&
    (error.status === 409 || error.code === "shop_conflict")
  );
}

function Amounts({ review }: { review: PriceReview }) {
  const { t, locale } = useI18n("shop");
  if (!showAmounts(review)) return null;
  return (
    <>
      <dl className="price-amounts">
        <div>
          <dt>{costLabel(review.quantity, t, locale)}</dt>
          <dd>
            {usdDecimal(review.baseline_total, t, locale)}
            <Arrow />
            {usdDecimal(review.supplier_total, t, locale)}
          </dd>
        </div>
        <div>
          <dt>{t("priceAlerts.yourPrice", { defaultValue: "Your price" })}</dt>
          <dd>{usdCents(review.selling_minor, t, locale)}</dd>
        </div>
      </dl>
      {belowCost(review.selling_minor, review.supplier_total) && (
        <p className="price-below-cost">
          {t("priceAlerts.yourPriceIsBelowTheNewSupplier", {
            defaultValue: "Your price is below the new supplier cost.",
          })}
        </p>
      )}
    </>
  );
}

function Actions({
  review,
  busy,
  locked = false,
  act,
  search,
  product = true,
}: {
  review: PriceReview;
  busy: boolean;
  locked?: boolean;
  act: (kind: "keep" | "dismiss") => void;
  search: string;
  product?: boolean;
}) {
  const { t, i18n } = useI18n("shop");
  const title =
    review.title ||
    t("priceAlerts.untitledProductLower", { defaultValue: "untitled product" });
  const actionText = (action: string) => (
    <Trans
      i18n={i18n}
      ns="shop"
      i18nKey="priceAlerts.actionForProduct"
      defaults="{{action}}<hidden> for {{title}}</hidden>"
      values={{ action, title }}
      components={{ hidden: <Hidden /> }}
    />
  );
  const supplier = (label: string, primary: boolean) => (
    <Link
      key="supplier"
      className="ui-button"
      data-variant={primary ? undefined : "secondary"}
      to={supplierLink(review)}
    >
      {actionText(label)}
    </Link>
  );
  const button = (kind: "keep" | "dismiss", primary: boolean) => (
    <Button
      key={kind}
      variant={primary ? "primary" : "secondary"}
      disabled={locked}
      busy={busy}
      busyLabel={actionText(
        kind === "keep"
          ? t("priceAlerts.keeping", { defaultValue: "Keeping…" })
          : t("priceAlerts.dismissing", { defaultValue: "Dismissing…" }),
      )}
      onClick={() => {
        act(kind);
      }}
    >
      {actionText(
        kind === "keep"
          ? t("priceAlerts.keepMyPrice", { defaultValue: "Keep my price" })
          : t("priceAlerts.dismiss", { defaultValue: "Dismiss" }),
      )}
    </Button>
  );
  let items: ReactNode[];
  switch (review.status) {
    case "override_changed":
      items = belowCost(review.selling_minor, review.supplier_total)
        ? [
            supplier(
              t("priceAlerts.changeFixedPrice", {
                defaultValue: "Change fixed price",
              }),
              true,
            ),
            button("keep", false),
          ]
        : [
            // On the product page, Save is the main action (DESIGN §6.1).
            button("keep", product),
            supplier(
              t("priceAlerts.changeFixedPrice", {
                defaultValue: "Change fixed price",
              }),
              false,
            ),
          ];
      break;
    case "requirements_changed":
      items = [
        supplier(
          t("priceAlerts.reviewRequirements", {
            defaultValue: "Review requirements",
          }),
          true,
        ),
      ];
      break;
    case "needs_refresh":
      items = [
        <Link
          key="publication"
          className="ui-button"
          to={`/admin/shop/${review.product_id}?section=publication`}
          state={{ shopSearch: search }}
        >
          {actionText(
            t("priceAlerts.reviewPublication", {
              defaultValue: "Review publication",
            }),
          )}
        </Link>,
      ];
      break;
    case "unavailable":
      items = [
        supplier(
          t("priceAlerts.openInSupplierCatalog", {
            defaultValue: "Open in supplier catalog",
          }),
          true,
        ),
        button("dismiss", false),
      ];
      break;
    default:
      items = [button("dismiss", false)];
  }
  if (
    review.automation?.hold &&
    !["needs_refresh", "requirements_changed"].includes(review.automation.hold)
  )
    items = [
      supplier(
        t("priceAlerts.openInSupplierCatalog", {
          defaultValue: "Open in supplier catalog",
        }),
        false,
      ),
    ];
  return (
    <div className="price-actions">
      {items}
      {product && review.status !== "needs_refresh" && (
        <Link
          className="ui-button"
          data-variant="secondary"
          to={`/admin/shop/${review.product_id}`}
          state={{ shopSearch: search }}
        >
          {actionText(
            t("priceAlerts.openProduct", { defaultValue: "Open product" }),
          )}
        </Link>
      )}
    </div>
  );
}

function StatusLine({
  data,
  alerts,
}: {
  data: PriceSync;
  alerts: number;
}): ReactNode {
  const { t, i18n, locale, formatNumber } = useI18n("shop");
  const run = data.last_run;
  return (
    <div className="quiet">
      <p>
        {alerts
          ? t("priceAlerts.attentionCount", {
              defaultValue_one: "{{amount}} needs attention.",
              defaultValue: "{{amount}} need attention.",
              count: alerts,
              amount: formatNumber(alerts),
            })
          : t("priceAlerts.noAttention", {
              defaultValue: "No items need your attention.",
            })}{" "}
        {data.configured
          ? t("priceAlerts.checksEvery", {
              defaultValue: "Checks every {{interval}}.",
              interval: intervalLabel(data.interval_minutes, t, locale),
            })
          : t("priceAlerts.automaticChecksOff", {
              defaultValue: "Automatic supplier checks are off.",
            })}
      </p>
      {run?.state === "running" && (
        <p role="status">
          <Trans
            i18n={i18n}
            ns="shop"
            i18nKey="priceAlerts.syncingSince"
            defaults="Syncing supplier offers (started <time/>)."
            components={{
              time: (
                <time dateTime={run.started_at}>
                  {clockTime(run.started_at, locale)}
                </time>
              ),
            }}
          />
        </p>
      )}
      {(run?.state === "failed" || (run?.failed ?? 0) > 0) && (
        <p className="price-run-failed">
          {run?.state === "complete"
            ? t("priceAlerts.someOffersUnchecked", {
                defaultValue:
                  "Some supplier offers couldn\u2019t be checked. They will be retried.",
              })
            : run?.issue === "supplier_unavailable"
              ? t("priceAlerts.supplierUnchecked", {
                  defaultValue: "Couldn\u2019t check the supplier.",
                })
              : t("priceAlerts.syncIncomplete", {
                  defaultValue: "The last sync did not finish.",
                })}{" "}
          {t("priceAlerts.confirmedPricesKept", {
            defaultValue:
              "Last confirmed prices and availability holds are kept.",
          })}
        </p>
      )}
      <p>
        {data.last_success_at ? (
          <>
            <Trans
              i18n={i18n}
              ns="shop"
              i18nKey="priceAlerts.lastSuccessfulSync"
              defaults="Last successful sync: <time/>."
              components={{ time: <When iso={data.last_success_at} /> }}
            />
          </>
        ) : (
          t("priceAlerts.noSuccessfulSync", {
            defaultValue: "No successful sync recorded yet.",
          })
        )}
        {data.next_check_at && (
          <>
            {" "}
            <Trans
              i18n={i18n}
              ns="shop"
              i18nKey="priceAlerts.nextCheck"
              defaults="Next check: <time/>."
              components={{ time: <When iso={data.next_check_at} /> }}
            />
          </>
        )}
      </p>
    </div>
  );
}

/** Supplier price alerts lead the admin Shop products page (decisions D1–D17). */
export function PriceChecks({
  search,
  onChanged,
  children,
}: {
  search: string;
  onChanged?: () => void;
  children?: ReactNode;
}) {
  const { t, locale, i18n, formatNumber } = useI18n("shop");
  const resource = useResource("/admin/shop/price-sync", priceSyncSchema);
  const [section, setSection] = useState("products");
  const [selected, setSelected] = useState<string | null>(null);
  const tabsId = useId();
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null),
    titles = useRef(new Map<string, HTMLHeadingElement>()),
    errors = useRef(new Map<string, HTMLElement>()),
    reloadButton = useRef<HTMLButtonElement>(null);
  const [focusRequest, setFocusRequest] = useState<{
    target: string;
    n: number;
  } | null>(null);
  const focusOn = (target: string) => {
    setFocusRequest((current) => ({ target, n: (current?.n ?? 0) + 1 }));
  };
  const [removed, setRemoved] = useState<string[]>([]),
    [busy, setBusy] = useState(""),
    [failure, setFailure] = useState<{
      id: string;
      error: unknown;
      conflict: boolean;
    } | null>(null),
    [message, setMessage] = useState<Message>(""),
    [reloading, setReloading] = useState(false),
    [syncing, setSyncing] = useState(false),
    [syncError, setSyncError] = useState<unknown>(null);
  const data = resource.data;
  const shown = data
    ? bySeverity(
        data.attention.filter(
          (item) =>
            item.attention === "open" && !removed.includes(item.product_id),
        ),
      )
    : [];
  const hiddenLocally = data
    ? data.attention.filter((item) => removed.includes(item.product_id)).length
    : 0;
  const count = Math.max(0, (data?.attention_count ?? 0) - hiddenLocally);
  useEffect(() => {
    const target = focusRequest?.target;
    if (!target) return;
    if (target === "heading") heading.current?.focus();
    else if (target === "reload") reloadButton.current?.focus();
    else if (target.startsWith("error:"))
      errors.current.get(target.slice(6))?.focus();
    else titles.current.get(target)?.focus();
  }, [focusRequest]);
  if (reloading && !resource.loading) {
    setSelected(null);
    setReloading(false);
    setFailure(null);
    setRemoved([]);
    setMessage(
      makeMessage("shop:priceAlerts.alertsReloaded", {
        defaultValue: "Alerts reloaded.",
      }),
    );
    focusOn("heading");
  }
  async function act(review: PriceReview, kind: "keep" | "dismiss") {
    if (busy) return;
    setBusy(review.product_id);
    setFailure(null);
    try {
      await acknowledge(review);
      setSelected(null);
      const index = shown.indexOf(review);
      const next = shown[index + 1] ?? shown[index - 1];
      setRemoved((values) => [...values, review.product_id]);
      const title =
        review.title ||
        makeMessage("shop:priceAlerts.untitledProductLower", {
          defaultValue: "untitled product",
        });
      setMessage(
        kind === "keep"
          ? makeMessage("shop:priceAlerts.keptProductPrice", {
              defaultValue: "Kept your price for {{title}}.",
              title: title,
            })
          : makeMessage("shop:priceAlerts.dismissedProductAlert", {
              defaultValue: "Alert dismissed for {{title}}.",
              title: title,
            }),
      );
      focusOn(next ? next.product_id : "heading");
      resource.reload();
      onChanged?.();
    } catch (error) {
      const stale = conflict(error);
      setFailure({ id: review.product_id, error, conflict: stale });
      focusOn(stale ? "reload" : "error:" + review.product_id);
    } finally {
      setBusy("");
    }
  }
  async function syncNow() {
    if (syncing) return;
    setSyncing(true);
    setSyncError(null);
    setMessage("");
    try {
      await post("/admin/shop/price-sync", {}, queuedSyncSchema);
      setMessage(
        makeMessage("shop:priceAlerts.supplierSyncQueuedReloadStatusToSee", {
          defaultValue:
            "Supplier sync queued. Reload status to see the results.",
        }),
      );
      resource.reload();
      onChanged?.();
    } catch (error) {
      setSyncError(error);
    } finally {
      setSyncing(false);
    }
  }
  const prominent = count > 0;
  const recent = data?.repriced ?? [];
  const hint = shown.some((item) =>
    ["override_changed", "requirements_changed", "needs_refresh"].includes(
      item.status,
    ),
  );
  // K4 (round 11): until the supplier checks first answer, one skeleton is
  // painted and the summary, tabs and list wait hidden (still mounted, so
  // the list's own read starts at once). The summary grew from one line to
  // several and pushed the list down (CLS 0.05–0.14 before).
  const waiting = !!children && !data && !resource.error;
  return (
    <>
      {waiting && (
        <ListSkeleton
          label={t("priceAlerts.loadingSupplierChecks", {
            defaultValue: "Loading supplier checks…",
          })}
          variant="rows"
        />
      )}
      {children && (
        <div hidden={waiting}>
          <section
            className="shop-attention-summary"
            aria-label={t("priceAlerts.supplierCheckSummary", {
              defaultValue: "Supplier check summary",
            })}
          >
            {data && <StatusLine data={data} alerts={count} />}
            {!data && !!resource.error && (
              <>
                <ErrorNotice
                  error={resource.error}
                  message={t("priceAlerts.checksLoadFailed", {
                    defaultValue: "Supplier checks couldn't be loaded.",
                  })}
                />
                <Action variant="secondary" onClick={resource.reload}>
                  {t("priceAlerts.retrySupplierChecks", {
                    defaultValue: "Retry supplier checks",
                  })}
                </Action>
              </>
            )}
            {shown.some((review) =>
              belowCost(review.selling_minor, review.supplier_total),
            ) && (
              <p className="price-below-cost">
                {t("priceAlerts.someListedSellingPricesAreBelowSupplier", {
                  defaultValue:
                    "Some listed selling prices are below supplier cost. Review the affected products before keeping those prices.",
                })}
              </p>
            )}
            {shown.some(
              (review) => review.status === "requirements_changed",
            ) && (
              <p>
                {t("priceAlerts.supplierDeliveryRequirementsNeedReview", {
                  defaultValue: "Supplier delivery requirements need review.",
                })}
              </p>
            )}
            {count > 0 && (
              <Action
                variant="secondary"
                onClick={() => {
                  setSection("attention");
                }}
              >
                {t("priceAlerts.reviewIssues", {
                  defaultValue_one: "Review {{amount}} issue",
                  defaultValue: "Review {{amount}} issues",
                  count,
                  amount: formatNumber(count),
                })}
              </Action>
            )}
          </section>
          {/* SegmentedControl (§6.3): two views of this page, switched in
              place; not navigation. */}
          <SegmentedControl
            className="shop-product-sections"
            label={t("priceAlerts.shopProductSections", {
              defaultValue: "Shop product sections",
            })}
            value={section}
            onChange={setSection}
            options={[
              {
                value: "products",
                label: t("priceAlerts.products", { defaultValue: "Products" }),
                controls: tabsId + "-products",
              },
              {
                value: "attention",
                label: t("priceAlerts.needsAttentionCount", {
                  defaultValue: "Needs attention ({{amount}})",
                  amount: formatNumber(count),
                }),
                controls: tabsId + "-attention",
              },
            ]}
          />
          <div
            id={tabsId + "-products"}
            className="price-checks-products"
            hidden={section !== "products"}
          >
            {children}
          </div>
        </div>
      )}
      <section
        id={tabsId + "-attention"}
        hidden={!!children && section !== "attention"}
        className="price-checks"
        data-prominent={prominent ? "true" : undefined}
        aria-labelledby={headingId}
      >
        <h2 id={headingId} ref={heading} tabIndex={-1}>
          {t("priceAlerts.supplierChecks", { defaultValue: "Supplier checks" })}
        </h2>
        {!children && data && <StatusLine data={data} alerts={count} />}
        {data?.configured && (
          <>
            <div className="price-actions">
              <Button
                variant="secondary"
                busy={syncing}
                busyLabel={t("priceAlerts.queueing", {
                  defaultValue: "Queueing…",
                })}
                onClick={() => void syncNow()}
              >
                {t("priceAlerts.syncNow", { defaultValue: "Sync now" })}
              </Button>
              <button
                type="button"
                className="ui-button"
                data-variant="secondary"
                disabled={resource.loading}
                onClick={() => {
                  resource.reload();
                  onChanged?.();
                }}
              >
                {t("priceAlerts.reloadStatus", {
                  defaultValue: "Reload status",
                })}
              </button>
            </div>
            <p className="quiet">
              {t(
                "priceAlerts.appliesAutomaticUpdatesToEligibleMarkupListings",
                {
                  defaultValue:
                    "Applies automatic updates to eligible markup listings. Fixed prices stay unchanged.",
                },
              )}
            </p>
          </>
        )}
        {!!syncError && (
          <ErrorNotice
            error={syncError}
            message={t("priceAlerts.syncStartFailed", {
              defaultValue: "Supplier sync could not be started.",
            })}
          />
        )}
        {count > 0 && (
          <h3>
            {t("priceAlerts.needsAttentionCount", {
              defaultValue: "Needs attention ({{amount}})",
              amount: formatNumber(count),
            })}
          </h3>
        )}
        {!data && resource.loading && (
          <p role="status" className="quiet">
            {t("priceAlerts.loadingSupplierChecks", {
              defaultValue: "Loading supplier checks…",
            })}
          </p>
        )}
        {!data && !!resource.error && (
          <>
            <ErrorNotice
              error={resource.error}
              message={t("priceAlerts.checksLoadFailed", {
                defaultValue: "Supplier checks couldn't be loaded.",
              })}
            />
            <Action variant="secondary" onClick={resource.reload}>
              {t("priceAlerts.retrySupplierChecks", {
                defaultValue: "Retry supplier checks",
              })}
            </Action>
          </>
        )}
        <p role="status" className="ui-feedback price-feedback">
          {resolveMessage(message, t, locale)}
        </p>
        {shown.length > 0 && (
          <ul className="price-alerts">
            {shown.map((review) => {
              const badge = priceBadge(review.status, t);
              const title =
                review.title ||
                t("priceAlerts.untitledProduct", {
                  defaultValue: "Untitled product",
                });
              const own = failure?.id === review.product_id ? failure : null;
              return (
                <li key={review.product_id}>
                  {badge && (
                    <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                  )}
                  <h3
                    tabIndex={-1}
                    ref={(node) => {
                      if (node) titles.current.set(review.product_id, node);
                      else titles.current.delete(review.product_id);
                    }}
                  >
                    {title}
                  </h3>
                  <p className="quiet">
                    <Trans
                      i18n={i18n}
                      ns="shop"
                      i18nKey="priceAlerts.stateSince"
                      defaults="{{game}} · {{state}} · since <time/>"
                      values={{
                        game: review.game,
                        state: productStateLabel(review.state, t),
                      }}
                      components={{
                        time: (
                          <When iso={review.detected_at ?? review.checked_at} />
                        ),
                      }}
                    />
                  </p>
                  {children ? (
                    <>
                      <button
                        type="button"
                        className="ui-button"
                        aria-haspopup="dialog"
                        aria-label={t("priceAlerts.reviewTitle", {
                          defaultValue: "Review {{title}}",
                          title: title,
                        })}
                        onClick={() => {
                          setSelected(review.product_id);
                        }}
                      >
                        <Trans
                          i18n={i18n}
                          ns="shop"
                          i18nKey="priceAlerts.reviewProduct"
                          defaults="Review<hidden> {{title}}</hidden>"
                          values={{ title }}
                          components={{ hidden: <Hidden /> }}
                        />
                      </button>
                      <WorkspaceDialog
                        money
                        open={selected === review.product_id}
                        title={title}
                        onClose={() => {
                          setSelected(null);
                        }}
                        busy={busy === review.product_id}
                        fallbackFocus={heading}
                      >
                        {selected === review.product_id && (
                          <>
                            <p>{alertBody(review, t, locale)}</p>
                            <AutomationStatus review={review} body={false} />
                            <Amounts review={review} />
                            {own && (
                              <div
                                className="price-error"
                                tabIndex={-1}
                                ref={(node) => {
                                  if (node)
                                    errors.current.set(review.product_id, node);
                                  else errors.current.delete(review.product_id);
                                }}
                              >
                                <ErrorNotice
                                  error={own.error}
                                  message={
                                    own.conflict
                                      ? t(
                                          "priceAlerts.thisAlertChangedSinceYouLoadedIt",
                                          {
                                            defaultValue:
                                              "This alert changed since you loaded it.",
                                          },
                                        )
                                      : undefined
                                  }
                                />
                                {own.conflict && (
                                  <button
                                    type="button"
                                    className="ui-button"
                                    ref={reloadButton}
                                    onClick={() => {
                                      setReloading(true);
                                      resource.reload();
                                    }}
                                  >
                                    {t("priceAlerts.reloadAlerts", {
                                      defaultValue: "Reload alerts",
                                    })}
                                  </button>
                                )}
                              </div>
                            )}
                            <Actions
                              review={review}
                              busy={busy === review.product_id}
                              locked={!!own?.conflict}
                              search={search}
                              act={(kind) => void act(review, kind)}
                            />
                          </>
                        )}
                      </WorkspaceDialog>
                    </>
                  ) : (
                    <>
                      <p>{alertBody(review, t, locale)}</p>
                      <AutomationStatus review={review} body={false} />
                      <Amounts review={review} />
                      {own && (
                        <div
                          className="price-error"
                          tabIndex={-1}
                          ref={(node) => {
                            if (node)
                              errors.current.set(review.product_id, node);
                            else errors.current.delete(review.product_id);
                          }}
                        >
                          <ErrorNotice
                            error={own.error}
                            message={
                              own.conflict
                                ? t(
                                    "priceAlerts.thisAlertChangedSinceYouLoadedIt",
                                    {
                                      defaultValue:
                                        "This alert changed since you loaded it.",
                                    },
                                  )
                                : undefined
                            }
                          />
                          {own.conflict && (
                            <button
                              type="button"
                              className="ui-button"
                              ref={reloadButton}
                              onClick={() => {
                                setReloading(true);
                                resource.reload();
                              }}
                            >
                              {t("priceAlerts.reloadAlerts", {
                                defaultValue: "Reload alerts",
                              })}
                            </button>
                          )}
                        </div>
                      )}
                      <Actions
                        review={review}
                        busy={busy === review.product_id}
                        locked={!!own?.conflict}
                        search={search}
                        act={(kind) => void act(review, kind)}
                      />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {count > shown.length && shown.length > 0 && (
          <p className="quiet">
            {t("priceAlerts.oldestAlerts", {
              defaultValue: "Showing the {{shown}} oldest of {{total}} alerts.",
              shown: formatNumber(shown.length),
              total: formatNumber(count),
            })}
          </p>
        )}
        {hint && (
          <p className="quiet price-hint">
            {t("priceAlerts.refreshHint", { defaultValue: refreshHintDefault })}
          </p>
        )}
        {!!data?.automatic.length && (
          <Disclosure
            className="price-recent"
            summary={
              <>
                {t("priceAlerts.automaticUpdateCount", {
                  defaultValue: "Automatic updates ({{amount}})",
                  amount: formatNumber(data.automatic_count),
                })}
              </>
            }
          >
            <ul>
              {data.automatic.map((review) => (
                <li key={review.product_id}>
                  <Link
                    to={`/admin/shop/${review.product_id}`}
                    state={{ shopSearch: search }}
                  >
                    {review.title ||
                      t("priceAlerts.untitledProduct", {
                        defaultValue: "Untitled product",
                      })}
                  </Link>
                  <p className="quiet">
                    {review.game} ·{" "}
                    {review.state === "paused"
                      ? t("priceAlerts.pausedByStaff", {
                          defaultValue: "Paused by staff",
                        })
                      : productStateLabel(review.state, t)}
                  </p>
                  <AutomationStatus review={review} />
                </li>
              ))}
            </ul>
            {data.automatic_count > data.automatic.length && (
              <p className="quiet">
                {t("priceAlerts.showingOffers", {
                  defaultValue: "Showing {{shown}} of {{total}} offers.",
                  shown: formatNumber(data.automatic.length),
                  total: formatNumber(data.automatic_count),
                })}
              </p>
            )}
          </Disclosure>
        )}
        {recent.length > 0 && (
          <Disclosure
            className="price-recent"
            summary={
              <>
                {t("priceAlerts.recentUpdateCount", {
                  defaultValue:
                    "Recent automatic updates \u00b7 last 7 days ({{amount}})",
                  amount: formatNumber(recent.length),
                })}
              </>
            }
          >
            <ul>
              {recent.map((review) => (
                <li key={review.product_id}>
                  <Link
                    to={`/admin/shop/${review.product_id}`}
                    state={{ shopSearch: search }}
                  >
                    {review.title ||
                      t("priceAlerts.untitledProduct", {
                        defaultValue: "Untitled product",
                      })}
                  </Link>
                  <p className="quiet">
                    {review.game}
                    {(review.automation?.last_action_at ??
                      review.repriced_at) && (
                      <>
                        {" · "}
                        <When
                          iso={
                            review.automation?.last_action_at ??
                            review.repriced_at ??
                            review.checked_at
                          }
                        />
                      </>
                    )}
                  </p>
                  {review.automation?.last_action &&
                  review.automation.last_action !== "price_updated" ? (
                    <p>{automaticAction(review.automation.last_action, t)}</p>
                  ) : (
                    <>
                      <p>
                        <Trans
                          i18n={i18n}
                          ns="shop"
                          i18nKey="priceAlerts.customerPriceChanged"
                          defaults="Customer price {{before}}<arrow/>{{after}}"
                          values={{
                            before: usdCents(
                              review.repriced_from_minor,
                              t,
                              locale,
                            ),
                            after: usdCents(
                              review.repriced_to_minor,
                              t,
                              locale,
                            ),
                          }}
                          components={{ arrow: <Arrow /> }}
                        />
                      </p>
                      <p className="quiet">
                        {costLabel(review.quantity, t, locale)}{" "}
                        {usdDecimal(review.repriced_from_total, t, locale)}
                        <Arrow />
                        {usdDecimal(review.repriced_to_total, t, locale)}
                      </p>
                    </>
                  )}
                </li>
              ))}
            </ul>
            {recent.length >= 20 && (
              <p className="quiet">
                {t("priceAlerts.latest20Shown", {
                  defaultValue: "Latest 20 shown.",
                })}
              </p>
            )}
          </Disclosure>
        )}
      </section>
    </>
  );
}

/** Product row badges (D18). Acknowledged alerts carry no badge. */
export function PriceBadges({
  status,
  attention,
  repricedAt,
  supplierHold,
}: {
  status?: PriceReview["status"] | undefined;
  attention?: PriceReview["attention"] | undefined;
  repricedAt?: string | undefined;
  supplierHold?: string | undefined;
}) {
  const { t, i18n } = useI18n("shop");
  const badge = attention === "open" && status ? priceBadge(status, t) : null;
  const holdLabel =
    supplierHold === "recovering"
      ? t("priceAlerts.confirmingAvailability", {
          defaultValue: "Confirming availability",
        })
      : supplierHold === "unreleased" || supplierHold === "availability_pending"
        ? t("priceAlerts.availabilityCheckPending", {
            defaultValue: "Availability check pending",
          })
        : supplierHold === "unavailable"
          ? t("priceAlerts.supplierHold", { defaultValue: "Supplier hold" })
          : "";
  if (!badge && !repricedAt && !holdLabel) return null;
  return (
    <p className="price-badges">
      {badge && <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>}
      {!badge && holdLabel && (
        <StatusBadge tone="neutral">{holdLabel}</StatusBadge>
      )}
      {repricedAt && (
        <StatusBadge tone="info">
          <span>
            <Trans
              i18n={i18n}
              ns="shop"
              i18nKey="priceAlerts.priceUpdatedAt"
              defaults="Price updated <time/>"
              components={{ time: <When iso={repricedAt} date /> }}
            />
          </span>
        </StatusBadge>
      )}
    </p>
  );
}

/** In-editor notice (D19) shown above the toolbar in every section. */
export function EditorPriceNotice({
  review,
  onChanged,
}: {
  review: PriceReview | undefined;
  onChanged: () => void;
}) {
  const { t, locale, i18n } = useI18n("shop");
  const headingId = useId();
  const [now] = useState(() => Date.now());
  const [done, setDone] = useState(""),
    [busy, setBusy] = useState(false),
    [failure, setFailure] = useState<unknown>(null);
  const feedback = useRef<HTMLParagraphElement>(null),
    error = useRef<HTMLDivElement>(null),
    pending = useRef<"feedback" | "error" | null>(null);
  useEffect(() => {
    const target = pending.current;
    pending.current = null;
    if (target === "feedback") feedback.current?.focus();
    if (target === "error") error.current?.focus();
  });
  if (done)
    return (
      <Feedback feedbackRef={feedback}>
        {done === "keep"
          ? t("priceAlerts.yourPriceWasKept", {
              defaultValue: "Your price was kept.",
            })
          : t("priceAlerts.alertDismissed", {
              defaultValue: "Alert dismissed.",
            })}
      </Feedback>
    );
  if (!review) return null;
  if (review.attention !== "open") {
    if (review.automation)
      return (
        <section
          className="price-checks price-editor"
          aria-labelledby={headingId}
        >
          <h2 id={headingId} className="section-heading">
            {t("priceAlerts.supplierStatus", {
              defaultValue: "Supplier status",
            })}
          </h2>
          <AutomationStatus review={review} />
        </section>
      );
    if (
      !review.repriced_at ||
      now - new Date(review.repriced_at).getTime() > recentWindow
    )
      return null;
    return (
      <p className="quiet price-editor-recent">
        <Trans
          i18n={i18n}
          ns="shop"
          i18nKey="priceAlerts.priceUpdatedAutomatically"
          defaults="Price updated automatically on <time/> ({{before}}<arrow/>{{after}})."
          values={{
            before: usdCents(review.repriced_from_minor, t, locale),
            after: usdCents(review.repriced_to_minor, t, locale),
          }}
          components={{
            time: <When iso={review.repriced_at} />,
            arrow: <Arrow />,
          }}
        />
      </p>
    );
  }
  const badge = priceBadge(review.status, t);
  async function act(kind: "keep" | "dismiss") {
    if (busy || !review) return;
    setBusy(true);
    setFailure(null);
    try {
      await acknowledge(review);
      setDone(kind);
      pending.current = "feedback";
      onChanged();
    } catch (cause) {
      setFailure(cause);
      pending.current = "error";
    } finally {
      setBusy(false);
    }
  }
  const hint = [
    "override_changed",
    "requirements_changed",
    "needs_refresh",
  ].includes(review.status);
  return (
    <section
      className="price-checks price-editor"
      data-prominent="true"
      aria-labelledby={headingId}
    >
      <h2 id={headingId} className="section-heading">
        {badge?.label ??
          t("priceAlerts.supplierPrice", { defaultValue: "Supplier price" })}
      </h2>
      <p>
        {alertBody(review, t, locale)}
        {hint && (
          <>
            {" "}
            {t("priceAlerts.refreshHint", { defaultValue: refreshHintDefault })}
          </>
        )}
      </p>
      <AutomationStatus review={review} body={false} />
      <Amounts review={review} />
      {!!failure && (
        <div className="price-error" tabIndex={-1} ref={error}>
          <ErrorNotice
            error={failure}
            message={
              conflict(failure)
                ? t("priceAlerts.thisAlertChangedSinceYouLoadedIt2", {
                    defaultValue:
                      "This alert changed since you loaded it. Refresh the product.",
                  })
                : undefined
            }
          />
        </div>
      )}
      <Actions
        review={review}
        busy={busy}
        search=""
        product={false}
        act={(kind) => void act(kind)}
      />
    </section>
  );
}
