import { useSearchParams } from "../portal-router";
import "./shop.css";
import { errorMessage } from "../identity/api";
import { listingSchema, orderStatusName } from "../orders/model";
import { useResource } from "../orders/resource";
import { money } from "../ui/price";
import { ListFilters, type FilterValues } from "../ui/list-filters";
import { ListPill, pillText, type ListTone } from "../ui/list-rows";
import {
  DataTable,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
import "../orders/admin-workspace.css";
const queues = [
  ["", "All shop orders"],
  ["attention", "Needs attention"],
  ["ready", "Ready to claim"],
  ["processing", "Processing"],
  ["supplier", "Supplier deliveries"],
  ["held", "Held"],
  ["submitted", "Awaiting delivery review"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
  ["unpaid", "Unpaid / payment support"],
] as const;
type Order = ReturnType<typeof listingSchema.parse>["orders"][number];

/** Staff colour: amber when staff must act (DESIGN §3.6). */
function deliveryTone(row: Order): ListTone {
  if (row.staff?.supplier_attention || row.shop_resolution === "failed")
    return "problem";
  if (row.state === "completed" || row.shop_resolution === "completed")
    return "done";
  if (["cancelled", "rejected", "expired"].includes(row.state)) return "closed";
  if (row.state === "queued" && !row.staff?.assigned_id) return "action";
  return "working";
}

/**
 * Shop deliveries, admin template A (04 §14.1): ListFilters, a DataTable
 * whose row opens the order's fulfilment (or payment), numbered pages.
 */
export default function ShopQueue() {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams({
    kind: "shop",
    search: params.get("search") ?? "",
    after: params.get("after") ?? "",
  });
  const applied = params.get("queue") ?? "";
  if (
    [
      "processing",
      "held",
      "submitted",
      "completed",
      "supplier",
      "attention",
    ].includes(applied)
  )
    query.set("delivery", applied);
  if (applied === "ready") {
    query.set("state", "queued");
    query.set("assigned", "unassigned");
  }
  if (applied === "cancelled") query.set("state", "cancelled");
  if (applied === "unpaid") query.set("state", "awaiting_payment");
  const resource = useResource(
    `/admin/orders?${query.toString()}`,
    listingSchema,
  );
  const values: FilterValues = Object.fromEntries(
    (["search", "queue"] as const).flatMap((key) => {
      const value = params.get(key);
      return value ? [[key, value]] : [];
    }),
  );
  const filtered = Object.keys(values).length > 0;
  const record = (row: Order) =>
    `/admin/orders/${row.id}?section=${row.state === "awaiting_payment" ? "payment" : "fulfillment"}`;
  const returnState = {
    orderListSearch: query.toString(),
    shopQueueSearch: params.toString(),
  };
  const columns: Column<Order>[] = [
    { key: "order", header: "Order", cell: (row) => row.id },
    {
      key: "game",
      header: "Game",
      cell: (row) => row.game_name,
      sortValue: (row) => row.game_name,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <ListPill tone={deliveryTone(row)}>{orderStatusName(row)}</ListPill>
      ),
      sortValue: (row) => orderStatusName(row),
    },
    {
      key: "delivery",
      header: "Delivery",
      cell: (row) => pillText(deliveryLabel(row)),
      sortValue: (row) => deliveryLabel(row),
    },
    {
      key: "payment",
      header: "Payment",
      cell: (row) =>
        row.staff?.payment_state ? (
          pillText(row.staff.payment_state)
        ) : (
          <span className="data-table-quiet">Unavailable</span>
        ),
    },
    {
      key: "total",
      header: "Total",
      numeric: true,
      cell: (row) =>
        row.accepted_price ? (
          <span className="data-table-money">
            {money(
              row.accepted_price.currency,
              row.accepted_price.amount_minor,
            )}
          </span>
        ) : (
          <span className="data-table-quiet">Not agreed</span>
        ),
      sortValue: (row) => Number(row.accepted_price?.amount_minor ?? -1),
    },
    {
      key: "assignment",
      header: "Assignment",
      cell: (row) =>
        row.staff?.supplier_delivery ? (
          "Supplier delivery"
        ) : row.staff?.assigned_id ? (
          <>
            Staff{" "}
            <span className="data-table-mono">
              {row.staff.assigned_id.slice(0, 8)}
            </span>
          </>
        ) : (
          "Unclaimed"
        ),
    },
    {
      key: "updated",
      header: "Updated",
      cell: (row) => (
        <time dateTime={row.updated_at}>{localDateTime(row.updated_at)}</time>
      ),
      sortValue: (row) => row.updated_at,
    },
  ];
  return (
    <section className="admin-order-list shop-delivery-queue">
      <p>
        Delivery starts after verified payment. Staff claim manual products;
        supplier products update automatically.
      </p>
      <ListFilters
        title="Filter shop deliveries"
        values={values}
        search={{ key: "search", label: "Find game or order reference" }}
        fields={[{ key: "queue", label: "Delivery queue", options: queues }]}
        apply={(next) => {
          setParams(next);
        }}
      />
      <DataTable<Order>
        id="admin-shop-deliveries"
        label="Shop deliveries"
        columns={columns}
        rows={resource.data?.orders ?? null}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error) : null}
        onRetry={resource.reload}
        rowKey={(row) => row.id}
        rowName={(row) => `order ${row.id.slice(0, 8)}, ${row.game_name}`}
        // R-091 (round 9, G4): below 1024 a card, not a label/value stack.
        // One link (the order), the status pill, then what staff scan:
        // game, delivery and who holds it, then the total and when.
        card={(row) => ({
          badge: (
            <ListPill tone={deliveryTone(row)}>{orderStatusName(row)}</ListPill>
          ),
          lines: [
            [
              row.game_name,
              deliveryLabel(row),
              row.staff?.supplier_delivery
                ? "Supplier delivery"
                : row.staff?.assigned_id
                  ? `Staff ${row.staff.assigned_id.slice(0, 8)}`
                  : "Unclaimed",
            ].join(" · "),
            <>
              {row.accepted_price && (
                <>
                  <span className="data-table-money">
                    {money(
                      row.accepted_price.currency,
                      row.accepted_price.amount_minor,
                    )}
                  </span>{" "}
                  ·{" "}
                </>
              )}
              Updated{" "}
              <time dateTime={row.updated_at}>
                {localDateTime(row.updated_at)}
              </time>
            </>,
          ],
        })}
        rowLink={(row) => ({
          to: record(row),
          state: returnState,
          label: (
            <>
              Order{" "}
              <span className="data-table-mono">{row.id.slice(0, 8)}</span>
            </>
          ),
        })}
        toolbar={
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={resource.loading}
            onClick={resource.reload}
          >
            Refresh deliveries
          </button>
        }
        empty={
          filtered
            ? {
                title: "No orders match this queue",
                description:
                  "Change the queue or search, or clear the filters.",
              }
            : {
                title: "No shop orders yet",
                description: "Paid shop orders appear here for delivery.",
              }
        }
      />
      {resource.data && (
        <TablePagination
          count={resource.data.orders.length}
          next={resource.data.next}
          noun={["order", "orders"]}
          label="Shop delivery pages"
        />
      )}
    </section>
  );
}

// A staff decision outranks internal supplier states; supplier problems read
// as one "Needs attention" label until staff resolve them.
function deliveryLabel(row: {
  shop_resolution?: string | undefined;
  staff?:
    | {
        supplier_attention?: boolean | undefined;
        delivery_state?: string | undefined;
      }
    | undefined;
}) {
  if (row.staff?.supplier_attention)
    return row.shop_resolution === "failed" ||
      row.shop_resolution === "completed"
      ? "Needs attention · after staff decision"
      : "Needs attention";
  if (row.shop_resolution === "failed") return "Resolved by staff · Failed";
  if (row.shop_resolution === "completed")
    return "Resolved by staff · Delivered";
  if (row.shop_resolution === "processing") return "Staff delivering";
  const state = row.staff?.delivery_state ?? "";
  return state ? pillText(state) : "Not claimed";
}
