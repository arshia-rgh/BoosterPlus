import { useState } from "react";
import { errorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import { Link, useLocation, useSearchParams } from "../portal-router";
import { CursorPagination, filterQuery } from "../ui/list-navigation";
import { Button, Skeleton, StatusBadge, TableRegion } from "../ui/primitives";
import {
  dateTime,
  discountListSchema,
  runsSummary,
  ruleStatus,
  scopeSummary,
  shortDate,
} from "./admin-model";
import { useSellerRequestCount } from "./request-count";
import { SellerRequestQueue } from "./seller-requests";
import "./discounts.css";

const statuses = [
  ["active", "Active"],
  ["scheduled", "Scheduled"],
  ["paused", "Paused"],
  ["ended", "Ended"],
  ["draft", "Drafts"],
  ["archived", "Archived"],
] as const;
type Tab = (typeof statuses)[number][0] | "requests";
function empty(tab: Exclude<Tab, "requests">) {
  return `No ${tab === "draft" ? "draft" : tab} discounts`;
}

function NewDiscountLink({ secondary = false }: { secondary?: boolean }) {
  const location = useLocation();
  return (
    <Link
      className="ui-button"
      data-variant={secondary ? "secondary" : undefined}
      to="/admin/discounts/new"
      state={{ discountSearch: location.search.slice(1) }}
    >
      New discount
    </Link>
  );
}

function Rules({
  tab,
  category,
  after,
}: {
  tab: Exclude<Tab, "requests">;
  category: string;
  after: string;
}) {
  const location = useLocation();
  const query = new URLSearchParams({ tab });
  if (category) query.set("category", category);
  if (after) query.set("after", after);
  const [now] = useState(() => Date.now());
  const resource = useResource(
    `/admin/discounts?${query.toString()}`,
    discountListSchema,
  );
  if (resource.error)
    return (
      <div className="discount-callout" data-tone="danger" role="alert">
        <strong>Discounts didn&apos;t load.</strong>
        Your filters are kept.{" "}
        <Button variant="text" onClick={resource.reload}>
          Try again
        </Button>
        <span className="ui-visually-hidden">
          {" "}
          {errorMessage(resource.error)}
        </span>
      </div>
    );
  if (!resource.data) return <Skeleton label="Loading discounts…" lines={4} />;
  if (!resource.data.items.length)
    return (
      <div className="discount-empty">
        <h2>{empty(tab)}</h2>
        <p>
          Create one to lower prices for one item, a category or everything.
        </p>
        <NewDiscountLink secondary />
      </div>
    );
  return (
    <>
      <TableRegion label="Discount rules" className="discount-table-region">
        <table className="discount-table discount-rules">
          <thead>
            <tr>
              <th scope="col">Discount</th>
              <th scope="col">Applies to</th>
              <th scope="col">Reduction</th>
              <th scope="col">Schedule</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="ui-visually-hidden">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {resource.data.items.map((rule) => {
              const d = rule.definition;
              const [applies, detail] = scopeSummary(d);
              const [range, note] = runsSummary(d, rule, now);
              const status = ruleStatus(rule);
              return (
                <tr key={rule.id}>
                  <td data-label="Discount">
                    <strong>{d.name}</strong>
                    <small>
                      Edited by {rule.updated_by_name || "a staff member"} ·{" "}
                      <time
                        dateTime={rule.updated_at}
                        title={dateTime(rule.updated_at)}
                      >
                        {shortDate(rule.updated_at)}
                      </time>
                    </small>
                  </td>
                  <td data-label="Applies to">
                    {applies}
                    {detail && <small>{detail}</small>}
                  </td>
                  <td data-label="Reduction" className="discount-percent">
                    Up to {d.percent}%
                  </td>
                  <td data-label="Schedule">
                    {range}
                    {note && <small>{note}</small>}
                  </td>
                  <td data-label="Status">
                    <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                  </td>
                  <td className="discount-open">
                    <Link
                      to={`/admin/discounts/${encodeURIComponent(rule.id)}`}
                      state={{ discountSearch: location.search.slice(1) }}
                      aria-label={`Open ${d.name}`}
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableRegion>
      <CursorPagination
        next={resource.data.next}
        label="Discount pages"
        nextLabel="More discounts"
      />
    </>
  );
}

export function DiscountsList() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("tab") ?? "active";
  const tab: Tab =
    raw === "requests" || statuses.some(([key]) => key === raw)
      ? (raw as Tab)
      : "active";
  const category = ["boost", "shop", "accounts"].includes(
    params.get("category") ?? "",
  )
    ? (params.get("category") ?? "")
    : "";
  const after = params.get("after") ?? "";
  const requests = useSellerRequestCount(true);
  const tabLink = (key: Tab) => {
    const saved = params.get("status");
    const restored =
      saved && statuses.some(([status]) => status === saved) ? saved : "active";
    const target =
      key === "requests" ? "requests" : tab === "requests" ? restored : tab;
    const next = filterQuery(params, {
      tab: target === "active" ? null : target,
      status: target === "requests" && tab !== "requests" ? tab : null,
    });
    return next.size ? `?${next.toString()}` : "?";
  };
  return (
    <div className="discount-list">
      <div className="discount-list-intro">
        <p>Automatic offers and seller requests.</p>
        <NewDiscountLink />
      </div>
      <nav className="discount-tabs" aria-label="Discount views">
        {(
          [
            ["active", "Discounts"],
            ["requests", "Seller requests"],
          ] as const
        ).map(([key, label]) => (
          <Link
            key={key}
            to={{ search: tabLink(key) }}
            aria-current={
              (key === "requests" ? tab === "requests" : tab !== "requests")
                ? "page"
                : undefined
            }
            aria-label={
              key === "requests" && requests > 0
                ? `${label}, ${String(requests)} waiting`
                : undefined
            }
          >
            {label}
            {key === "requests" && requests > 0 && (
              <span className="discount-tab-count" aria-hidden="true">
                {requests}
              </span>
            )}
          </Link>
        ))}
      </nav>
      {tab !== "requests" && (
        <div className="discount-filters">
          <div className="ui-field">
            <label htmlFor="discount-status">Status</label>
            <select
              id="discount-status"
              value={tab}
              onChange={(event) => {
                setParams(
                  filterQuery(params, {
                    tab:
                      event.target.value === "active"
                        ? null
                        : event.target.value,
                  }),
                );
              }}
            >
              {statuses.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="ui-field">
            <label htmlFor="discount-category">Category</label>
            <select
              id="discount-category"
              value={category}
              onChange={(event) => {
                setParams(
                  filterQuery(params, {
                    category: event.target.value || null,
                  }),
                );
              }}
            >
              <option value="">All categories</option>
              <option value="boost">Boost services</option>
              <option value="shop">Shop</option>
              <option value="accounts">Accounts</option>
            </select>
          </div>
        </div>
      )}
      {tab === "requests" ? (
        <SellerRequestQueue after={after} />
      ) : (
        <Rules
          key={`${tab}:${category}:${after}`}
          tab={tab}
          category={category}
          after={after}
        />
      )}
    </div>
  );
}
