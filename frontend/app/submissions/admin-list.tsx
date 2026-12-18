import { useI18n } from "../i18n/provider";
import { useSearchParams } from "../portal-router";
import { errorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import { filterQuery } from "../ui/list-navigation";
import { ListFilters } from "../ui/list-filters";
import { ListPill, type ListTone } from "../ui/list-rows";
import {
  DataTable,
  SavedViews,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
import { listingSchema, stateLabel, stateSchema } from "./model";

type Row = ReturnType<typeof listingSchema.parse>["items"][number];
/** Amber while PLAYORA staff must act (DESIGN §3.6). */
export function submissionTone(state: Row["state"]): ListTone {
  if (state === "submitted") return "action";
  if (state === "accepted") return "done";
  if (state === "rejected" || state === "withdrawn") return "closed";
  return "working";
}
const views = [
  { label: "Waiting for review", state: "submitted" },
  { label: "Needs information", state: "needs_information" },
  { label: "Terms sent", state: "approved_pending_terms" },
  { label: "All", state: "" },
] as const;

/** Account sales queue, admin template A (04 §14.1). */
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
  const listSearch = params.toString();
  const record = (row: Row) =>
    `/admin/submissions/${row.id}?section=${["draft", "needs_information"].includes(row.state) ? "details" : "overview"}`;
  const columns: Column<Row>[] = [
    {
      key: "title",
      header: t("adminList.account", { defaultValue: "Account" }),
      cell: (row) => row.title,
    },
    {
      key: "game",
      header: t("adminList.game", { defaultValue: "Game" }),
      cell: (row) => row.game,
      sortValue: (row) => row.game,
    },
    {
      key: "state",
      header: t("adminList.status", { defaultValue: "Status" }),
      cell: (row) => (
        <ListPill tone={submissionTone(row.state)}>
          {stateLabel(row.state, t)}
        </ListPill>
      ),
      sortValue: (row) => stateLabel(row.state, t),
    },
    {
      key: "updated",
      header: t("adminList.updated", { defaultValue: "Updated" }),
      cell: (row) => (
        <time dateTime={row.updated_at}>
          {localDateTime(row.updated_at, locale)}
        </time>
      ),
      sortValue: (row) => row.updated_at,
    },
  ];
  return (
    <section className="admin-submissions">
      <h2>
        {t("adminList.accountSalesQueue", {
          defaultValue: "Account sales queue",
        })}
      </h2>
      {/* ListFilters (§6.9): every status, beside the saved views;
          submissions waiting for review are the default view. */}
      <ListFilters
        title={t("adminList.filterSubmissions", {
          defaultValue: "Filter submissions",
        })}
        values={{ state }}
        defaults={{ state: "submitted" }}
        fields={[
          {
            key: "state",
            label: t("adminList.submissionStatus", {
              defaultValue: "Submission status",
            }),
            options: [
              [
                "",
                t("adminList.allStatuses", { defaultValue: "All statuses" }),
              ],
              ...stateSchema.options.map(
                (value) => [value, stateLabel(value, t)] as const,
              ),
            ],
          },
        ]}
        apply={(next) => {
          setParams((previous) => {
            const query = filterQuery(previous, { state: next.state ?? "" });
            query.delete("offset");
            query.delete("pages");
            return query;
          });
        }}
      />
      <DataTable<Row>
        id="admin-submissions"
        label={t("adminList.accountSubmissions", {
          defaultValue: "Account submissions",
        })}
        columns={columns}
        rows={resource.data?.items ?? null}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error, t, locale) : null}
        onRetry={resource.reload}
        rowKey={(row) => row.id}
        rowName={(row) => row.title}
        // R-091 (round 9, G4): below 1024 a card: the title link, the
        // status pill, then the game and when it changed.
        card={(row) => ({
          badge: (
            <ListPill tone={submissionTone(row.state)}>
              {stateLabel(row.state, t)}
            </ListPill>
          ),
          lines: [
            <>
              {row.game ? `${row.game} · ` : ""}
              {t("adminList.updated", { defaultValue: "Updated" })}{" "}
              <time dateTime={row.updated_at}>
                {localDateTime(row.updated_at)}
              </time>
            </>,
          ],
        })}
        rowLink={(row) => ({
          to: record(row),
          state: { submissionListSearch: listSearch },
          label: row.title,
        })}
        toolbar={
          <>
            <SavedViews
              label={t("adminList.submissionViews", {
                defaultValue: "Submission views",
              })}
              views={views.map((view) => {
                const next = filterQuery(params, { state: view.state });
                next.delete("offset");
                next.delete("pages");
                return {
                  label: t(`adminList.view.${view.state || "all"}`, {
                    defaultValue: view.label,
                  }),
                  to: `/admin/submissions?${next.toString()}`,
                  current: view.state === state,
                };
              })}
            />
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              disabled={resource.loading}
              onClick={resource.reload}
            >
              {t("adminList.refreshSubmissions", {
                defaultValue: "Refresh submissions",
              })}
            </button>
          </>
        }
        empty={{
          title: t("adminList.noSubmissionsInThisView", {
            defaultValue: "No submissions in this view",
          }),
          description: t("adminList.chooseAnotherViewToSeeOtherAccount", {
            defaultValue: "Choose another view to see other account sales.",
          }),
        }}
      />
      {resource.data && (
        <TablePagination
          count={resource.data.items.length}
          next={resource.data.next}
          noun={["submission", "submissions"]}
          label={t("adminList.submissionPages", {
            defaultValue: "Submission pages",
          })}
        />
      )}
    </section>
  );
}
