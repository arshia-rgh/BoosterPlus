import { useI18n } from "../i18n/provider";
import { useEffect, useRef } from "react";
import { useSearchParams } from "../portal-router";
import { activePortal, sessionEventMatches } from "../identity/portal";
import { useResource } from "./resource";
import {
  listingSchema,
  orderStatusName,
  paymentStateName,
  stateOption,
  states,
} from "./model";
import { productName } from "./product-names";
import { ListFilters, type FilterValues } from "../ui/list-filters";
import { IdentityRef } from "../ui/identity-ref";
import { ListPill, type ListTone, StaffRefresh } from "../ui/list-rows";
import {
  DataTable,
  SavedViews,
  TablePagination,
  localDateTime,
  useUrlSort,
  type Column,
} from "../ui/data-table";
import { formatWaiting } from "../ui/format";
import { useMinuteClock } from "../ui/local-time";
import { errorMessage } from "../identity/api";
import { matchOrderView, orderViews, orderViewLabel } from "./admin-views";
import { createTranslator, type Translator } from "../i18n/runtime";
import "./admin-workspace.css";

type Order = ReturnType<typeof listingSchema.parse>["orders"][number];
const filterKeys = [
  "search",
  "state",
  "game",
  "kind",
  "customer",
  "assigned",
  "from",
  "to",
] as const;
// Only order IDs and where their row sat on screen, never form bodies.
// Cleared at every identity boundary.
type Anchor = { id: string; top: number };
const anchors = new Map<string, Anchor>();

/** The row, or its card below 1024: whichever is shown. */
function shownRow(id: string) {
  const matches = [
    ...document.querySelectorAll<HTMLElement>(
      `[data-order-id="${CSS.escape(id)}"]`,
    ),
  ];
  return (
    matches.find((element) => element.getClientRects().length > 0) ?? matches[0]
  );
}

/** What stays pinned above the page (none: the header scrolls), so a row
 *  never lands under it. */
function headerHeight() {
  const value = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--sticky-top"),
  );
  return Number.isFinite(value) ? value : 0;
}

/**
 * R-090 (round 9, G2): back on the list, the row you opened returns to the
 * place it had on screen, and its link has focus. If that place no longer
 * fits (another width, or the list changed), the row is centred below the
 * sticky header instead.
 */
export function restoreRow(anchor: Anchor) {
  const row = shownRow(anchor.id);
  if (!row) return false;
  const rect = row.getBoundingClientRect();
  const header = headerHeight();
  const fits =
    anchor.top >= header && anchor.top + rect.height <= window.innerHeight;
  const target = fits
    ? anchor.top
    : header + Math.max(0, (window.innerHeight - header - rect.height) / 2);
  window.scrollBy({ top: rect.top - target, behavior: "instant" });
  row
    .querySelector<HTMLElement>("a.data-table-row-link, a.data-table-card-link")
    ?.focus({ preventScroll: true });
  return true;
}
let epoch = 0;
if (typeof window !== "undefined")
  window.addEventListener("boosterplus:session-changed", (event) => {
    if (!sessionEventMatches(event, activePortal())) return;
    epoch++;
    anchors.clear();
  });

const closedStates = ["completed", "cancelled", "rejected", "expired"];

/** Staff colour: amber when PLAYORA staff must act (DESIGN §3.6). */
export function staffTone(order: Order): ListTone {
  if (order.kind === "shop" && order.shop_resolution === "failed")
    return "problem";
  if (order.state === "submitted") return "action";
  if (order.state === "completed") return "done";
  if (closedStates.includes(order.state)) return "closed";
  return "working";
}

export function staffAction(state: string, t: Translator = createTranslator()) {
  if (state === "submitted")
    return {
      section: "request",
      label: t("adminList.reviewRequest", { defaultValue: "Review request" }),
    };
  if (state === "needs_information")
    return {
      section: "messages",
      label: t("adminList.reviewClarification", {
        defaultValue: "Review clarification",
      }),
    };
  if (state === "quoted")
    return {
      section: "quote",
      label: t("adminList.reviewQuote", { defaultValue: "Review quote" }),
    };
  if (state === "awaiting_payment")
    return {
      section: "payment",
      label: t("adminList.checkPayment", { defaultValue: "Check payment" }),
    };
  if (["queued", "in_progress", "on_hold"].includes(state))
    return {
      section: "fulfillment",
      label: t("adminList.reviewWork", { defaultValue: "Review work" }),
    };
  return {
    section: "history",
    label: t("adminList.reviewHistory", { defaultValue: "Review history" }),
  };
}

/** Orders queue, admin template A (04 §14.1, §14.2). */
export default function AdminOrderList() {
  const { t, formatMoney, locale } = useI18n("orders");
  const [params, setParams] = useSearchParams();
  const base = "/admin/orders";
  const values: FilterValues = Object.fromEntries(
    filterKeys.flatMap((key) => {
      const value = params.get(key);
      return value ? [[key, value]] : [];
    }),
  );
  const currentView = matchOrderView(values);
  // A triage view (any saved view but All) shows one time column by
  // default, Waiting, so the table fits its column from 1280 (§8.2); the
  // All view shows Updated. Both stay under Columns (card #150).
  const triage = !!currentView && Object.keys(currentView.query).length > 0;
  // Card #150: an action view lists who has waited longest first; All orders
  // lists recent activity first, on a column that is shown.
  const ordering = useUrlSort(
    params,
    setParams,
    triage
      ? { key: "waiting", direction: "descending" }
      : { key: "updated", direction: "descending" },
    ["waiting", "updated", "created"],
  );
  const query = new URLSearchParams({
    after: params.get("after") ?? "",
    ...Object.fromEntries(
      filterKeys.map((key) => [key, params.get(key) ?? ""]),
    ),
    ...ordering.query,
  });
  const resource = useResource(`${base}?${query.toString()}`, listingSchema);
  const listSearch = params.toString();
  const cacheKey = `${activePortal()}:${base}?${listSearch}`;
  const anchor = useRef<Anchor | null>(null);
  // Once per visit: a later poll or refresh never moves the page.
  const restored = useRef("");
  useEffect(() => {
    const remembered = anchors.get(cacheKey);
    if (!resource.data || !remembered || restored.current === cacheKey) return;
    restored.current = cacheKey;
    // After the rows and the sticky header have their final layout, and
    // after the router's own scroll restoration.
    const frame = requestAnimationFrame(() => {
      restoreRow(remembered);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [cacheKey, resource.data]);
  useEffect(() => {
    const key = cacheKey,
      started = epoch,
      reference = anchor;
    return () => {
      if (reference.current && started === epoch) {
        anchors.set(key, reference.current);
        if (anchors.size > 20) {
          const oldest = anchors.keys().next().value;
          if (oldest) anchors.delete(oldest);
        }
      }
    };
  }, [cacheKey]);
  const filtered = Object.keys(values).length > 0;
  const now = useMinuteClock();
  // `label` turns the bare duration into a full message, as on the phone card.
  const waiting = (order: Order, label?: (duration: string) => string) => {
    const since = order.staff?.state_changed_at;
    const text =
      since && now !== null && !closedStates.includes(order.state)
        ? formatWaiting(since, now, locale)
        : null;
    return since && text ? (
      <time dateTime={since} title={localDateTime(since, locale)}>
        {label ? label(text) : text}
      </time>
    ) : null;
  };
  const remember = (order: Order) => () => {
    anchor.current = {
      id: order.id,
      top: shownRow(order.id)?.getBoundingClientRect().top ?? -1,
    };
  };
  const record = (order: Order, section?: string) =>
    `${base}/${order.id}${section ? `?section=${section}` : ""}`;
  const columns: Column<Order>[] = [
    {
      key: "order",
      header: t("adminList.order", { defaultValue: "Order" }),
      cell: (order) => order.id,
    },
    {
      key: "customer",
      header: t("adminList.customer", { defaultValue: "Customer" }),
      cell: (order) =>
        order.staff ? (
          <IdentityRef
            kind={t("adminList.customer", { defaultValue: "Customer" })}
            id={order.staff.customer_id}
            name={order.staff.customer_name}
            person
          />
        ) : (
          t("adminList.unavailable", { defaultValue: "Unavailable" })
        ),
    },
    {
      key: "game",
      header: t("adminList.game", { defaultValue: "Game" }),
      // The product names the game in most views; shown from Columns.
      defaultHidden: true,
      cell: (order) => order.game_name,
    },
    {
      key: "product",
      header: t("adminList.product", { defaultValue: "Product" }),
      // H3: the product's own name from the order snapshot, else its kind.
      cell: (order) => productName(order, undefined, t),
    },
    {
      key: "status",
      header: t("adminList.status", { defaultValue: "Status" }),
      cell: (order) => (
        <ListPill tone={staffTone(order)}>{orderStatusName(order, t)}</ListPill>
      ),
    },
    {
      key: "waiting",
      header: t("adminList.waiting", { defaultValue: "Waiting" }),
      numeric: true,
      cell: waiting,
      sortKey: "waiting",
      sortFirst: "descending",
      defaultHidden: !triage,
    },
    {
      key: "total",
      header: t("adminList.total", { defaultValue: "Total" }),
      numeric: true,
      cell: (order) =>
        order.accepted_price ? (
          <span className="data-table-money">
            {formatMoney(
              order.accepted_price.amount_minor,
              order.accepted_price.currency,
            )}
          </span>
        ) : (
          <span className="data-table-quiet">
            {t("adminList.notAgreed", { defaultValue: "Not agreed" })}
          </span>
        ),
    },
    {
      key: "booster",
      header: t("adminList.booster", {
        defaultValue: "Booster",
      }),
      cell: (order) =>
        order.staff?.assigned_id ? (
          <IdentityRef
            kind={t("adminList.booster", { defaultValue: "Booster" })}
            id={order.staff.assigned_id}
            name={order.staff.assigned_name}
            person
          />
        ) : (
          <span className="data-table-quiet">
            {t("adminList.unassigned", { defaultValue: "Unassigned" })}
          </span>
        ),
    },
    {
      key: "payment",
      header: t("adminList.payment", { defaultValue: "Payment" }),
      defaultHidden: true,
      cell: (order) =>
        order.staff ? paymentStateName(order.staff.payment_state, t) : "",
    },
    {
      key: "updated",
      header: t("adminList.updated", { defaultValue: "Updated" }),
      cell: (order) => (
        <time dateTime={order.updated_at}>
          {localDateTime(order.updated_at, locale)}
        </time>
      ),
      sortKey: "updated",
      defaultHidden: triage,
    },
    {
      key: "created",
      header: t("adminList.created", { defaultValue: "Created" }),
      defaultHidden: true,
      cell: (order) => (
        <time dateTime={order.created_at}>
          {localDateTime(order.created_at, locale)}
        </time>
      ),
      sortKey: "created",
    },
  ];
  return (
    <section className="orders-workspace-list admin-order-queue">
      <ListFilters
        title={t("adminList.filterOrders", { defaultValue: "Filter orders" })}
        values={values}
        search={{
          key: "search",
          label: t("adminList.searchGameOrFullOrderID", {
            defaultValue: "Search game or full order ID",
          }),
          submit: t("adminList.search", { defaultValue: "Search" }),
        }}
        fields={[
          {
            key: "state",
            label: t("adminList.orderStatus", { defaultValue: "Order status" }),
            options: [
              [
                "",
                t("adminList.allStatuses", { defaultValue: "All statuses" }),
              ],
              ...states.map((v) => [v, stateOption(v, t)] as const),
            ],
          },
          {
            key: "game",
            label: t("adminList.gameSlug", { defaultValue: "Game slug" }),
            maxLength: 80,
          },
          {
            key: "kind",
            label: t("adminList.orderType", { defaultValue: "Order type" }),
            options: [
              ["", t("adminList.allTypes", { defaultValue: "All types" })],
              [
                "custom",
                t("adminList.customBoost", { defaultValue: "Custom boost" }),
              ],
              [
                "package",
                t("adminList.fixedPack", { defaultValue: "Fixed pack" }),
              ],
              [
                "account",
                t("adminList.accountPurchase", {
                  defaultValue: "Account purchase",
                }),
              ],
              [
                "shop",
                t("adminList.shopPurchase", { defaultValue: "Shop purchase" }),
              ],
            ],
          },
          {
            key: "customer",
            label: t("adminList.customerID", { defaultValue: "Customer ID" }),
            maxLength: 80,
          },
          {
            key: "assigned",
            label: t("adminList.assigneeIDOrUnassigned", {
              defaultValue: "Assignee ID or unassigned",
            }),
            maxLength: 80,
          },
          {
            key: "from",
            label: t("adminList.createdFromUTCInclusive", {
              defaultValue: "Created from (UTC, inclusive)",
            }),
            type: "date",
          },
          {
            key: "to",
            label: t("adminList.createdUntilUTCExclusive", {
              defaultValue: "Created until (UTC, exclusive)",
            }),
            type: "date",
          },
        ]}
        apply={(next) => {
          setParams(next);
        }}
      />
      <DataTable<Order>
        id="admin-orders"
        label={t("adminList.orders", { defaultValue: "Orders" })}
        columns={columns}
        rows={resource.data?.orders ?? null}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error, t, locale) : null}
        onRetry={resource.reload}
        rowKey={(order) => order.id}
        rowName={(order) =>
          t("adminList.rowName", {
            defaultValue: "order {{id}}, {{game}}",
            id: order.id.slice(0, 8),
            game: order.game_name,
          })
        }
        rowData={(order) => ({ "data-order-id": order.id })}
        serverSort={ordering}
        // R-089: a phone or tablet row is three lines: the reference and
        // status, then customer · product, then the total and update time.
        card={(order) => ({
          badge: (
            <ListPill tone={staffTone(order)}>
              {orderStatusName(order, t)}
            </ListPill>
          ),
          lines: [
            <>
              {order.staff ? (
                <IdentityRef
                  kind={t("adminList.customer", { defaultValue: "Customer" })}
                  id={order.staff.customer_id}
                  name={order.staff.customer_name}
                  person
                />
              ) : (
                t("adminList.customerUnavailable", {
                  defaultValue: "Customer unavailable",
                })
              )}
              {/* K2 (round 11): the product, title first. K1: each "·" is
                  joined to the text before it, so it never starts a line. */}
              {"\u00a0· "}
              <bdi className="admin-card-product">
                {productName(order, undefined, t)}
              </bdi>
              {"\u00a0· "}
              {order.game_name}
            </>,
            <>
              {order.accepted_price ? (
                <span className="data-table-money">
                  {formatMoney(
                    order.accepted_price.amount_minor,
                    order.accepted_price.currency,
                  )}
                </span>
              ) : (
                <span className="data-table-quiet">
                  {t("adminList.notAgreed", { defaultValue: "Not agreed" })}
                </span>
              )}
              {/* No line may start with "·" (round 11, K2). */}
              {"\u00a0· "}
              {/* Card #150: the line follows the sort. Sorted by Waiting, an
                  open order says how long it has waited. */}
              {(ordering.sort.key === "waiting" &&
                waiting(order, (duration) =>
                  t("adminList.waitingFor", {
                    defaultValue: "Waiting {{duration}}",
                    duration,
                  }),
                )) ||
                (ordering.sort.key === "created" && (
                  <>
                    {t("adminList.created", { defaultValue: "Created" })}{" "}
                    <time dateTime={order.created_at}>
                      {localDateTime(order.created_at, locale)}
                    </time>
                  </>
                )) || (
                  <>
                    {t("adminList.updated", { defaultValue: "Updated" })}{" "}
                    <time dateTime={order.updated_at}>
                      {localDateTime(order.updated_at, locale)}
                    </time>
                  </>
                )}
            </>,
          ],
        })}
        rowLink={(order) => ({
          to: record(order),
          state: { orderListSearch: listSearch },
          onClick: remember(order),
          // The word stays in the sans face; only the ID is mono (§2.1).
          label: (
            <>
              {t("adminList.order", { defaultValue: "Order" })}{" "}
              <span className="data-table-mono">{order.id.slice(0, 8)}</span>
            </>
          ),
        })}
        rowActions={(order) => [
          {
            label: staffAction(order.state, t).label,
            to: record(order, staffAction(order.state, t).section),
            state: { orderListSearch: listSearch },
            onSelect: remember(order),
          },
          ...(order.staff?.customer_id
            ? [
                {
                  label: t("adminList.customerSOrders", {
                    defaultValue: "Customer's orders",
                  }),
                  to: `${base}?customer=${encodeURIComponent(order.staff.customer_id)}`,
                },
              ]
            : []),
        ]}
        toolbar={
          <>
            <SavedViews
              label={t("adminList.savedOrderViews", {
                defaultValue: "Saved order views",
              })}
              views={orderViews.map((view) => ({
                label: orderViewLabel(view, t),
                to: `${base}${
                  Object.keys(view.query).length
                    ? `?${new URLSearchParams(view.query).toString()}`
                    : ""
                }`,
                current: currentView === view,
              }))}
            />
            <StaffRefresh
              loading={resource.loading}
              requestedAt={resource.requestedAt}
              reload={resource.reload}
            />
          </>
        }
        empty={
          filtered
            ? {
                title: t("adminList.noOrdersMatchTheseFilters", {
                  defaultValue: "No orders match these filters",
                }),
                description: t(
                  "adminList.noOrdersMatchTheCurrentQueueFiltersAdjust",
                  {
                    defaultValue:
                      "No orders match the current queue filters. Adjust or clear the filters to continue.",
                  },
                ),
                action: (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    onClick={() => {
                      setParams({});
                    }}
                  >
                    {t("adminList.clearOrderFilters", {
                      defaultValue: "Clear order filters",
                    })}
                  </button>
                ),
              }
            : {
                title: t("adminList.noOrdersYet", {
                  defaultValue: "No orders yet",
                }),
                description: t("adminList.newRequestsAndPurchasesAppearHere", {
                  defaultValue: "New requests and purchases appear here.",
                }),
              }
        }
      />
      {resource.data && (
        <TablePagination
          count={resource.data.orders.length}
          next={resource.data.next}
          noun={["order", "orders"]}
          label={t("adminList.orderPages", { defaultValue: "Order pages" })}
        />
      )}
    </section>
  );
}
