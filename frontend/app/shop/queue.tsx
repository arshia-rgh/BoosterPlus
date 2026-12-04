import { createTranslator, type Translator } from "../i18n/runtime";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useSearchParams } from "../portal-router";
import "./shop.css";
import { errorMessage } from "../identity/api";
import {
  listingSchema,
  orderStatusName,
  paymentStateName,
} from "../orders/model";
import { useResource } from "../orders/resource";
import { deliveryStateLabel } from "./labels";
import { ListFilters, type FilterValues } from "../ui/list-filters";
import { ListPill, pillText, type ListTone } from "../ui/list-rows";
import {
  DataTable,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
import "../orders/admin-workspace.css";
const queueDefaults = [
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
  const { t, locale, i18n, formatMoney } = useI18n("shop");
  const queues = queueDefaults.map(
    ([value, label]) =>
      [
        value,
        t(`queue.view.${value || "all"}`, { defaultValue: label }),
      ] as const,
  );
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
    {
      key: "order",
      header: t("queue.order", { defaultValue: "Order" }),
      cell: (row) => row.id,
    },
    {
      key: "game",
      header: t("queue.game", { defaultValue: "Game" }),
      cell: (row) => row.game_name,
      sortValue: (row) => row.game_name,
    },
    {
      key: "status",
      header: t("queue.status", { defaultValue: "Status" }),
      cell: (row) => (
        <ListPill tone={deliveryTone(row)}>{orderStatusName(row, t)}</ListPill>
      ),
      sortValue: (row) => orderStatusName(row, t),
    },
    {
      key: "delivery",
      header: t("queue.delivery", { defaultValue: "Delivery" }),
      cell: (row) => pillText(deliveryLabel(row, t)),
      sortValue: (row) => deliveryLabel(row, t),
    },
    {
      key: "payment",
      header: t("queue.payment", { defaultValue: "Payment" }),
      cell: (row) =>
        row.staff?.payment_state ? (
          pillText(paymentStateName(row.staff.payment_state, t))
        ) : (
          <span className="data-table-quiet">
            {t("queue.unavailable", { defaultValue: "Unavailable" })}
          </span>
        ),
    },
    {
      key: "total",
      header: t("queue.total", { defaultValue: "Total" }),
      numeric: true,
      cell: (row) =>
        row.accepted_price ? (
          <span className="data-table-money">
            {formatMoney(
              row.accepted_price.amount_minor,
              row.accepted_price.currency,
            )}
          </span>
        ) : (
          <span className="data-table-quiet">
            {t("queue.notAgreed", { defaultValue: "Not agreed" })}
          </span>
        ),
      sortValue: (row) => Number(row.accepted_price?.amount_minor ?? -1),
    },
    {
      key: "assignment",
      header: t("queue.assignment", { defaultValue: "Assignment" }),
      cell: (row) =>
        row.staff?.supplier_delivery ? (
          t("queue.supplierDelivery", { defaultValue: "Supplier delivery" })
        ) : row.staff?.assigned_id ? (
          <>
            <Trans
              i18n={i18n}
              ns="shop"
              i18nKey="queue.staffReference"
              defaults="Staff <code>{{id}}</code>"
              values={{ id: row.staff.assigned_id.slice(0, 8) }}
              components={{
                code: <bdi dir="ltr" className="data-table-mono" />,
              }}
            />
          </>
        ) : (
          t("queue.unclaimed", { defaultValue: "Unclaimed" })
        ),
    },
    {
      key: "updated",
      header: t("queue.updated", { defaultValue: "Updated" }),
      cell: (row) => (
        <time dateTime={row.updated_at}>
          {localDateTime(row.updated_at, locale)}
        </time>
      ),
      sortValue: (row) => row.updated_at,
    },
  ];
  return (
    <section className="admin-order-list shop-delivery-queue">
      <p>
        {t("queue.deliveryStartsAfterVerifiedPaymentStaffClaim", {
          defaultValue:
            "Delivery starts after verified payment. Staff claim manual products; supplier products update automatically.",
        })}
      </p>
      <ListFilters
        title={t("queue.filterShopDeliveries", {
          defaultValue: "Filter shop deliveries",
        })}
        values={values}
        search={{
          key: "search",
          label: t("queue.findGameOrOrderReference", {
            defaultValue: "Find game or order reference",
          }),
        }}
        fields={[
          {
            key: "queue",
            label: t("queue.deliveryQueue", { defaultValue: "Delivery queue" }),
            options: queues,
          },
        ]}
        apply={(next) => {
          setParams(next);
        }}
      />
      <DataTable<Order>
        id="admin-shop-deliveries"
        label={t("queue.shopDeliveries", { defaultValue: "Shop deliveries" })}
        columns={columns}
        rows={resource.data?.orders ?? null}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error, t, locale) : null}
        onRetry={resource.reload}
        rowKey={(row) => row.id}
        rowName={(row) =>
          t("queue.orderName", {
            defaultValue: "order {{id}}, {{game}}",
            id: row.id.slice(0, 8),
            game: row.game_name,
          })
        }
        // R-091 (round 9, G4): below 1024 a card, not a label/value stack.
        // One link (the order), the status pill, then what staff scan:
        // game, delivery and who holds it, then the total and when.
        card={(row) => ({
          badge: (
            <ListPill tone={deliveryTone(row)}>
              {orderStatusName(row, t)}
            </ListPill>
          ),
          lines: [
            [
              row.game_name,
              deliveryLabel(row, t),
              row.staff?.supplier_delivery
                ? t("queue.supplierDelivery", {
                    defaultValue: "Supplier delivery",
                  })
                : row.staff?.assigned_id
                  ? t("queue.staffShort", {
                      defaultValue: "Staff {{id}}",
                      id: row.staff.assigned_id.slice(0, 8),
                    })
                  : t("queue.unclaimed", { defaultValue: "Unclaimed" }),
            ].join(" · "),
            <>
              {row.accepted_price && (
                <>
                  <span className="data-table-money">
                    {formatMoney(
                      row.accepted_price.amount_minor,
                      row.accepted_price.currency,
                    )}
                  </span>{" "}
                  ·{" "}
                </>
              )}
              <Trans
                i18n={i18n}
                t={t}
                ns="shop"
                i18nKey="queue.updatedAt"
                defaults="Updated <time>{{time}}</time>"
                values={{ time: localDateTime(row.updated_at, locale) }}
                components={{ time: <time dateTime={row.updated_at} /> }}
              />
            </>,
          ],
        })}
        rowLink={(row) => ({
          to: record(row),
          state: returnState,
          label: (
            <>
              <Trans
                i18n={i18n}
                ns="shop"
                i18nKey="queue.orderReference"
                defaults="Order <code>{{id}}</code>"
                values={{ id: row.id.slice(0, 8) }}
                components={{
                  code: <bdi dir="ltr" className="data-table-mono" />,
                }}
              />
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
            {t("queue.refreshDeliveries", {
              defaultValue: "Refresh deliveries",
            })}
          </button>
        }
        empty={
          filtered
            ? {
                title: t("queue.noOrdersMatchThisQueue", {
                  defaultValue: "No orders match this queue",
                }),
                description: t("queue.changeTheQueueOrSearchOrClear", {
                  defaultValue:
                    "Change the queue or search, or clear the filters.",
                }),
              }
            : {
                title: t("queue.noShopOrdersYet", {
                  defaultValue: "No shop orders yet",
                }),
                description: t("queue.paidShopOrdersAppearHereForDelivery", {
                  defaultValue: "Paid shop orders appear here for delivery.",
                }),
              }
        }
      />
      {resource.data && (
        <TablePagination
          count={resource.data.orders.length}
          next={resource.data.next}
          noun={["order", "orders"]}
          label={t("queue.shopDeliveryPages", {
            defaultValue: "Shop delivery pages",
          })}
        />
      )}
    </section>
  );
}

// A staff decision outranks internal supplier states; supplier problems read
// as one "Needs attention" label until staff resolve them.
function deliveryLabel(
  row: {
    shop_resolution?: string | undefined;
    staff?:
      | {
          supplier_attention?: boolean | undefined;
          delivery_state?: string | undefined;
        }
      | undefined;
  },
  t: Translator = createTranslator("en", undefined, "shop"),
) {
  if (row.staff?.supplier_attention)
    return row.shop_resolution === "failed" ||
      row.shop_resolution === "completed"
      ? t("shop:queue.needsAttentionAfterStaffDecision", {
          defaultValue: "Needs attention · after staff decision",
        })
      : t("shop:queue.needsAttention", { defaultValue: "Needs attention" });
  if (row.shop_resolution === "failed")
    return t("shop:queue.resolvedByStaffFailed", {
      defaultValue: "Resolved by staff · Failed",
    });
  if (row.shop_resolution === "completed")
    return t("shop:queue.resolvedByStaffDelivered", {
      defaultValue: "Resolved by staff · Delivered",
    });
  if (row.shop_resolution === "processing")
    return t("shop:queue.staffDelivering", {
      defaultValue: "Staff delivering",
    });
  const state = row.staff?.delivery_state ?? "";
  return state
    ? deliveryStateLabel(state, t)
    : t("shop:queue.notClaimed", { defaultValue: "Not claimed" });
}
