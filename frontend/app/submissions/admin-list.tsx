import { useI18n } from "../i18n/provider";
import { useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { filterQuery } from "../ui/list-navigation";
import type { ListTone } from "../ui/list-rows";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { GameTag } from "../ui/primitives/surfaces";
import { localDateTime } from "../ui/data-table";
import {
  CardHead,
  Pill,
  StaffEmpty,
  StaffFilters,
  StaffPager,
  ViewTabs,
} from "../admin/staff-page";
import { AccountCell, RefreshButton, useApprovedGames } from "./admin-rows";
import { listingSchema, stateLabel, stateSchema } from "./model";

type Row = ReturnType<typeof listingSchema.parse>["items"][number];
/** Amber while PLAYORA staff must act (DESIGN §3.6). */
export function submissionTone(state: Row["state"]): ListTone {
  if (state === "submitted") return "action";
  if (state === "approved_pending_terms" || state === "accepted") return "done";
  if (state === "rejected" || state === "withdrawn") return "closed";
  return "working";
}
const views = [
  { label: "Waiting for review", state: "submitted" },
  { label: "Needs information", state: "needs_information" },
  { label: "Terms sent", state: "approved_pending_terms" },
  { label: "All", state: "" },
] as const;

/** Account sales queue (canvas AdmSubmissions). */
export default function AdminSubmissionList() {
  const { t, locale } = useI18n("submissions");
  const [params, setParams] = useSearchParams();
  const after = params.get("after") ?? "";
  // Staff land on the submissions that wait for them.
  const raw = params.get("state");
  const state =
    raw === null
      ? "submitted"
      : stateSchema.options.some((option) => option === raw)
        ? raw
        : "";
  // A customer's profile (#527) links here for that seller's submissions.
  const customer = params.get("customer");
  const resource = useResource(
    `/admin/submissions?after=${encodeURIComponent(after)}&state=${encodeURIComponent(state)}${customer ? `&customer=${encodeURIComponent(customer)}` : ""}`,
    listingSchema,
  );
  const approved = useApprovedGames();
  const returnState = { submissionListSearch: params.toString() };
  const inState = (previous: URLSearchParams, next: string) => {
    const query = filterQuery(previous, { state: next });
    query.delete("offset");
    query.delete("pages");
    return query;
  };
  const heads = [
    t("adminList.account", { defaultValue: "Account" }),
    t("adminList.game", { defaultValue: "Game" }),
    t("adminList.status", { defaultValue: "Status" }),
    t("adminList.updated", { defaultValue: "Updated" }),
  ];
  const widths = ["44", "18", "24", "14"];
  const rows = resource.data?.items;
  return (
    <div className="staff-page">
      <section
        className="ui-card sales-queue"
        data-wide-filter=""
        aria-labelledby="account-sales-queue"
      >
        <CardHead
          id="account-sales-queue"
          title={t("adminList.accountSalesQueue", {
            defaultValue: "Account sales queue",
          })}
        />
        <ViewTabs
          label={t("adminList.submissionViews", {
            defaultValue: "Submission views",
          })}
          items={views.map((view) => ({
            to: `/admin/submissions?${inState(params, view.state).toString()}`,
            label: t(`adminList.view.${view.state || "all"}`, {
              defaultValue: view.label,
            }),
            current: view.state === state,
          }))}
        />
        <div className="sales-filters">
          <div className="sales-filters-end">
            <StaffFilters
              label={t("adminList.filterSubmissions", {
                defaultValue: "Filter submissions",
              })}
              selects={[
                {
                  key: "state",
                  label: t("adminList.submissionStatus", {
                    defaultValue: "Submission status",
                  }),
                  value: state,
                  options: [
                    [
                      "",
                      t("adminList.allStatuses", {
                        defaultValue: "All statuses",
                      }),
                    ],
                    ...stateSchema.options.map(
                      (value) => [value, stateLabel(value, t)] as const,
                    ),
                  ],
                },
              ]}
              apply={(_, value) => {
                setParams((previous) => inState(previous, value));
              }}
            />
            <RefreshButton loading={resource.loading} onClick={resource.reload}>
              {t("adminList.refreshSubmissions", {
                defaultValue: "Refresh submissions",
              })}
            </RefreshButton>
          </div>
        </div>
        {resource.error ? (
          <RegionError
            error={resource.error}
            message={t("adminList.couldNotLoad", {
              defaultValue: "We couldn’t load the submissions.",
            })}
            retry={resource.reload}
            busy={resource.loading}
          />
        ) : !rows ? (
          <p className="staff-panel-line sales-loading" role="status">
            <Icon name="hourglass-medium" />
            <span>
              {t("adminList.loadingSubmissions", {
                defaultValue: "Loading submissions…",
              })}
            </span>
          </p>
        ) : (
          <>
            {!rows.length ? (
              <StaffEmpty
                icon="tag"
                title={t("adminList.noSubmissionsInThisView", {
                  defaultValue: "No submissions in this view",
                })}
              >
                {t("adminList.chooseAnotherViewToSeeOtherAccount", {
                  defaultValue:
                    "Choose another view to see other account sales.",
                })}
              </StaffEmpty>
            ) : (
              <div className="staff-table-wrap">
                <table className="staff-t">
                  <caption>
                    {t("adminList.accountSubmissions", {
                      defaultValue: "Account submissions",
                    })}
                  </caption>
                  <thead>
                    <tr>
                      {heads.map((head, index) => (
                        <th key={head} scope="col" data-w={widths.at(index)}>
                          {head}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td data-label={heads[0]}>
                          <AccountCell
                            slug={row.slug}
                            approved={approved.has(row.slug)}
                            title={row.title}
                            reference={row.id}
                            to={`/admin/submissions/${row.id}?section=${["draft", "needs_information"].includes(row.state) ? "details" : "overview"}`}
                            state={returnState}
                          />
                        </td>
                        <td data-label={heads[1]}>
                          <GameTag game={row.slug}>{row.game}</GameTag>
                        </td>
                        <td data-label={heads[2]}>
                          <Pill tone={submissionTone(row.state)}>
                            {stateLabel(row.state, t)}
                          </Pill>
                        </td>
                        <td data-label={heads[3]}>
                          <time
                            className="staff-small staff-subtle staff-num sales-updated"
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
            )}
            <StaffPager
              label={t("adminList.submissionPages", {
                defaultValue: "Submission pages",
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
