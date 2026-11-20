import { useI18n } from "../i18n/provider";
import { offLabel } from "../ui/price";
import { Trans } from "react-i18next";
import { Icon } from "../ui/icon";
import { orderDestination } from "./presentation";
import { activePortal, sessionEventMatches } from "../identity/portal";
import { useContext, useEffect, useRef } from "react";
import {
  Link,
  UNSAFE_DataRouterStateContext,
  useSearchParams,
} from "../portal-router";
import type { NavGame } from "../experience/navigation";
import { RegionError } from "../ui/feedback";
import {
  listingSchema,
  states,
  stateOption,
  orderStatus,
  orderStatusName,
} from "./model";
import { nextAction, orderKind } from "./presentation";
import "./order-workspace.css";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "./resource";
import { shopRefundText } from "./shop-outcome";
import { ListFilters } from "../ui/list-filters";
import {
  Chevron,
  EmptyPanel,
  ListPager,
  ListPill,
  ListSkeleton,
  ListTime,
  ResultsBar,
  Segments,
  UnreadBadge,
  type ListTone,
} from "../ui/list-rows";
import AdminOrderList from "./admin-list";
// Only order IDs and filters, never form bodies. Clear at every identity boundary.
const listAnchors = new Map<string, string>();
let listEpoch = 0;
if (typeof window !== "undefined")
  window.addEventListener("boosterplus:session-changed", (event) => {
    if (!sessionEventMatches(event, activePortal())) return;
    listEpoch++;
    listAnchors.clear();
  });
function OrderListView() {
  const { t, i18n, formatMoney, locale } = useI18n("orders");
  const [params, setParams] = useSearchParams();
  const base = "/orders",
    query = new URLSearchParams({
      after: params.get("after") ?? "",
      state: params.get("state") ?? "",
      search: params.get("search") ?? "",
    });
  const resource = useResource(base + "?" + query.toString(), listingSchema);
  const identity = useContext(AuthorizedIdentity);
  // 04 §12.2 empty state: "Browse <game>" while one game is live.
  const root = useContext(UNSAFE_DataRouterStateContext)?.loaderData.root as
    { navigation?: NavGame[] | null } | undefined;
  const live = (root?.navigation ?? []).filter((game) => game.live);
  const onlyGame = live.length === 1 ? live[0] : undefined;
  const cacheKey =
    activePortal() +
    ":" +
    (identity?.session.user?.id ?? "isolated-view") +
    ":" +
    base +
    "?" +
    params.toString();
  const anchor = useRef("");
  useEffect(() => {
    const remembered = listAnchors.get(cacheKey);
    if (resource.data && remembered)
      document
        .querySelector<HTMLElement>(
          `[data-order-id="${CSS.escape(remembered)}"]`,
        )
        ?.scrollIntoView({ block: "nearest" });
  }, [cacheKey, resource.data]);
  useEffect(() => {
    const key = cacheKey;
    const epoch = listEpoch;
    const reference = anchor;
    return () => {
      if (reference.current && epoch === listEpoch) {
        listAnchors.set(key, reference.current);
        if (listAnchors.size > 20) {
          const oldest = listAnchors.keys().next().value;
          if (oldest) listAnchors.delete(oldest);
        }
      }
    };
  }, [cacheKey]);
  return (
    <section className="orders-workspace-list">
      <ListFilters
        title={t("list.filterOrders", { defaultValue: "Filter orders" })}
        values={{
          search: params.get("search") ?? "",
          state: params.get("state") ?? "",
        }}
        search={{
          key: "search",
          label: t("list.searchGameOrFullOrderID", {
            defaultValue: "Search game or full order ID",
          }),
          submit: t("list.search", { defaultValue: "Search" }),
        }}
        fields={[
          {
            key: "state",
            label: t("list.orderStatus", { defaultValue: "Order status" }),
            options: [
              ["", t("list.allStatuses", { defaultValue: "All statuses" })],
              ...states.map((v) => [v, stateOption(v, t)] as const),
            ],
          },
        ]}
        apply={(values) => {
          setParams(values);
        }}
      />
      <>
        {/* A failed first load is one PanelState with "Try again" (§6.6);
            the results bar and its Refresh wait for a list. */}
        {resource.data && (
          <ResultsBar
            count={resource.data.orders.length}
            singular="order"
            plural="orders"
            more={!!resource.data.next}
            loading={resource.loading}
            reload={resource.reload}
          />
        )}
        {!!resource.error && !!resource.data && (
          <RegionError
            error={resource.error}
            message={t("list.weCouldnTRefreshYourOrders", {
              defaultValue: "We couldn’t refresh your orders.",
            })}
          />
        )}
        {!resource.data ? (
          resource.loading ? (
            <ListSkeleton
              label={t("list.loadingOrders", {
                defaultValue: "Loading orders…",
              })}
              variant="cards"
            />
          ) : (
            <RegionError
              error={resource.error}
              message={t("list.weCouldnTLoadYourOrders", {
                defaultValue: "We couldn’t load your orders.",
              })}
              retry={resource.reload}
            />
          )
        ) : resource.data.orders.length === 0 ? (
          query.get("search") || query.get("state") ? (
            <EmptyPanel
              title={t("list.noOrdersMatchTheseFilters", {
                defaultValue: "No orders match these filters",
              })}
            >
              <button
                type="button"
                className="list-text-button"
                onClick={() => {
                  setParams({});
                }}
              >
                {t("list.clearFilters", { defaultValue: "Clear filters" })}
              </button>
            </EmptyPanel>
          ) : (
            <EmptyPanel
              title={t("list.noOrdersYet", { defaultValue: "No orders yet" })}
            >
              <p>
                {t("list.yourBoostsPurchasesAndAccountsWillAppear", {
                  defaultValue:
                    "Your boosts, purchases and accounts will appear here.",
                })}
              </p>
              {onlyGame ? (
                <Link
                  className="button secondary compact"
                  to={`/games/${onlyGame.slug}`}
                >
                  {t("list.browseGame", {
                    defaultValue: "Browse {{game}}",
                    game: onlyGame.name,
                  })}
                </Link>
              ) : (
                <Link className="button secondary compact" to="/games">
                  {t("list.exploreGames", { defaultValue: "Explore games" })}
                </Link>
              )}
            </EmptyPanel>
          )
        ) : (
          <ul className="order-list customer-order-list">
            {resource.data.orders.map((order) => (
              <li key={order.id} data-order-id={order.id}>
                <Link
                  className="order-card"
                  to={orderDestination(order)}
                  aria-label={
                    order.unread
                      ? t("list.viewUnreadOrder", {
                          defaultValue:
                            "View order {{id}} · {{game}} · {{status}} · unread messages",
                          id: order.id,
                          game: order.game_name,
                          status: orderStatus(order, t),
                        })
                      : t("list.viewOrder", {
                          defaultValue:
                            "View order {{id}} · {{game}} · {{status}}",
                          id: order.id,
                          game: order.game_name,
                          status: orderStatus(order, t),
                        })
                  }
                  state={{ orderListSearch: params.toString() }}
                  onClick={() => {
                    anchor.current = order.id;
                  }}
                >
                  <span className="order-card-main">
                    <span className="order-card-title">
                      <strong className="order-card-game">
                        {order.game_name}
                      </strong>
                      <span className="order-card-badges">
                        <ListPill tone={orderTone(order)}>
                          {orderStatusName(order, t)}
                        </ListPill>
                        {order.unread && (
                          <UnreadBadge>
                            {t("list.unreadMessages", {
                              defaultValue: "Unread messages",
                            })}
                          </UnreadBadge>
                        )}
                      </span>
                    </span>
                    <span className="order-card-meta">
                      <Segments>
                        <span>{orderKind(order.kind, t)}</span>
                        {/* The order ID in mono (04 §12.2). */}
                        <span>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="list.reference"
                            defaults="Ref <id>{{id}}</id>"
                            values={{ id: order.id.slice(0, 8) }}
                            components={{
                              id: <bdi className="order-card-id" />,
                            }}
                          />
                        </span>
                      </Segments>
                    </span>
                    <span className="order-card-next order-next-label">
                      {nextAction(order, t)}
                    </span>
                    {shopRefundText(order, t, locale) && (
                      <span className="order-card-note">
                        {shopRefundText(order, t, locale)}
                      </span>
                    )}
                  </span>
                  <span className="order-card-aside">
                    {order.accepted_price && (
                      <span className="order-list-price order-card-price">
                        <span className="order-card-price-label">
                          {t("list.acceptedTotal", {
                            defaultValue: "Accepted total",
                          })}
                        </span>{" "}
                        <span className="ui-price" data-size="inline">
                          <strong className="ui-price-now">
                            {formatMoney(
                              order.accepted_price.amount_minor,
                              order.accepted_price.currency,
                            )}
                          </strong>
                          {order.accepted_price.original_minor &&
                            BigInt(order.accepted_price.original_minor) >
                              BigInt(order.accepted_price.amount_minor) && (
                              <s className="ui-price-was">
                                <span className="ui-visually-hidden">
                                  {t("list.originalPrice", {
                                    defaultValue: "Original price",
                                  })}{" "}
                                </span>
                                {formatMoney(
                                  order.accepted_price.original_minor,
                                  order.accepted_price.currency,
                                )}
                              </s>
                            )}
                          {order.accepted_price.discount_percent_off !==
                            undefined && (
                            <span className="ui-price-off">
                              {offLabel(
                                order.accepted_price.discount_percent_off,
                                t,
                                locale,
                              )}
                            </span>
                          )}
                        </span>
                      </span>
                    )}
                    <span className="order-card-date">
                      <Trans
                        i18n={i18n}
                        t={t}
                        i18nKey="list.updated"
                        defaults="Updated <time/>"
                        components={{
                          time: <ListTime iso={order.updated_at} />,
                        }}
                      />
                    </span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </>
      {resource.data && (params.get("after") || resource.data.next) && (
        <ListPager>
          {params.get("after") && (
            <Link
              className="button secondary compact"
              to={`${base}?${new URLSearchParams({ ...Object.fromEntries(query), after: "" }).toString()}`}
            >
              <Icon name="arrow-left" size="sm" directional />
              {t("list.newestOrders", { defaultValue: "Newest orders" })}
            </Link>
          )}
          {resource.data.next && (
            <Link
              className="button secondary compact"
              to={`${base}?${new URLSearchParams({ ...Object.fromEntries(query), after: resource.data.next }).toString()}`}
            >
              {t("list.nextOrders", { defaultValue: "Next orders" })}
              <Icon name="arrow-right" size="sm" directional />
            </Link>
          )}
        </ListPager>
      )}
    </section>
  );
}

export default function OrderList({ admin = false }: { admin?: boolean }) {
  const [params] = useSearchParams();
  // Staff get the admin queue template (04 §14.1 A): a separate view, not
  // admin branches inside the customer list.
  if (admin) return <AdminOrderList key={"admin:" + params.toString()} />;
  return <OrderListView key={"customer:" + params.toString()} />;
}

function orderTone(
  order: Parameters<typeof orderStatus>[0] & { state: string },
): ListTone {
  if (order.kind === "shop" && order.shop_resolution === "failed")
    return "problem";
  if (order.kind === "shop" && order.shop_resolution === "processing")
    return "working";
  if (
    ["needs_information", "quoted", "awaiting_payment", "on_hold"].includes(
      order.state,
    )
  )
    return "action";
  if (order.state === "completed") return "done";
  if (["cancelled", "rejected", "expired"].includes(order.state))
    return "closed";
  return "working";
}
