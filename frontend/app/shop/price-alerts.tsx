import { WorkspaceDialog } from "../ui/detail-dialog";
import { AutomationStatus } from "./automation-status";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { Feedback } from "../ui/feedback";
import { StatusBadge } from "../ui/primitives";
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
const refreshHint =
  "To change a fixed price or refresh a product: open it in the supplier catalog, save any change, choose Refresh draft from supplier settings, then publish the new draft.";

function Hidden({ children }: { children: ReactNode }) {
  return <span className="ui-visually-hidden">{children}</span>;
}
function When({ iso, date = false }: { iso: string; date?: boolean }) {
  return <time dateTime={iso}>{date ? shortDate(iso) : shortTime(iso)}</time>;
}
function Arrow() {
  return (
    <>
      <span aria-hidden="true"> → </span>
      <Hidden> to </Hidden>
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
  if (!showAmounts(review)) return null;
  return (
    <>
      <dl className="price-amounts">
        <div>
          <dt>{costLabel(review.quantity)}</dt>
          <dd>
            {usdDecimal(review.baseline_total)}
            <Arrow />
            {usdDecimal(review.supplier_total)}
          </dd>
        </div>
        <div>
          <dt>Your price</dt>
          <dd>{usdCents(review.selling_minor)}</dd>
        </div>
      </dl>
      {belowCost(review.selling_minor, review.supplier_total) && (
        <p className="price-below-cost">
          Your price is below the new supplier cost.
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
  const title = review.title || "untitled product";
  const suffix = <Hidden> for {title}</Hidden>;
  const supplier = (label: string, primary: boolean) => (
    <Link
      key="supplier"
      className="ui-button"
      data-variant={primary ? undefined : "secondary"}
      to={supplierLink(review)}
    >
      {label}
      {suffix}
    </Link>
  );
  const button = (kind: "keep" | "dismiss", primary: boolean) => (
    <button
      key={kind}
      type="button"
      className="ui-button"
      data-variant={primary ? undefined : "secondary"}
      disabled={busy || locked}
      onClick={() => {
        act(kind);
      }}
    >
      {kind === "keep"
        ? busy
          ? "Keeping…"
          : "Keep my price"
        : busy
          ? "Dismissing…"
          : "Dismiss"}
      {suffix}
    </button>
  );
  let items: ReactNode[];
  switch (review.status) {
    case "override_changed":
      items = belowCost(review.selling_minor, review.supplier_total)
        ? [supplier("Change fixed price", true), button("keep", false)]
        : [button("keep", true), supplier("Change fixed price", false)];
      break;
    case "requirements_changed":
      items = [supplier("Review requirements", true)];
      break;
    case "needs_refresh":
      items = [
        <Link
          key="publication"
          className="ui-button"
          to={`/admin/shop/${review.product_id}?section=publication`}
          state={{ shopSearch: search }}
        >
          Review publication{suffix}
        </Link>,
      ];
      break;
    case "unavailable":
      items = [
        supplier("Open in supplier catalog", true),
        button("dismiss", false),
      ];
      break;
    default:
      items = [button("dismiss", true)];
  }
  if (
    review.automation?.hold &&
    !["needs_refresh", "requirements_changed"].includes(review.automation.hold)
  )
    items = [supplier("Open in supplier catalog", false)];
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
          Open product
          {suffix}
        </Link>
      )}
    </div>
  );
}

function statusLine(data: PriceSync, alerts: number): ReactNode {
  const run = data.last_run;
  return (
    <div className="quiet">
      <p>
        {alerts
          ? `${String(alerts)} need attention.`
          : "No items need your attention."}{" "}
        {data.configured
          ? `Checks every ${intervalLabel(data.interval_minutes)}.`
          : "Automatic supplier checks are off."}
      </p>
      {run?.state === "running" && (
        <p role="status">
          Syncing supplier offers (started{" "}
          <time dateTime={run.started_at}>{clockTime(run.started_at)}</time>).
        </p>
      )}
      {(run?.state === "failed" || (run?.failed ?? 0) > 0) && (
        <p className="price-run-failed">
          {run?.state === "complete"
            ? "Some supplier offers couldn’t be checked. They will be retried."
            : run?.issue === "supplier_unavailable"
              ? "Couldn’t check the supplier."
              : "The last sync did not finish."}{" "}
          Last confirmed prices and availability holds are kept.
        </p>
      )}
      <p>
        {data.last_success_at ? (
          <>
            Last successful sync: <When iso={data.last_success_at} />.
          </>
        ) : (
          "No successful sync recorded yet."
        )}
        {data.next_check_at && (
          <>
            {" "}
            Next check: <When iso={data.next_check_at} />.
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
    [message, setMessage] = useState(""),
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
    setMessage("Alerts reloaded.");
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
      const title = review.title || "untitled product";
      setMessage(
        kind === "keep"
          ? `Kept your price for ${title}.`
          : `Alert dismissed for ${title}.`,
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
      setMessage("Supplier sync queued. Reload status to see the results.");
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
        <ListSkeleton label="Loading supplier checks…" variant="rows" />
      )}
      {children && (
        <div hidden={waiting}>
          <section
            className="shop-attention-summary"
            aria-label="Supplier check summary"
          >
            {data && statusLine(data, count)}
            {!data && !!resource.error && (
              <>
                <ErrorNotice
                  error={resource.error}
                  message="Supplier checks couldn't be loaded."
                />
                <Action variant="secondary" onClick={resource.reload}>
                  Retry supplier checks
                </Action>
              </>
            )}
            {shown.some((review) =>
              belowCost(review.selling_minor, review.supplier_total),
            ) && (
              <p className="price-below-cost">
                Some listed selling prices are below supplier cost. Review the
                affected products before keeping those prices.
              </p>
            )}
            {shown.some(
              (review) => review.status === "requirements_changed",
            ) && <p>Supplier delivery requirements need review.</p>}
            {count > 0 && (
              <Action
                variant="secondary"
                onClick={() => {
                  setSection("attention");
                }}
              >
                Review {count} {count === 1 ? "issue" : "issues"}
              </Action>
            )}
          </section>
          {/* SegmentedControl (§6.3): two views of this page, switched in
              place; not navigation. */}
          <SegmentedControl
            className="shop-product-sections"
            label="Shop product sections"
            value={section}
            onChange={setSection}
            options={[
              {
                value: "products",
                label: "Products",
                controls: tabsId + "-products",
              },
              {
                value: "attention",
                label: `Needs attention (${String(count)})`,
                controls: tabsId + "-attention",
              },
            ]}
          />
          <div id={tabsId + "-products"} hidden={section !== "products"}>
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
          Supplier checks
        </h2>
        {!children && data && statusLine(data, count)}
        {data?.configured && (
          <>
            <div className="price-actions">
              <button
                type="button"
                className="ui-button"
                disabled={syncing}
                onClick={() => void syncNow()}
              >
                {syncing ? "Queueing…" : "Sync now"}
              </button>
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
                Reload status
              </button>
            </div>
            <p className="quiet">
              Applies automatic updates to eligible markup listings. Fixed
              prices stay unchanged.
            </p>
          </>
        )}
        {!!syncError && (
          <ErrorNotice
            error={syncError}
            message="Supplier sync could not be started."
          />
        )}
        {count > 0 && <h3>Needs attention ({String(count)})</h3>}
        {!data && resource.loading && (
          <p role="status" className="quiet">
            Loading supplier checks…
          </p>
        )}
        {!data && !!resource.error && (
          <>
            <ErrorNotice
              error={resource.error}
              message="Supplier checks couldn't be loaded."
            />
            <Action variant="secondary" onClick={resource.reload}>
              Retry supplier checks
            </Action>
          </>
        )}
        <p role="status" className="ui-feedback price-feedback">
          {message}
        </p>
        {shown.length > 0 && (
          <ul className="price-alerts">
            {shown.map((review) => {
              const badge = priceBadge(review.status);
              const title = review.title || "Untitled product";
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
                    {review.game} · {review.state} · since{" "}
                    <When iso={review.detected_at ?? review.checked_at} />
                  </p>
                  {children ? (
                    <>
                      <button
                        type="button"
                        className="ui-button"
                        aria-haspopup="dialog"
                        aria-label={`Review ${title}`}
                        onClick={() => {
                          setSelected(review.product_id);
                        }}
                      >
                        Review<Hidden> {title}</Hidden>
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
                            <p>{alertBody(review)}</p>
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
                                      ? "This alert changed since you loaded it."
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
                                    Reload alerts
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
                      <p>{alertBody(review)}</p>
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
                                ? "This alert changed since you loaded it."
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
                              Reload alerts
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
            Showing the {String(shown.length)} oldest of {String(count)} alerts.
          </p>
        )}
        {hint && <p className="quiet price-hint">{refreshHint}</p>}
        {!!data?.automatic.length && (
          <Disclosure
            className="price-recent"
            summary={<>Automatic updates ({String(data.automatic_count)})</>}
          >
            <ul>
              {data.automatic.map((review) => (
                <li key={review.product_id}>
                  <Link
                    to={`/admin/shop/${review.product_id}`}
                    state={{ shopSearch: search }}
                  >
                    {review.title || "Untitled product"}
                  </Link>
                  <p className="quiet">
                    {review.game} ·{" "}
                    {review.state === "paused"
                      ? "Paused by staff"
                      : review.state}
                  </p>
                  <AutomationStatus review={review} />
                </li>
              ))}
            </ul>
            {data.automatic_count > data.automatic.length && (
              <p className="quiet">
                Showing {String(data.automatic.length)} of{" "}
                {String(data.automatic_count)} offers.
              </p>
            )}
          </Disclosure>
        )}
        {recent.length > 0 && (
          <Disclosure
            className="price-recent"
            summary={
              <>
                Recent automatic updates · last 7 days ({String(recent.length)})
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
                    {review.title || "Untitled product"}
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
                    <p>{automaticAction(review.automation.last_action)}</p>
                  ) : (
                    <>
                      <p>
                        Customer price {usdCents(review.repriced_from_minor)}
                        <Arrow />
                        {usdCents(review.repriced_to_minor)}
                      </p>
                      <p className="quiet">
                        {costLabel(review.quantity)}{" "}
                        {usdDecimal(review.repriced_from_total)}
                        <Arrow />
                        {usdDecimal(review.repriced_to_total)}
                      </p>
                    </>
                  )}
                </li>
              ))}
            </ul>
            {recent.length >= 20 && <p className="quiet">Latest 20 shown.</p>}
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
  const badge = attention === "open" && status ? priceBadge(status) : null;
  const holdLabel =
    supplierHold === "recovering"
      ? "Confirming availability"
      : supplierHold === "unreleased" || supplierHold === "availability_pending"
        ? "Availability check pending"
        : supplierHold === "unavailable"
          ? "Supplier hold"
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
            Price updated <When iso={repricedAt} date />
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
        {done === "keep" ? "Your price was kept." : "Alert dismissed."}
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
            Supplier status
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
        Price updated automatically on <When iso={review.repriced_at} /> (
        {usdCents(review.repriced_from_minor)}
        <Arrow />
        {usdCents(review.repriced_to_minor)}).
      </p>
    );
  }
  const badge = priceBadge(review.status);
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
        {badge?.label ?? "Supplier price"}
      </h2>
      <p>
        {alertBody(review)}
        {hint && <> {refreshHint}</>}
      </p>
      <AutomationStatus review={review} body={false} />
      <Amounts review={review} />
      {!!failure && (
        <div className="price-error" tabIndex={-1} ref={error}>
          <ErrorNotice
            error={failure}
            message={
              conflict(failure)
                ? "This alert changed since you loaded it. Refresh the product."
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
