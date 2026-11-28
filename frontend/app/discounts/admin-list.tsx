import { useState } from "react";
import { errorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import { Link, useLocation, useSearchParams } from "../portal-router";
import { filterQuery } from "../ui/list-navigation";
import { StatusBadge } from "../ui/primitives";
import { DataTable, TablePagination, type Column } from "../ui/data-table";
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
import { ListFilters } from "../ui/list-filters";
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

/** The page's primary action (page header) and the empty state's offer. */
export function NewDiscountLink({
  secondary = false,
}: {
  secondary?: boolean;
}) {
  const location = useLocation();
  return (
    <Link
      data-edit-entry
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
  type Rule = NonNullable<typeof resource.data>["items"][number];
  const columns: Column<Rule>[] = [
    { key: "name", header: "Discount", cell: (rule) => rule.definition.name },
    {
      key: "scope",
      header: "Applies to",
      cell: (rule) => {
        const [applies, detail] = scopeSummary(rule.definition);
        return (
          <>
            {applies}
            {detail && <small className="data-table-quiet"> {detail}</small>}
          </>
        );
      },
    },
    {
      key: "percent",
      header: "Reduction",
      numeric: true,
      cell: (rule) => (
        <span className="discount-percent">
          Up to {rule.definition.percent}%
        </span>
      ),
      sortValue: (rule) => rule.definition.percent,
    },
    {
      key: "schedule",
      header: "Schedule",
      cell: (rule) => {
        const [range, note] = runsSummary(rule.definition, rule, now);
        return (
          <>
            {range}
            {note && <small className="data-table-quiet"> {note}</small>}
          </>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      cell: (rule) => {
        const status = ruleStatus(rule);
        return <StatusBadge tone={status.tone}>{status.label}</StatusBadge>;
      },
    },
    {
      key: "edited",
      header: "Edited",
      cell: (rule) => (
        <>
          {rule.updated_by_name || "a staff member"} ·{" "}
          <time dateTime={rule.updated_at} title={dateTime(rule.updated_at)}>
            {shortDate(rule.updated_at)}
          </time>
        </>
      ),
      sortValue: (rule) => rule.updated_at,
    },
  ];
  const state = { discountSearch: location.search.slice(1) };
  return (
    <div className="discount-rules">
      <DataTable<Rule>
        id="admin-discounts"
        label="Discount rules"
        columns={columns}
        rows={resource.data?.items ?? null}
        loading={resource.loading}
        error={
          resource.error
            ? `Your filters are kept. ${errorMessage(resource.error)}`
            : null
        }
        onRetry={resource.reload}
        rowKey={(rule) => rule.id}
        rowName={(rule) => rule.definition.name}
        rowLink={(rule) => ({
          to: `/admin/discounts/${encodeURIComponent(rule.id)}`,
          state,
          label: rule.definition.name,
        })}
        rowActions={(rule) => [
          {
            label: "Duplicate",
            to: `/admin/discounts/new?duplicate=${encodeURIComponent(rule.id)}`,
            state,
          },
        ]}
        empty={{
          title: empty(tab),
          description:
            "Create one to lower prices for one item, a category or everything.",
          action: <NewDiscountLink secondary />,
        }}
      />
      {resource.data && (
        <TablePagination
          count={resource.data.items.length}
          next={resource.data.next}
          noun={["discount", "discounts"]}
          label="Discount pages"
        />
      )}
    </div>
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
      </div>
      <nav className="admin-view-nav discount-tabs" aria-label="Discount views">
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
        // ListFilters (§6.9): status and category as grouped filters with
        // removable chips; Active is the default view.
        <ListFilters
          title="Filter discounts"
          values={{ tab, ...(category ? { category } : {}) }}
          defaults={{ tab: "active" }}
          fields={[
            { key: "tab", label: "Status", options: statuses },
            {
              key: "category",
              label: "Category",
              options: [
                ["", "All categories"],
                ["boost", "Boost services"],
                ["shop", "Shop"],
                ["accounts", "Accounts"],
              ],
            },
          ]}
          apply={(next) => {
            setParams(
              filterQuery(params, {
                tab: !next.tab || next.tab === "active" ? null : next.tab,
                category: next.category || null,
              }),
            );
          }}
        />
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
