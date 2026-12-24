import type { Translator } from "../i18n/runtime";
import { percentLabel } from "../ui/price";
import { useI18n } from "../i18n/provider";
import { type ReactNode, useState } from "react";
import { errorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import { Link, useLocation, useSearchParams } from "../portal-router";
import { filterQuery } from "../ui/list-navigation";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { Select } from "../catalog/controls";
import {
  StaffLead,
  Pill,
  StaffEmpty,
  StaffPager,
  ViewTabs,
} from "../admin/staff-page";
import { pillTone } from "../admin/badge-tone";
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
import "../admin/catalog-pages.css";

const statuses = [
  ["active", "Active"],
  ["scheduled", "Scheduled"],
  ["paused", "Paused"],
  ["ended", "Ended"],
  ["draft", "Drafts"],
  ["archived", "Archived"],
] as const;
type Status = (typeof statuses)[number][0];
type Tab = Status | "requests";
// Column widths (%) from the AdmDiscounts board, 1280 and up.
const widths = [22, 20, 12, 16, 10, 12, 8];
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
function empty(tab: Status, t: Translator) {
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
      className="btn"
      data-variant={secondary ? "secondary" : "primary"}
      to="/admin/discounts/new"
      state={{ discountSearch: location.search.slice(1) }}
    >
      <Icon name="plus" />
      {t("adminList.newDiscount", { defaultValue: "New discount" })}
    </Link>
  );
}

function Rules({
  tab,
  category,
  after,
  footer,
}: {
  tab: Status;
  category: string;
  after: string;
  /** Drawn under the list once it has loaded, so loading never pushes it down (CLS). */
  footer: ReactNode;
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
  const rules = resource.data?.items;
  const state = { discountSearch: location.search.slice(1) };
  const heads = [
    t("adminList.discount", { defaultValue: "Discount" }),
    t("adminList.appliesTo", { defaultValue: "Applies to" }),
    t("adminList.reduction", { defaultValue: "Reduction" }),
    t("adminList.schedule", { defaultValue: "Schedule" }),
    t("adminList.status", { defaultValue: "Status" }),
    t("adminList.edited", { defaultValue: "Edited" }),
  ];
  if (resource.error)
    return (
      <>
        <RegionError
          error={resource.error}
          message={t("adminList.filtersKept", {
            defaultValue: "Your filters are kept. {{error}}",
            error: errorMessage(resource.error, t, locale),
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
        {footer}
      </>
    );
  if (!rules)
    return (
      <p className="staff-panel-line" role="status">
        {t("adminList.loadingDiscounts", {
          defaultValue: "Loading discounts…",
        })}
      </p>
    );
  if (!rules.length)
    return (
      <>
        <StaffEmpty
          icon="percent"
          level={2}
          title={empty(tab, t)}
          action={<NewDiscountLink secondary />}
        >
          {t("adminList.createOneToLowerPricesForOneItem", {
            defaultValue:
              "Create one to lower prices for one item, a category or everything.",
          })}
        </StaffEmpty>
        {/* A later page that emptied still needs its way back. */}
        <StaffPager
          label={t("adminList.discountPages", {
            defaultValue: "Discount pages",
          })}
          count={0}
          next=""
          nextLabel={t("ui:dataTable.next", { defaultValue: "Next" })}
        />
        {footer}
      </>
    );
  return (
    <>
      <div className="staff-table-wrap">
        <table className="staff-t">
          <caption>
            {t("adminList.discountRules", { defaultValue: "Discount rules" })}
          </caption>
          <thead>
            <tr>
              {heads.map((head, index) => (
                <th key={head} scope="col" data-w={widths.at(index)}>
                  {head}
                </th>
              ))}
              <th scope="col" data-end data-w={widths.at(-1)}>
                <span className="ui-visually-hidden">
                  {t("ui:dataTable.actions", { defaultValue: "Actions" })}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => {
              const [applies, detail] = scopeSummary(
                rule.definition,
                t,
                locale,
              );
              const [range, note] = runsSummary(
                rule.definition,
                rule,
                now,
                t,
                locale,
              );
              const status = ruleStatus(rule, t);
              return (
                <tr key={rule.id}>
                  <td data-label={heads[0]}>
                    <Link
                      to={`/admin/discounts/${encodeURIComponent(rule.id)}`}
                      state={state}
                    >
                      {rule.definition.name}
                    </Link>
                  </td>
                  <td data-label={heads[1]}>
                    {detail ? `${applies} · ${detail}` : applies}
                  </td>
                  <td data-label={heads[2]} className="staff-num">
                    {t("adminList.upTo", {
                      defaultValue: "Up to {{percent}}",
                      percent: percentLabel(rule.definition.percent, locale),
                    })}
                  </td>
                  <td data-label={heads[3]}>
                    <span className="staff-cell">
                      <span className="staff-small staff-subtle">{range}</span>
                      {note && <span className="staff-small">{note}</span>}
                    </span>
                  </td>
                  <td data-label={heads[4]}>
                    <Pill tone={pillTone(status.tone)}>{status.label}</Pill>
                  </td>
                  <td data-label={heads[5]}>
                    <span className="staff-small staff-subtle">
                      <time
                        dateTime={rule.updated_at}
                        title={dateTime(rule.updated_at, locale)}
                      >
                        {shortDate(rule.updated_at, locale)}
                      </time>
                      {" · "}
                      {rule.updated_by_name
                        ? `\u2068${rule.updated_by_name}\u2069`
                        : t("adminList.staffMember", {
                            defaultValue: "a staff member",
                          })}
                    </span>
                  </td>
                  <td data-label="" data-end>
                    <div className="staff-row-buttons" data-edit-entry>
                      <Link
                        className="btn"
                        data-variant="secondary"
                        data-size="sm"
                        to={`/admin/discounts/new?duplicate=${encodeURIComponent(rule.id)}`}
                        state={state}
                        aria-label={t("adminList.duplicateNamed", {
                          defaultValue: "Duplicate {{name}}",
                          name: rule.definition.name,
                        })}
                      >
                        <span className="staff-btn-text">
                          {t("adminList.duplicate", {
                            defaultValue: "Duplicate",
                          })}
                        </span>
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <StaffPager
        label={t("adminList.discountPages", {
          defaultValue: "Discount pages",
        })}
        count={rules.length}
        next={resource.data?.next ?? ""}
        nextLabel={t("ui:dataTable.next", { defaultValue: "Next" })}
      />
      {footer}
    </>
  );
}

export function DiscountsLead() {
  const { t } = useI18n("discounts");
  return (
    <StaffLead>
      {t("adminList.automaticOffersAndSellerRequests", {
        defaultValue: "Automatic offers and seller requests.",
      })}
    </StaffLead>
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
  const tabLink = (key: "rules" | "requests") => {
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
  const requestsLabel = t("adminList.sellerRequests", {
    defaultValue: "Seller requests",
  });
  return (
    <div className="staff-page discount-list">
      <ViewTabs
        label={t("adminList.discountViews", {
          defaultValue: "Discount views",
        })}
        items={[
          {
            to: tabLink("rules"),
            label: t("adminList.discounts", { defaultValue: "Discounts" }),
            current: tab !== "requests",
          },
          {
            to: tabLink("requests"),
            label: requestsLabel,
            current: tab === "requests",
            extra:
              requests > 0 ? (
                <>
                  <span className="staff-tab-count" aria-hidden="true">
                    {formatNumber(requests)}
                  </span>
                  <span className="ui-visually-hidden">
                    {t("adminList.waitingCount", {
                      defaultValue: ", {{countLabel}} waiting",
                      count: requests,
                      countLabel: formatNumber(requests),
                    })}
                  </span>
                </>
              ) : undefined,
          },
        ]}
      />
      {tab === "requests" ? (
        <SellerRequestQueue after={after} />
      ) : (
        <>
          <div className="staff-filter-row">
            <SegmentedControl
              label={t("adminList.discountStatus", {
                defaultValue: "Discount status",
              })}
              value={tab}
              options={statuses.map(([key, label]) => ({
                value: key,
                label: t(`adminList.statuses.${key}`, { defaultValue: label }),
              }))}
              onChange={(next) => {
                setParams((previous) =>
                  filterQuery(previous, {
                    tab: next === "active" ? null : next,
                    after: null,
                  }),
                );
              }}
            />
            <div className="staff-filter-end">
              <Select
                label={t("adminList.category", { defaultValue: "Category" })}
                value={category}
                options={[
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
                ]}
                change={(next) => {
                  setParams((previous) =>
                    filterQuery(previous, {
                      category: next || null,
                      after: null,
                    }),
                  );
                }}
              />
            </div>
          </div>
          <Rules
            key={`${tab}:${category}:${after}`}
            tab={tab}
            category={category}
            after={after}
            footer={
              <Note tone="info">
                {t("adminList.noStackingNote", {
                  defaultValue:
                    "The best available price applies. Discounts do not combine. Supplier items never sell below cost; the discount shrinks automatically when the cost rises.",
                })}
              </Note>
            }
          />
        </>
      )}
    </div>
  );
}
