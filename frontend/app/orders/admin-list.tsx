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
import { productName } from "./product-names";
import { money } from "../ui/price";
import { ListFilters, type FilterValues } from "../ui/list-filters";
import { IdentityRef } from "../ui/identity-ref";
import { ListPill, type ListTone, StaffRefresh } from "../ui/list-rows";
import {
  DataTable,
  SavedViews,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
import { errorMessage } from "../identity/api";
import { matchOrderView, orderViews } from "./admin-views";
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

/** The sticky app header's height, so a row never lands under it. */
function headerHeight() {
  const value = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--header-h"),
  );
  return Number.isFinite(value) ? value : 64;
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

export function staffAction(state: string) {
  if (state === "submitted")
    return { section: "request", label: "Review request" };
  if (state === "needs_information")
    return { section: "messages", label: "Review clarification" };
  if (state === "quoted") return { section: "quote", label: "Review quote" };
  if (state === "awaiting_payment")
    return { section: "payment", label: "Check payment" };
  if (["queued", "in_progress", "on_hold"].includes(state))
    return { section: "fulfillment", label: "Review work" };
  return { section: "history", label: "Review history" };
}

/** Orders queue, admin template A (04 §14.1, §14.2). */
export default function AdminOrderList() {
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
  const values: FilterValues = Object.fromEntries(
    filterKeys.flatMap((key) => {
      const value = params.get(key);
      return value ? [[key, value]] : [];
    }),
  );
  const filtered = Object.keys(values).length > 0;
  const remember = (order: Order) => () => {
    anchor.current = {
      id: order.id,
      top: shownRow(order.id)?.getBoundingClientRect().top ?? -1,
    };
  };
  const record = (order: Order, section?: string) =>
    `${base}/${order.id}${section ? `?section=${section}` : ""}`;
  const columns: Column<Order>[] = [
    { key: "order", header: "Order", cell: (order) => order.id },
    {
      key: "customer",
      header: "Customer",
      cell: (order) =>
        order.staff ? (
          <IdentityRef
            kind="Customer"
            id={order.staff.customer_id}
            name={order.staff.customer_name}
          />
        ) : (
          "Unavailable"
        ),
    },
    {
      key: "game",
      header: "Game",
      // The product names the game in most views; shown from Columns.
      defaultHidden: true,
      cell: (order) => order.game_name,
      sortValue: (order) => order.game_name,
    },
    {
      key: "product",
      header: "Product",
      // H3: the product's own name from the order snapshot, else its kind.
      cell: (order) => productName(order, undefined),
      sortValue: (order) => productName(order, undefined),
    },
    {
      key: "status",
      header: "Status",
      cell: (order) => (
        <ListPill tone={staffTone(order)}>{orderStatusName(order)}</ListPill>
      ),
      sortValue: (order) => orderStatus(order),
    },
    {
      key: "total",
      header: "Total",
      numeric: true,
      cell: (order) =>
        order.accepted_price ? (
          <span className="data-table-money">
            {money(
              order.accepted_price.currency,
              order.accepted_price.amount_minor,
            )}
          </span>
        ) : (
          <span className="data-table-quiet">Not agreed</span>
        ),
      sortValue: (order) => Number(order.accepted_price?.amount_minor ?? -1),
    },
    {
      key: "booster",
      header: "Assigned booster",
      cell: (order) =>
        order.staff?.assigned_id ? (
          <IdentityRef
            kind="Booster"
            id={order.staff.assigned_id}
            name={order.staff.assigned_name}
          />
        ) : (
          <span className="data-table-quiet">Unassigned</span>
        ),
    },
    {
      key: "payment",
      header: "Payment",
      defaultHidden: true,
      cell: (order) =>
        order.staff ? paymentStateName(order.staff.payment_state) : "",
    },
    {
      key: "updated",
      header: "Updated",
      cell: (order) => (
        <time dateTime={order.updated_at}>
          {localDateTime(order.updated_at)}
        </time>
      ),
      sortValue: (order) => order.updated_at,
    },
  ];
  const currentView = matchOrderView(values);
  return (
    <section className="orders-workspace-list admin-order-queue">
      <ListFilters
        title="Filter orders"
        values={values}
        search={{
          key: "search",
          label: "Search game or full order ID",
          submit: "Search",
        }}
        fields={[
          {
            key: "state",
            label: "Order status",
            options: [
              ["", "All statuses"],
              ...states.map((v) => [v, stateOption(v)] as const),
            ],
          },
          { key: "game", label: "Game slug", maxLength: 80 },
          {
            key: "kind",
            label: "Order type",
            options: [
              ["", "All types"],
              ["custom", "Custom boost"],
              ["package", "Fixed pack"],
              ["account", "Account purchase"],
              ["shop", "Shop purchase"],
            ],
          },
          { key: "customer", label: "Customer ID", maxLength: 80 },
          {
            key: "assigned",
            label: "Assignee ID or unassigned",
            maxLength: 80,
          },
          {
            key: "from",
            label: "Created from (UTC, inclusive)",
            type: "date",
          },
          {
            key: "to",
            label: "Created until (UTC, exclusive)",
            type: "date",
          },
        ]}
        apply={(next) => {
          setParams(next);
        }}
      />
      <DataTable<Order>
        id="admin-orders"
        label="Orders"
        columns={columns}
        rows={resource.data?.orders ?? null}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error) : null}
        onRetry={resource.reload}
        rowKey={(order) => order.id}
        rowName={(order) => `order ${order.id.slice(0, 8)}, ${order.game_name}`}
        rowData={(order) => ({ "data-order-id": order.id })}
        // R-089: a phone or tablet row is three lines: the reference and
        // status, then customer · product, then the total and update time.
        card={(order) => ({
          badge: (
            <ListPill tone={staffTone(order)}>
              {orderStatusName(order)}
            </ListPill>
          ),
          lines: [
            <>
              {order.staff ? (
                <IdentityRef
                  kind="Customer"
                  id={order.staff.customer_id}
                  name={order.staff.customer_name}
                />
              ) : (
                "Customer unavailable"
              )}
              {/* K2 (round 11): the product, title first. K1: each "·" is
                  joined to the text before it, so it never starts a line. */}
              {"\u00a0· "}
              {productName(order, undefined)}
              {"\u00a0· "}
              {order.game_name}
            </>,
            <>
              {order.accepted_price ? (
                <span className="data-table-money">
                  {money(
                    order.accepted_price.currency,
                    order.accepted_price.amount_minor,
                  )}
                </span>
              ) : (
                <span className="data-table-quiet">Not agreed</span>
              )}{" "}
              · Updated{" "}
              <time dateTime={order.updated_at}>
                {localDateTime(order.updated_at)}
              </time>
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
              Order{" "}
              <span className="data-table-mono">{order.id.slice(0, 8)}</span>
            </>
          ),
        })}
        rowActions={(order) => [
          {
            label: staffAction(order.state).label,
            to: record(order, staffAction(order.state).section),
            state: { orderListSearch: listSearch },
            onSelect: remember(order),
          },
          ...(order.staff?.customer_id
            ? [
                {
                  label: "Customer's orders",
                  to: `${base}?customer=${encodeURIComponent(order.staff.customer_id)}`,
                },
              ]
            : []),
        ]}
        toolbar={
          <>
            <SavedViews
              label="Saved order views"
              views={orderViews.map((view) => ({
                label: view.label,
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
                title: "No orders match these filters",
                description:
                  "No orders match the current queue filters. Adjust or clear the filters to continue.",
                action: (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    onClick={() => {
                      setParams({});
                    }}
                  >
                    Clear order filters
                  </button>
                ),
              }
            : {
                title: "No orders yet",
                description: "New requests and purchases appear here.",
              }
        }
      />
      {resource.data && (
        <TablePagination
          count={resource.data.orders.length}
          next={resource.data.next}
          noun={["order", "orders"]}
          label="Order pages"
        />
      )}
    </section>
  );
}
