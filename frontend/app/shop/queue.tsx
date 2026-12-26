import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { Link, useSearchParams } from "../portal-router";
import { errorMessage } from "../identity/api";
import {
  listingSchema,
  orderStatusName,
  paymentStateName,
} from "../orders/model";
import { useResource } from "../orders/resource";
import { deliveryStateLabel } from "./labels";
import type { ListTone } from "../ui/list-rows";
import { localDateTime } from "../ui/data-table";
import { RegionError } from "../ui/feedback";
import { GameTag } from "../ui/primitives/surfaces";
import {
  CardHead,
  PageActions,
  StaffLead,
  Pill,
  StaffEmpty,
  StaffFilters,
  StaffPager,
  ViewTabs,
} from "../admin/staff-page";
import "./shop.css";
import "../admin/shop-pages.css";

// The AdmShopOrders queue tabs, in board order; "" is All.
const queueTabs = [
  ["attention", "Needs attention"],
  ["ready", "Ready to claim"],
  ["processing", "Processing"],
  ["supplier", "From supplier"],
  ["held", "Held"],
  ["submitted", "Delivery review"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
  ["unpaid", "Unpaid"],
  ["", "All"],
] as const;
// Column widths (%) from the AdmShopOrders board, 1280 and up.
const widths = [14, 15, 14, 13, 8, 12, 14, 10];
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

export function ShopQueueLead() {
  const { t } = useI18n("shop");
  return (
    <StaffLead>
      {t("queue.deliveryStartsAfterVerifiedPaymentStaffClaim", {
        defaultValue:
          "Delivery starts after verified payment. Staff claim manual products; supplier products update automatically.",
      })}
    </StaffLead>
  );
}

/**
 * Shop deliveries (AdmShopOrders): one card with the queue tabs, the
 * search and the ledger table; each order opens its fulfilment (or
 * payment) record.
 */
export default function ShopQueue() {
  const { t, locale, formatMoney } = useI18n("shop");
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams({
    kind: "shop",
    search: params.get("search") ?? "",
    after: params.get("after") ?? "",
  });
  // An unknown ?queue= (old link, typo) means All, not a hidden filter.
  const queue = params.get("queue") ?? "";
  const applied = queueTabs.some(([key]) => key === queue) ? queue : "";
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
  const filtered = !!params.get("search") || !!applied;
  const record = (row: Order) =>
    `/admin/orders/${row.id}?section=${row.state === "awaiting_payment" ? "payment" : "fulfillment"}`;
  const returnState = {
    orderListSearch: query.toString(),
    shopQueueSearch: params.toString(),
  };
  const tabLink = (queue: string) => {
    const next = new URLSearchParams();
    const search = params.get("search");
    if (queue) next.set("queue", queue);
    if (search) next.set("search", search);
    return next.size ? `?${next.toString()}` : "?";
  };
  const heads = [
    t("queue.order", { defaultValue: "Order" }),
    t("queue.game", { defaultValue: "Game" }),
    t("queue.status", { defaultValue: "Status" }),
    t("queue.delivery", { defaultValue: "Delivery" }),
    t("queue.payment", { defaultValue: "Payment" }),
    t("queue.total", { defaultValue: "Total" }),
    t("queue.assignment", { defaultValue: "Assignment" }),
    t("queue.updated", { defaultValue: "Updated" }),
  ];
  const rows = resource.data?.orders;
  return (
    <div className="staff-page shop-delivery-queue">
      <PageActions>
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
      </PageActions>
      <section
        className="ui-card shop-queue-card"
        aria-labelledby="shop-queue-heading"
      >
        <CardHead
          id="shop-queue-heading"
          title={t("queue.deliveryQueue", { defaultValue: "Delivery queue" })}
        />
        <ViewTabs
          label={t("queue.deliveryQueueViews", {
            defaultValue: "Delivery queue views",
          })}
          items={queueTabs.map(([value, label]) => ({
            to: tabLink(value),
            label: t(`queue.tab.${value || "all"}`, { defaultValue: label }),
            current: applied === value,
          }))}
        />
        <StaffFilters
          label={t("queue.filterShopDeliveries", {
            defaultValue: "Filter shop deliveries",
          })}
          search={{
            key: "search",
            label: t("queue.findGameOrOrderReference", {
              defaultValue: "Find game or order reference",
            }),
            value: params.get("search") ?? "",
          }}
          selects={[]}
          apply={(key, value) => {
            setParams((previous) => {
              const queue = previous.get("queue") ?? "";
              const next = new URLSearchParams();
              if (queueTabs.some(([tab]) => tab === queue))
                next.set("queue", queue);
              if (value) next.set(key, value);
              return next;
            });
          }}
        />
        {resource.error ? (
          <RegionError
            error={resource.error}
            message={errorMessage(resource.error, t, locale)}
            retry={resource.reload}
            busy={resource.loading}
          />
        ) : !rows ? (
          <p className="staff-panel-line" role="status">
            {t("queue.loadingDeliveries", {
              defaultValue: "Loading deliveries…",
            })}
          </p>
        ) : !rows.length ? (
          filtered ? (
            <StaffEmpty
              title={t("queue.noOrdersMatchThisQueue", {
                defaultValue: "No orders match this queue",
              })}
            >
              {t("queue.changeTheQueueOrSearchOrClear", {
                defaultValue:
                  "Change the queue or search, or clear the filters.",
              })}
            </StaffEmpty>
          ) : (
            <StaffEmpty
              icon="package"
              title={t("queue.noShopOrdersYet", {
                defaultValue: "No shop orders yet",
              })}
            >
              {t("queue.paidShopOrdersAppearHereForDelivery", {
                defaultValue: "Paid shop orders appear here for delivery.",
              })}
            </StaffEmpty>
          )
        ) : (
          <>
            <div className="staff-table-wrap">
              <table className="staff-t">
                <caption>
                  {t("queue.shopDeliveries", {
                    defaultValue: "Shop deliveries",
                  })}
                </caption>
                <thead>
                  <tr>
                    {heads.map((head, index) => (
                      <th
                        key={head}
                        scope="col"
                        data-w={widths.at(index)}
                        data-end={index === 5 ? "" : undefined}
                      >
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td data-label={heads[0]}>
                        <Link
                          to={record(row)}
                          state={returnState}
                          aria-label={t("queue.orderLink", {
                            defaultValue: "Order {{id}}",
                            id: row.id.slice(0, 8),
                          })}
                        >
                          <bdi dir="ltr" className="staff-mono">
                            {row.id.slice(0, 8)}
                          </bdi>
                        </Link>
                      </td>
                      <td data-label={heads[1]}>
                        <GameTag game={row.slug}>{row.game_name}</GameTag>
                      </td>
                      <td data-label={heads[2]}>
                        <Pill tone={deliveryTone(row)}>
                          {orderStatusName(row, t)}
                        </Pill>
                      </td>
                      <td data-label={heads[3]}>{deliveryLabel(row, t)}</td>
                      <td data-label={heads[4]}>
                        {row.staff?.payment_state ? (
                          <Pill
                            tone={
                              row.staff.payment_state === "settled"
                                ? "done"
                                : "closed"
                            }
                          >
                            {paymentStateName(row.staff.payment_state, t)}
                          </Pill>
                        ) : (
                          <span className="staff-small staff-muted">
                            {t("queue.unavailable", {
                              defaultValue: "Unavailable",
                            })}
                          </span>
                        )}
                      </td>
                      <td data-label={heads[5]} data-end="">
                        {row.accepted_price ? (
                          <span className="staff-money">
                            {formatMoney(
                              row.accepted_price.amount_minor,
                              row.accepted_price.currency,
                            )}
                          </span>
                        ) : (
                          <span className="staff-small staff-muted">
                            {t("queue.notAgreed", {
                              defaultValue: "Not agreed",
                            })}
                          </span>
                        )}
                      </td>
                      <td data-label={heads[6]}>
                        <span className="staff-small">
                          {row.staff?.supplier_delivery
                            ? t("queue.supplierDelivery", {
                                defaultValue: "Supplier delivery",
                              })
                            : row.staff?.assigned_id
                              ? t("queue.staffShort", {
                                  defaultValue: "Staff {{id}}",
                                  id: row.staff.assigned_id.slice(0, 8),
                                })
                              : t("queue.unclaimed", {
                                  defaultValue: "Unclaimed",
                                })}
                        </span>
                      </td>
                      <td data-label={heads[7]}>
                        <time
                          className="staff-small staff-subtle staff-num shop-updated"
                          dateTime={row.updated_at}
                        >
                          {localDateTime(row.updated_at, locale)}
                        </time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <StaffPager
              label={t("queue.shopDeliveryPages", {
                defaultValue: "Shop delivery pages",
              })}
              count={rows.length}
              next={resource.data?.next ?? ""}
              nextLabel={t("ui:dataTable.next", { defaultValue: "Next" })}
            />
          </>
        )}
      </section>
    </div>
  );
}

// A staff decision outranks internal supplier states; supplier problems and
// late deliveries read as one "Needs attention" label until staff resolve them.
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
