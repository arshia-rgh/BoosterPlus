import type { Translator } from "../i18n/runtime";
import { percentLabel } from "../ui/price";
import { useI18n } from "../i18n/provider";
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
const emptyLabels = new Map(
  Object.entries({
    active: "No active discounts",
    scheduled: "No scheduled discounts",
    paused: "No paused discounts",
    ended: "No ended discounts",
    draft: "No draft discounts",
    archived: "No archived discounts",
  }),
);
function empty(tab: Exclude<Tab, "requests">, t: Translator) {
  return t(`adminList.empty.${tab}`, {
    defaultValue: emptyLabels.get(tab) ?? "",
  });
}

/** The page's primary action (page header) and the empty state's offer. */
export function NewDiscountLink({
  secondary = false,
}: {
  secondary?: boolean;
}) {
  const { t } = useI18n("discounts");
  const location = useLocation();
  return (
    <Link
      data-edit-entry
      className="ui-button"
      data-variant={secondary ? "secondary" : undefined}
      to="/admin/discounts/new"
      state={{ discountSearch: location.search.slice(1) }}
    >
      {t("adminList.newDiscount", { defaultValue: "New discount" })}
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
  const { t, locale } = useI18n("discounts");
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
    {
      key: "name",
      header: t("adminList.discount", { defaultValue: "Discount" }),
      cell: (rule) => rule.definition.name,
    },
    {
      key: "scope",
      header: t("adminList.appliesTo", { defaultValue: "Applies to" }),
      cell: (rule) => {
        const [applies, detail] = scopeSummary(rule.definition, t, locale);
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
      header: t("adminList.reduction", { defaultValue: "Reduction" }),
      numeric: true,
      cell: (rule) => (
        <span className="discount-percent">
          {t("adminList.upTo", {
            defaultValue: "Up to {{percent}}",
            percent: percentLabel(rule.definition.percent, locale),
          })}
        </span>
      ),
      sortValue: (rule) => rule.definition.percent,
    },
    {
      key: "schedule",
      header: t("adminList.schedule", { defaultValue: "Schedule" }),
      cell: (rule) => {
        const [range, note] = runsSummary(
          rule.definition,
          rule,
          now,
          t,
          locale,
        );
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
      header: t("adminList.status", { defaultValue: "Status" }),
      cell: (rule) => {
        const status = ruleStatus(rule, t);
        return <StatusBadge tone={status.tone}>{status.label}</StatusBadge>;
      },
    },
    {
      key: "edited",
      header: t("adminList.edited", { defaultValue: "Edited" }),
      cell: (rule) => (
        <>
          {rule.updated_by_name ||
            t("adminList.staffMember", { defaultValue: "a staff member" })}{" "}
          ·{" "}
          <time
            dateTime={rule.updated_at}
            title={dateTime(rule.updated_at, locale)}
          >
            {shortDate(rule.updated_at, locale)}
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
        label={t("adminList.discountRules", { defaultValue: "Discount rules" })}
        columns={columns}
        rows={resource.data?.items ?? null}
        loading={resource.loading}
        error={
          resource.error
            ? t("adminList.filtersKept", {
                defaultValue: "Your filters are kept. {{error}}",
                error: errorMessage(resource.error, t, locale),
              })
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
            label: t("adminList.duplicate", { defaultValue: "Duplicate" }),
            to: `/admin/discounts/new?duplicate=${encodeURIComponent(rule.id)}`,
            state,
          },
        ]}
        empty={{
          title: empty(tab, t),
          description: t("adminList.createOneToLowerPricesForOneItem", {
            defaultValue:
              "Create one to lower prices for one item, a category or everything.",
          }),
          action: <NewDiscountLink secondary />,
        }}
      />
      {resource.data && (
        <TablePagination
          count={resource.data.items.length}
          next={resource.data.next}
          noun={["discount", "discounts"]}
          label={t("adminList.discountPages", {
            defaultValue: "Discount pages",
          })}
        />
      )}
    </div>
  );
}

export function DiscountsList() {
  const { t, formatNumber } = useI18n("discounts");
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
        <p>
          {t("adminList.automaticOffersAndSellerRequests", {
            defaultValue: "Automatic offers and seller requests.",
          })}
        </p>
      </div>
      <nav
        className="admin-view-nav discount-tabs"
        aria-label={t("adminList.discountViews", {
          defaultValue: "Discount views",
        })}
      >
        {(
          [
            ["active", t("adminList.discounts", { defaultValue: "Discounts" })],
            [
              "requests",
              t("adminList.sellerRequests", {
                defaultValue: "Seller requests",
              }),
            ],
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
                ? t("adminList.waiting", {
                    defaultValue: "{{label}}, {{countLabel}} waiting",
                    label,
                    count: requests,
                    countLabel: formatNumber(requests),
                  })
                : undefined
            }
          >
            {label}
            {key === "requests" && requests > 0 && (
              <span className="discount-tab-count" aria-hidden="true">
                {formatNumber(requests)}
              </span>
            )}
          </Link>
        ))}
      </nav>
      {tab !== "requests" && (
        // ListFilters (§6.9): status and category as grouped filters with
        // removable chips; Active is the default view.
        <ListFilters
          title={t("adminList.filterDiscounts", {
            defaultValue: "Filter discounts",
          })}
          values={{ tab, ...(category ? { category } : {}) }}
          defaults={{ tab: "active" }}
          fields={[
            {
              key: "tab",
              label: t("adminList.status", { defaultValue: "Status" }),
              options: statuses.map(
                ([key, label]) =>
                  [
                    key,
                    t(`adminList.statuses.${key}`, { defaultValue: label }),
                  ] as const,
              ),
            },
            {
              key: "category",
              label: t("adminList.category", { defaultValue: "Category" }),
              options: [
                [
                  "",
                  t("adminList.allCategories", {
                    defaultValue: "All categories",
                  }),
                ],
                [
                  "boost",
                  t("adminList.boostServices", {
                    defaultValue: "Boost services",
                  }),
                ],
                ["shop", t("adminList.shop", { defaultValue: "Shop" })],
                [
                  "accounts",
                  t("adminList.accounts", { defaultValue: "Accounts" }),
                ],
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
