import { useI18n } from "../i18n/provider";
import { useEffect, useRef } from "react";
import { useSearchParams } from "../portal-router";
import { activePortal, sessionEventMatches } from "../identity/portal";
import { useResource } from "./resource";
import {
  listingSchema,
  orderStatus,
  orderStatusName,
  paymentStateName,
  stateOption,
  states,
} from "./model";
import { orderKind } from "./presentation";
import { ListFilters, type FilterValues } from "../ui/list-filters";
import { ListPill, type ListTone } from "../ui/list-rows";
import {
  DataTable,
  SavedViews,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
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
// Only order IDs, never form bodies. Cleared at every identity boundary.
const anchors = new Map<string, string>();
let epoch = 0;
if (typeof window !== "undefined")
  window.addEventListener("boosterplus:session-changed", (event) => {
    if (!sessionEventMatches(event, activePortal())) return;
    epoch++;
    anchors.clear();
  });

/** Staff colour: amber when PLAYORA staff must act (DESIGN §3.6). */
function staffTone(order: Order): ListTone {
  if (order.kind === "shop" && order.shop_resolution === "failed")
    return "problem";
  if (order.state === "submitted") return "action";
  if (order.state === "completed") return "done";
  if (["cancelled", "rejected", "expired"].includes(order.state))
    return "closed";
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
  const query = new URLSearchParams({
    after: params.get("after") ?? "",
    ...Object.fromEntries(
      filterKeys.map((key) => [key, params.get(key) ?? ""]),
    ),
  });
  const resource = useResource(`${base}?${query.toString()}`, listingSchema);
  const listSearch = params.toString();
  const cacheKey = `${activePortal()}:${base}?${listSearch}`;
  const anchor = useRef("");
  useEffect(() => {
    const remembered = anchors.get(cacheKey);
    if (resource.data && remembered)
      document
        .querySelector<HTMLElement>(
          `[data-order-id="${CSS.escape(remembered)}"]`,
        )
        ?.scrollIntoView({ block: "nearest" });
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
  const values: FilterValues = Object.fromEntries(
    filterKeys.flatMap((key) => {
      const value = params.get(key);
      return value ? [[key, value]] : [];
    }),
  );
  const filtered = Object.keys(values).length > 0;
  const remember = (order: Order) => () => {
    anchor.current = order.id;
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
          <span className="data-table-mono">
            {order.staff.customer_id.slice(0, 8)}
          </span>
        ) : (
          t("adminList.unavailable", { defaultValue: "Unavailable" })
        ),
    },
    {
      key: "game",
      header: t("adminList.game", { defaultValue: "Game" }),
      cell: (order) => order.game_name,
      sortValue: (order) => order.game_name,
    },
    {
      key: "product",
      header: t("adminList.product", { defaultValue: "Product" }),
      cell: (order) => orderKind(order.kind, t),
      sortValue: (order) => orderKind(order.kind, t),
    },
    {
      key: "status",
      header: t("adminList.status", { defaultValue: "Status" }),
      cell: (order) => (
        <ListPill tone={staffTone(order)}>{orderStatusName(order, t)}</ListPill>
      ),
      sortValue: (order) => orderStatus(order, t),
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
      sortValue: (order) => Number(order.accepted_price?.amount_minor ?? -1),
    },
    {
      key: "booster",
      header: t("adminList.assignedBooster", {
        defaultValue: "Assigned booster",
      }),
      cell: (order) =>
        order.staff?.assigned_id ? (
          <span className="data-table-mono">
            {order.staff.assigned_id.slice(0, 8)}
          </span>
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
      sortValue: (order) => order.updated_at,
    },
  ];
  const currentView = matchOrderView(values);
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
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              disabled={resource.loading}
              onClick={resource.reload}
            >
              {t("adminList.refreshOrders", { defaultValue: "Refresh orders" })}
            </button>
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
