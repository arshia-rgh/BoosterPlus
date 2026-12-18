import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { offLabel } from "../ui/price";
import { Icon } from "../ui/icon";
import { LocalTime } from "../ui/local-time";
import { activePortal, sessionEventMatches } from "../identity/portal";
import { useContext, useEffect, useRef, useState } from "react";
import {
  Link,
  UNSAFE_DataRouterDataContext,
  useSearchParams,
} from "../portal-router";
import type { NavGame } from "../experience/navigation";
import { PanelState, RegionError } from "../ui/feedback";
import { useListRetry } from "../ui/list-retry";
import {
  listingSchema,
  states,
  stateOption,
  orderStatus,
  orderStatusName,
} from "./model";
import { orderDestination, orderTone } from "./presentation";
import { useProductNames } from "./product-names";
import "./order-workspace.css";
import "./order-page.css";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "./resource";
import { shopRefundText } from "./shop-outcome";
import { ListPager, ListPill, ListSkeleton, ResultsBar } from "../ui/list-rows";
import { OrdersHead } from "./orders-head";
import {
  OfferArt,
  packageRanks,
  useNavGames,
  useReleases,
} from "../account/offer-art";
// Only order IDs and filters, never form bodies. Clear at every identity boundary.
const listAnchors = new Map<string, string>();
let listEpoch = 0;
// A filter change from a later page resets the page view; focus goes back to
// the control that made it (engineer round 10).
let refocus = "";
if (typeof window !== "undefined")
  window.addEventListener("boosterplus:session-changed", (event) => {
    if (!sessionEventMatches(event, activePortal())) return;
    listEpoch++;
    listAnchors.clear();
  });

/**
 * The customer's orders (canvas board Orders, card #566): the filter card,
 * one card of order rows, and the pager. Each row shows the product's
 * picture, its name, reference, game and date, the unread count, the
 * status and the accepted total.
 */
function OrderListView() {
  const { t, i18n, formatMoney, formatNumber, locale } = useI18n("orders");
  const [params, setParams] = useSearchParams();
  const base = "/orders",
    query = new URLSearchParams({
      after: params.get("after") ?? "",
      state: params.get("state") ?? "",
      search: params.get("search") ?? "",
    });
  const resource = useResource(base + "?" + query.toString(), listingSchema);
  const orders = resource.data?.orders;
  const productOf = useProductNames(orders, t);
  const games = useNavGames();
  const releases = useReleases(
    (orders ?? [])
      .filter((order) => order.kind === "package")
      .map((order) => order.slug),
  );
  const filtered = !!(query.get("search") || query.get("state"));
  const urlSearch = params.get("search") ?? "";
  const [draft, setDraft] = useState(urlSearch);
  // Back and forward bring the field the search they show.
  const [draftFor, setDraftFor] = useState(urlSearch);
  if (draftFor !== urlSearch) {
    setDraftFor(urlSearch);
    setDraft(urlSearch);
  }
  // R-013: no Refresh control; the list re-reads when the visitor returns.
  useRefreshOnReturn(resource.reload);
  // Y4: after a keyboard retry, focus the first restored order or the empty state.
  const { region, retry } = useListRetry<HTMLDivElement>(
    query.toString(),
    resource,
  );
  const identity = useContext(AuthorizedIdentity);
  // 04 §12.2 empty state: "Browse <game>" while one game is live.
  const root = useContext(UNSAFE_DataRouterDataContext)?.loaderData.root as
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
      // The anchor belongs to the list it was set on.
      reference.current = "";
    };
  }, [cacheKey]);
  // The URL changes before this view re-renders; until it does, a second
  // change builds on what the first one set, not on this render's params.
  const applied = useRef<{ from: string; to: URLSearchParams } | null>(null);
  // Once the view has caught up the guard is spent, so a cleared or
  // backed-out search can never come back (engineer round 8).
  useEffect(() => {
    applied.current = null;
  }, [params]);
  const apply = (values: { search?: string; state?: string }) => {
    const current =
      applied.current?.from === params.toString() ? applied.current.to : params;
    const next = new URLSearchParams();
    const search = values.search ?? current.get("search") ?? "";
    const state = values.state ?? current.get("state") ?? "";
    if (search) next.set("search", search);
    if (state) next.set("state", state);
    applied.current = { from: params.toString(), to: next };
    // Only a real page cursor changes the view key and remounts it.
    refocus = params.get("after")
      ? document.activeElement?.id || "order-search"
      : "";
    setParams(next);
  };
  useEffect(() => {
    if (refocus) document.getElementById(refocus)?.focus();
    refocus = "";
  }, []);
  // Y4: a retry lands on the empty state's heading.
  const markResult = (heading: HTMLHeadingElement | null) => {
    heading?.setAttribute("data-list-result", "");
  };
  const pageLink = (after: string) =>
    `${base}?${new URLSearchParams({ ...Object.fromEntries(query), after }).toString()}`;
  return (
    <div className="op-page" ref={region}>
      <OrdersHead
        title={t("list.orders", { defaultValue: "Orders" })}
        lead={t("list.yourBoostsPurchasesAndAccounts", {
          defaultValue: "Your boosts, purchases and accounts.",
        })}
      />
      {/* R-017: no search or filters once the list is known to be empty;
          they stay while filters are applied so they can be cleared, and
          while loading so they never push the list down. */}
      {(filtered ||
        (resource.loading && !resource.data) ||
        !!resource.data?.orders.length) && (
        <form
          className="ui-card op-filters"
          data-tight
          role="search"
          aria-label={t("list.filterOrders", { defaultValue: "Filter orders" })}
          onSubmit={(event) => {
            event.preventDefault();
            apply({ search: draft.trim() });
          }}
        >
          <div className="ui-field op-filter-search">
            <label htmlFor="order-search">
              {t("list.searchGameOrFullOrderID", {
                defaultValue: "Search game or full order ID",
              })}
            </label>
            <input
              id="order-search"
              type="search"
              value={draft}
              placeholder={t("list.searchPlaceholder", {
                defaultValue: "Game or full order ID",
              })}
              onChange={(event) => {
                setDraft(event.target.value);
              }}
            />
            {/* For voice control and keyboards without Go: hidden until it
                takes keyboard focus (the canvas draws none). */}
            <button
              type="submit"
              className="btn op-filter-submit"
              data-variant="secondary"
            >
              {t("list.search", { defaultValue: "Search" })}
            </button>
          </div>
          <div className="ui-field op-filter-state">
            <label htmlFor="order-state">
              {t("list.orderStatus", { defaultValue: "Order status" })}
            </label>
            <select
              id="order-state"
              value={params.get("state") ?? ""}
              onChange={(event) => {
                // The search applies only on Enter; an unsent draft stays a draft.
                apply({ state: event.target.value });
              }}
            >
              <option value="">
                {t("list.allStatuses", { defaultValue: "All statuses" })}
              </option>
              {states.map((value) => (
                <option key={value} value={value}>
                  {stateOption(value, t)}
                </option>
              ))}
            </select>
          </div>
        </form>
      )}
      {/* The filters apply in place, so the count is announced (WCAG 4.1.3).
          Both regions stay mounted through loading and only their text
          changes, so screen readers announce each new result. */}
      <div className="ui-visually-hidden">
        <ResultsBar
          count={resource.data ? resource.data.orders.length : null}
          singular="order"
          plural="orders"
          more={!!resource.data?.next}
        />
        <p role="status">
          {filtered && resource.data && !resource.data.orders.length
            ? t("list.noOrdersMatchTheseFilters", {
                defaultValue: "No orders match these filters",
              })
            : ""}
        </p>
      </div>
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
            variant="rows"
          />
        ) : (
          <RegionError
            error={resource.error}
            message={t("list.weCouldnTLoadYourOrders", {
              defaultValue: "We couldn’t load your orders.",
            })}
            retry={retry}
          />
        )
      ) : !resource.data.orders.length ? (
        <div className="op-empty">
          {filtered ? (
            <PanelState
              kind="empty"
              icon="magnifying-glass"
              headingRef={markResult}
              title={t("list.noOrdersMatchTheseFilters", {
                defaultValue: "No orders match these filters",
              })}
              description={t("list.tryAnotherStatusOrSearch", {
                defaultValue: "Try another status or search.",
              })}
            >
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                onClick={() => {
                  setDraft("");
                  apply({ search: "", state: "" });
                }}
              >
                {t("list.clearFilters", { defaultValue: "Clear filters" })}
              </button>
            </PanelState>
          ) : (
            <PanelState
              kind="empty"
              icon="package"
              headingRef={markResult}
              title={t("list.noOrdersYet", { defaultValue: "No orders yet" })}
              description={t("list.yourBoostsPurchasesAndAccountsWillAppear", {
                defaultValue:
                  "Your boosts, purchases and accounts will appear here.",
              })}
            >
              <Link className="btn" data-variant="primary" to="/games">
                {t("list.exploreGames", { defaultValue: "Explore games" })}
              </Link>
              {onlyGame && (
                <Link
                  className="btn"
                  data-variant="secondary"
                  to={`/games/${onlyGame.slug}`}
                >
                  {t("list.browseGame", {
                    defaultValue: "Browse {{game}}",
                    game: onlyGame.name,
                  })}
                </Link>
              )}
            </PanelState>
          )}
        </div>
      ) : (
        <ul className="ui-card op-rows">
          {resource.data.orders.map((order) => {
            const product = productOf(order);
            // shortcut: rank emblems come from the live catalog release, not
            // the order snapshot; read the snapshot if an old package changes.
            const ranks =
              order.kind === "package"
                ? packageRanks(
                    releases?.get(order.slug),
                    order.package,
                    order.variant,
                  )
                : undefined;
            const price = order.accepted_price;
            const reduced =
              !!price?.original_minor &&
              BigInt(price.original_minor) > BigInt(price.amount_minor);
            const refund = shopRefundText(order, t, locale);
            // An older read has only the flag: a dot, never an invented count.
            const unread = order.unread_count ?? 0;
            return (
              <li key={order.id} data-order-id={order.id}>
                <Link
                  data-list-result
                  className="op-row"
                  to={orderDestination(order)}
                  aria-label={
                    unread > 0
                      ? t("list.viewOrderUnreadCount", {
                          defaultValue:
                            "View order {{id}} · {{product}} · {{game}} · {{status}} · {{unread}}",
                          id: order.id,
                          product,
                          game: order.game_name,
                          status: orderStatus(order, t),
                          unread: t("customerWorkspace.unreadMessages", {
                            count: unread,
                            countLabel: formatNumber(unread),
                            defaultValue_one: "{{countLabel}} unread message",
                            defaultValue_other:
                              "{{countLabel}} unread messages",
                          }),
                        })
                      : order.unread
                        ? t("list.viewUnreadOrder", {
                            defaultValue:
                              "View order {{id}} · {{product}} · {{game}} · {{status}} · unread messages",
                            id: order.id,
                            product,
                            game: order.game_name,
                            status: orderStatus(order, t),
                          })
                        : t("list.viewOrder", {
                            defaultValue:
                              "View order {{id}} · {{product}} · {{game}} · {{status}}",
                            id: order.id,
                            product,
                            game: order.game_name,
                            status: orderStatus(order, t),
                          })
                  }
                  state={{ orderListSearch: params.toString() }}
                  onClick={() => {
                    anchor.current = order.id;
                  }}
                >
                  <span className="op-row-start">
                    <OfferArt
                      slug={order.slug}
                      approved={games.get(order.slug)?.art}
                      rank={ranks?.[1]}
                      size="row"
                    />
                    <span className="op-row-text">
                      <strong>
                        <bdi>{product}</bdi>
                      </strong>
                      {/* Each part keeps to one line; the line breaks between. */}
                      <small className="op-row-meta">
                        <span>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="list.orderReference"
                            defaults="Order <id>{{id}}</id>"
                            values={{ id: order.id.slice(0, 8) }}
                            components={{ id: <bdi className="mono" /> }}
                          />
                        </span>{" "}
                        {/* Each dot travels with the item after it, so a
                            wrap never leaves one at a line end. */}
                        <span>
                          · <bdi>{order.game_name}</bdi>
                        </span>{" "}
                        <span>
                          ·{" "}
                          <bdi>
                            <LocalTime value={order.created_at} style="date" />
                          </bdi>
                        </span>
                      </small>
                      {refund && <small>{refund}</small>}
                    </span>
                  </span>
                  <span className="op-row-end">
                    {unread > 0 ? (
                      <span className="ui-count-badge" aria-hidden="true">
                        {formatNumber(unread)}
                      </span>
                    ) : (
                      order.unread && (
                        <span
                          className="ui-dot"
                          data-tone="ok"
                          aria-hidden="true"
                        />
                      )
                    )}
                    <ListPill tone={orderTone(order)}>
                      {orderStatusName(order, t)}
                    </ListPill>
                    <span className="op-row-price">
                      {price ? (
                        <>
                          {reduced && price.original_minor && (
                            <s className="op-row-was">
                              <span className="ui-visually-hidden">
                                {t("list.originalPrice", {
                                  defaultValue: "Original price",
                                })}{" "}
                              </span>
                              {formatMoney(
                                price.original_minor,
                                price.currency,
                              )}
                            </s>
                          )}
                          <span className="money">
                            {formatMoney(price.amount_minor, price.currency)}
                          </span>
                          {price.discount_percent_off !== undefined && (
                            <span
                              className="ui-price-off badge"
                              data-kind="discount"
                            >
                              {offLabel(price.discount_percent_off, t, locale)}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="op-subtle" aria-hidden="true">
                          —
                        </span>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {resource.data && (params.get("after") || resource.data.next) && (
        <ListPager>
          {params.get("after") ? (
            <Link className="btn" data-variant="quiet" to={pageLink("")}>
              <Icon name="arrow-left" size="sm" directional />
              {t("list.newestOrders", { defaultValue: "Newest orders" })}
            </Link>
          ) : (
            <span />
          )}
          {resource.data.next && (
            <Link
              className="btn"
              data-variant="secondary"
              to={pageLink(resource.data.next)}
            >
              {t("list.nextOrders", { defaultValue: "Next orders" })}
              <Icon name="arrow-right" size="sm" directional />
            </Link>
          )}
        </ListPager>
      )}
    </div>
  );
}

export default function OrderList() {
  const [params] = useSearchParams();
  // A new page starts fresh; a filter change keeps the view, so focus stays
  // on the control and an unsent search draft stays (engineer round 6).
  return <OrderListView key={"customer:" + (params.get("after") ?? "")} />;
}
