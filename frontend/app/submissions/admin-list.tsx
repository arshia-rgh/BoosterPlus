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
function tone(state: Row["state"]): ListTone {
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
  const resource = useResource(
    `/admin/submissions?after=${encodeURIComponent(after)}&state=${encodeURIComponent(state)}`,
    listingSchema,
  );
  const listSearch = params.toString();
  const record = (row: Row) =>
    `/admin/submissions/${row.id}?section=${["draft", "needs_information"].includes(row.state) ? "details" : "overview"}`;
  const columns: Column<Row>[] = [
    { key: "title", header: "Account", cell: (row) => row.title },
    {
      key: "game",
      header: "Game",
      cell: (row) => row.game,
      sortValue: (row) => row.game,
    },
    {
      key: "state",
      header: "Status",
      cell: (row) => (
        <ListPill tone={tone(row.state)}>{stateLabel(row.state)}</ListPill>
      ),
      sortValue: (row) => stateLabel(row.state),
    },
    {
      key: "updated",
      header: "Updated",
      cell: (row) => (
        <time dateTime={row.updated_at}>{localDateTime(row.updated_at)}</time>
      ),
      sortValue: (row) => row.updated_at,
    },
  ];
  return (
    <section className="admin-submissions">
      <h2>Account sales queue</h2>
      {/* ListFilters (§6.9): every status, beside the saved views;
          submissions waiting for review are the default view. */}
      <ListFilters
        title="Filter submissions"
        values={{ state }}
        defaults={{ state: "submitted" }}
        fields={[
          {
            key: "state",
            label: "Submission status",
            options: [
              ["", "All statuses"],
              ...stateSchema.options.map(
                (value) => [value, stateLabel(value)] as const,
              ),
            ],
          },
        ]}
        apply={(next) => {
          const query = filterQuery(params, { state: next.state ?? "" });
          query.delete("from");
          query.delete("pages");
          setParams(query);
        }}
      />
      <DataTable<Row>
        id="admin-submissions"
        label="Account submissions"
        columns={columns}
        rows={resource.data?.items ?? null}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error) : null}
        onRetry={resource.reload}
        rowKey={(row) => row.id}
        rowName={(row) => row.title}
        // R-091 (round 9, G4): below 1024 a card: the title link, the
        // status pill, then the game and when it changed.
        card={(row) => ({
          badge: (
            <ListPill tone={tone(row.state)}>{stateLabel(row.state)}</ListPill>
          ),
          lines: [
            <>
              {row.game ? `${row.game} · ` : ""}Updated{" "}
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
              label="Submission views"
              views={views.map((view) => {
                const next = filterQuery(params, { state: view.state });
                next.delete("from");
                next.delete("pages");
                return {
                  label: view.label,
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
              Refresh submissions
            </button>
          </>
        }
        empty={{
          title: "No submissions in this view",
          description: "Choose another view to see other account sales.",
        }}
      />
      {resource.data && (
        <TablePagination
          count={resource.data.items.length}
          next={resource.data.next}
          noun={["submission", "submissions"]}
          label="Submission pages"
        />
      )}
    </section>
  );
}
