import { money, offLabel } from "../ui/price";
import { orderDestination } from "./presentation";
import { activePortal, sessionEventMatches } from "../identity/portal";
import {
  useContext,
  useEffect,
  useRef,
  useState,
  type SubmitEvent,
} from "react";
import { Link, useSearchParams } from "../portal-router";
import { ErrorNotice, Select, Text, Action } from "../catalog/controls";
import {
  listingSchema,
  states,
  paymentStateName,
  stateOption,
  orderStatus,
  orderStatusName,
} from "./model";
import { nextAction, orderKind } from "./presentation";
import "./order-workspace.css";
import "./admin-workspace.css";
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
// Only order IDs and filters, never form bodies. Clear at every identity boundary.
const listAnchors = new Map<string, string>();
let listEpoch = 0;
if (typeof window !== "undefined")
  window.addEventListener("boosterplus:session-changed", (event) => {
    if (!sessionEventMatches(event, activePortal())) return;
    listEpoch++;
    listAnchors.clear();
  });
function OrderListView({ admin = false }: { admin?: boolean }) {
  const [params, setParams] = useSearchParams(),
    [search, setSearch] = useState(params.get("search") ?? ""),
    [state, setState] = useState(params.get("state") ?? ""),
    [advanced, setAdvanced] = useState(
      Object.fromEntries(
        ["game", "kind", "customer", "assigned", "from", "to"].map((key) => [
          key,
          params.get(key) ?? "",
        ]),
      ),
    );
  const appliedFilters = JSON.stringify([
    params.get("search"),
    params.get("state"),
    ...["game", "kind", "customer", "assigned", "from", "to"].map((key) =>
      params.get(key),
    ),
  ]);
  const [previousFilters, setPreviousFilters] = useState(appliedFilters);
  if (previousFilters !== appliedFilters) {
    setPreviousFilters(appliedFilters);
    setSearch(params.get("search") ?? "");
    setState(params.get("state") ?? "");
    setAdvanced(
      Object.fromEntries(
        ["game", "kind", "customer", "assigned", "from", "to"].map((key) => [
          key,
          params.get(key) ?? "",
        ]),
      ),
    );
  }
  const base = admin ? "/admin/orders" : "/orders",
    query = new URLSearchParams({
      after: params.get("after") ?? "",
      state: params.get("state") ?? "",
      search: params.get("search") ?? "",
      ...(admin
        ? Object.fromEntries(
            ["game", "kind", "customer", "assigned", "from", "to"].map(
              (key) => [key, params.get(key) ?? ""],
            ),
          )
        : {}),
    });
  const resource = useResource(base + "?" + query.toString(), listingSchema);
  const identity = useContext(AuthorizedIdentity);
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
  function filter(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setParams({ state, search, ...(admin ? advanced : {}) });
  }
  return (
    <section className="orders-workspace-list">
      {admin && <h2>Requests and active work</h2>}
      {!admin ? (
        <ListFilters
          title="Filter orders"
          values={{
            search: params.get("search") ?? "",
            state: params.get("state") ?? "",
          }}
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
          ]}
          apply={(values) => {
            setParams(values);
          }}
        />
      ) : (
        <form onSubmit={filter} className="catalog-grid order-filters">
          <Text
            label="Search game or full order ID"
            value={search}
            change={setSearch}
          />
          <Select
            label="Order status"
            value={state}
            change={setState}
            options={[
              ["", "All statuses"],
              ...states.map((v) => [v, stateOption(v)] as const),
            ]}
          />
          <details
            className="order-advanced-filters"
            key={appliedFilters}
            open={
              Object.keys(advanced).some((key) => params.get(key)) || undefined
            }
          >
            <summary>More filters</summary>
            <div className="catalog-grid">
              <Text
                label="Game slug"
                value={advanced.game ?? ""}
                change={(v) => {
                  setAdvanced({ ...advanced, game: v });
                }}
              />
              <Select
                label="Order type"
                value={advanced.kind ?? ""}
                change={(v) => {
                  setAdvanced({ ...advanced, kind: v });
                }}
                options={[
                  ["", "All types"],
                  ["custom", "Custom boost"],
                  ["package", "Fixed pack"],
                  ["account", "Account purchase"],
                  ["shop", "Shop purchase"],
                ]}
              />
              <Text
                label="Customer ID"
                value={advanced.customer ?? ""}
                change={(v) => {
                  setAdvanced({ ...advanced, customer: v });
                }}
              />
              <Text
                label="Assignee ID or unassigned"
                value={advanced.assigned ?? ""}
                change={(v) => {
                  setAdvanced({ ...advanced, assigned: v });
                }}
              />
              <label>
                Created from (UTC, inclusive)
                <input
                  type="date"
                  value={advanced.from ?? ""}
                  onChange={(event) => {
                    setAdvanced({ ...advanced, from: event.target.value });
                  }}
                />
              </label>
              <label>
                Created until (UTC, exclusive)
                <input
                  type="date"
                  value={advanced.to ?? ""}
                  onChange={(event) => {
                    setAdvanced({ ...advanced, to: event.target.value });
                  }}
                />
              </label>
            </div>
          </details>

          <div className="form-actions">
            <button className="button" type="submit">
              Filter orders
            </button>
          </div>
        </form>
      )}
      {admin ? (
        <>
          <div className="order-toolbar">
            <Action variant="secondary" onClick={resource.reload}>
              Refresh orders
            </Action>
            {!!params.toString() && (
              <Action
                onClick={() => {
                  setParams({});
                }}
              >
                Clear order filters
              </Action>
            )}
          </div>
          <ErrorNotice error={resource.error} />
          {!resource.data ? (
            <p role="status">
              {resource.loading
                ? "Loading orders…"
                : "Orders could not be loaded. Use Refresh orders to try again."}
            </p>
          ) : (
            <>
              {resource.data.orders.length === 0 && (
                <p>
                  No orders match the current queue filters. Adjust or clear the
                  filters to continue.
                </p>
              )}
              <div className="admin-order-table-wrap">
                <table className="admin-order-table">
                  <caption className="sr-only">
                    Orders matching the current filters
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Game / order</th>
                      <th scope="col">Service</th>
                      <th scope="col">Status</th>
                      <th scope="col">Customer / assignment / payment</th>
                      <th scope="col">Next action</th>
                      <th scope="col">Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resource.data.orders.map((order) => (
                      <tr key={order.id} data-order-id={order.id}>
                        <td data-label="Game / order">
                          <Link
                            to={`${base}/${order.id}`}
                            state={{ orderListSearch: params.toString() }}
                            onClick={() => {
                              anchor.current = order.id;
                            }}
                          >
                            <strong>{order.game_name}</strong>
                            <small>Order {order.id}</small>
                          </Link>
                        </td>
                        <td data-label="Service">{orderKind(order.kind)}</td>
                        <td data-label="Status">
                          <span className="status">{orderStatus(order)}</span>
                        </td>
                        <td data-label="Customer / assignment / payment">
                          <div className="order-triage-summary">
                            {order.staff ? (
                              <>
                                <span>
                                  Customer {order.staff.customer_id.slice(0, 8)}
                                </span>
                                <span>
                                  {order.staff.assigned_id
                                    ? `Assignee ${order.staff.assigned_id.slice(0, 8)}`
                                    : "Unassigned"}
                                </span>
                                <span>
                                  Payment:{" "}
                                  {paymentStateName(order.staff.payment_state)}
                                </span>
                              </>
                            ) : (
                              <span>
                                Queue context unavailable — review the record
                              </span>
                            )}
                          </div>
                        </td>
                        <td data-label="Next action">
                          <Link
                            to={`${base}/${order.id}?section=${staffAction(order.state).section}`}
                            state={{ orderListSearch: params.toString() }}
                            onClick={() => {
                              anchor.current = order.id;
                            }}
                          >
                            {staffAction(order.state).label}
                          </Link>
                        </td>
                        <td data-label="Updated">
                          <time dateTime={order.updated_at}>
                            {new Date(order.updated_at).toLocaleString()}
                          </time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <ResultsBar
            count={resource.data?.orders.length ?? null}
            singular="order"
            plural="orders"
            more={!!resource.data?.next}
            loading={resource.loading}
            reload={resource.reload}
          />
          <ErrorNotice error={resource.error} />
          {!resource.data ? (
            resource.loading ? (
              <ListSkeleton label="Loading orders…" variant="cards" />
            ) : (
              <EmptyPanel title="Orders could not be loaded.">
                <button
                  type="button"
                  className="button secondary compact"
                  onClick={resource.reload}
                >
                  Try again
                </button>
              </EmptyPanel>
            )
          ) : resource.data.orders.length === 0 ? (
            query.get("search") || query.get("state") ? (
              <EmptyPanel title="No orders match these filters">
                <button
                  type="button"
                  className="list-text-button"
                  onClick={() => {
                    setParams({});
                  }}
                >
                  Clear filters
                </button>
              </EmptyPanel>
            ) : (
              <EmptyPanel title="No orders yet">
                <p>Your boosts, purchases and accounts will appear here.</p>
                <Link className="button secondary compact" to="/games">
                  Explore games
                </Link>
              </EmptyPanel>
            )
          ) : (
            <ul className="order-list customer-order-list">
              {resource.data.orders.map((order) => (
                <li key={order.id} data-order-id={order.id}>
                  <Link
                    className="order-card"
                    to={orderDestination(order)}
                    aria-label={`View order ${order.id} · ${order.game_name} · ${orderStatus(order)}${order.unread ? " · unread messages" : ""}`}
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
                            {orderStatusName(order)}
                          </ListPill>
                          {order.unread && (
                            <UnreadBadge>Unread messages</UnreadBadge>
                          )}
                        </span>
                      </span>
                      <span className="order-card-meta">
                        <Segments>
                          <span>{orderKind(order.kind)}</span>
                          <span>Ref {order.id.slice(0, 8)}</span>
                        </Segments>
                      </span>
                      <span className="order-card-next order-next-label">
                        {nextAction(order)}
                      </span>
                      {shopRefundText(order) && (
                        <span className="order-card-note">
                          {shopRefundText(order)}
                        </span>
                      )}
                    </span>
                    <span className="order-card-aside">
                      {order.accepted_price && (
                        <span className="order-list-price order-card-price">
                          <span className="order-card-price-label">
                            Accepted total
                          </span>{" "}
                          <span className="ui-price" data-size="inline">
                            <strong className="ui-price-now">
                              {money(
                                order.accepted_price.currency,
                                order.accepted_price.amount_minor,
                              )}
                            </strong>
                            {order.accepted_price.original_minor &&
                              BigInt(order.accepted_price.original_minor) >
                                BigInt(order.accepted_price.amount_minor) && (
                                <s className="ui-price-was">
                                  <span className="ui-visually-hidden">
                                    Original price{" "}
                                  </span>
                                  {money(
                                    order.accepted_price.currency,
                                    order.accepted_price.original_minor,
                                  )}
                                </s>
                              )}
                            {order.accepted_price.discount_percent_off !==
                              undefined && (
                              <span className="ui-price-off">
                                {offLabel(
                                  order.accepted_price.discount_percent_off,
                                )}
                              </span>
                            )}
                          </span>
                        </span>
                      )}
                      <span className="order-card-date">
                        <ListTime iso={order.updated_at} prefix="Updated " />
                      </span>
                    </span>
                    <Chevron />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {resource.data && admin && (
        <>
          {params.get("after") && (
            <Link
              to={`${base}?${new URLSearchParams({ ...Object.fromEntries(query), after: "" }).toString()}`}
            >
              Newest orders
            </Link>
          )}
          {resource.data.next && (
            <Link
              to={`${base}?${new URLSearchParams({ ...Object.fromEntries(query), after: resource.data.next }).toString()}`}
            >
              Next orders
            </Link>
          )}
        </>
      )}
      {resource.data &&
        !admin &&
        (params.get("after") || resource.data.next) && (
          <ListPager>
            {params.get("after") && (
              <Link
                className="button secondary compact"
                to={`${base}?${new URLSearchParams({ ...Object.fromEntries(query), after: "" }).toString()}`}
              >
                <span aria-hidden="true">←</span>
                Newest orders
              </Link>
            )}
            {resource.data.next && (
              <Link
                className="button secondary compact"
                to={`${base}?${new URLSearchParams({ ...Object.fromEntries(query), after: resource.data.next }).toString()}`}
              >
                Next orders
                <span aria-hidden="true">→</span>
              </Link>
            )}
          </ListPager>
        )}
    </section>
  );
}

export default function OrderList({ admin = false }: { admin?: boolean }) {
  const [params] = useSearchParams();
  return (
    <OrderListView
      key={(admin ? "admin:" : "customer:") + params.toString()}
      admin={admin}
    />
  );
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

function staffAction(state: string) {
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
