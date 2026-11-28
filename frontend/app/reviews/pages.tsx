import { ListFilters } from "../ui/list-filters";
import { StaffRefresh } from "../ui/list-rows";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { LocalTime } from "../ui/local-time";
import {
  ActionFields,
  requireText,
  rejectInvalidFields,
} from "../ui/action-fields";
import { denied } from "../support/chat-state";
import { answerText } from "../catalog/model";
import { RecordShell } from "../ui/record-shell";
import { orderSectionPath } from "../orders/presentation";
import { Disclosure } from "../ui/primitives/disclosure";
import { RecordDraftBoundary, useRecordDraft } from "../ui/record-drafts";
import "../ui/secondary.css";
import { useId, useRef, useState } from "react";
import { Dialog } from "../ui/primitives/dialog";
import "../ui/leave-prompt.css";
import {
  Link,
  useParams,
  useSearchParams,
  useLocation,
  type Location,
} from "../portal-router";
import { Action, Check, ErrorNotice, Select, Text } from "../catalog/controls";
import { errorMessage, post } from "../identity/api";
import { ListPill, type ListTone } from "../ui/list-rows";
import {
  DataTable,
  SavedViews,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
import { useResource } from "../orders/resource";
import { useDocumentTitle } from "../ui/page-header";
import {
  actionLabel,
  historySchema,
  listingSchema,
  reviewSchema,
  stateLabel,
  stateSchema,
  type Review,
} from "./model";
export function ReviewList({ admin = false }: { admin?: boolean }) {
  return admin ? <AdminReviewList /> : <PurchaseReviewList />;
}

function reviewTone(state: Review["review"]["state"]): ListTone {
  // Staff wording (LISTS232): pending feedback is PLAYORA's move.
  if (state === "pending") return "action";
  if (state === "published") return "done";
  return "closed";
}
const reviewViews: { label: string; state: string }[] = [
  { label: "Pending moderation", state: "pending" },
  { label: "Published", state: "published" },
  { label: "Hidden", state: "hidden" },
  { label: "Rejected", state: "rejected" },
  { label: "Withdrawn", state: "withdrawn" },
  { label: "All reviews", state: "" },
];

/**
 * Review moderation queue (04 §14.1 A): status views, a DataTable whose rows
 * open the review record, and numbered pagination. Moderation itself stays
 * on the record, behind its policy check and verification.
 */
function AdminReviewList() {
  const [params, setParams] = useSearchParams();
  // No `state` means the pending queue; `state=` (empty) means every review.
  const state = params.get("state") ?? "pending",
    after = params.get("after") ?? "",
    base = "/admin/reviews",
    resource = useResource(
      `${base}?after=${encodeURIComponent(after)}&state=${encodeURIComponent(state)}`,
      listingSchema,
    );
  type Row = Review["review"];
  const recordState = { reviewSearch: params.toString() };
  const columns: Column<Row>[] = [
    {
      key: "review",
      header: "Review",
      cell: (row) => row.game,
      sortValue: (row) => row.game,
    },
    {
      key: "rating",
      header: "Rating",
      numeric: true,
      cell: (row) => `${String(row.rating)}/5`,
      sortValue: (row) => row.rating,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <ListPill tone={reviewTone(row.state)}>
          {stateLabel(row.state)}
        </ListPill>
      ),
      sortValue: (row) => stateLabel(row.state),
    },
    {
      key: "order",
      header: "Order",
      cell: (row) => (
        <span className="data-table-mono">{row.order_id.slice(0, 8)}</span>
      ),
    },
    {
      key: "version",
      header: "Revision",
      numeric: true,
      defaultHidden: true,
      cell: (row) => row.version,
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
    <section
      className="review-moderation"
      aria-labelledby="review-moderation-title"
    >
      <h2 id="review-moderation-title">Review moderation queue</h2>
      <p>
        Moderate documented content-policy violations. A low rating alone is not
        a reason to hide feedback.
      </p>
      {/* ListFilters (§6.9): every status, beside the saved views; pending
          is the default view. */}
      <ListFilters
        title="Filter reviews"
        values={{ state }}
        defaults={{ state: "pending" }}
        fields={[
          {
            key: "state",
            label: "Review status",
            options: [
              ["", "All statuses"],
              ...stateSchema.options.map(
                (value) => [value, stateLabel(value)] as const,
              ),
            ],
          },
        ]}
        apply={(next) => {
          setParams(
            next.state === "pending" ? {} : { state: next.state ?? "" },
          );
        }}
      />
      <DataTable<Row>
        id="admin-reviews"
        label="Reviews"
        columns={columns}
        rows={resource.data?.items ?? null}
        loading={resource.loading}
        error={resource.error ? errorMessage(resource.error) : null}
        onRetry={resource.reload}
        rowKey={(row) => row.id}
        rowName={(row) => `review of ${row.game}, ${String(row.rating)} of 5`}
        rowLink={(row) => ({
          to: `${base}/${row.id}`,
          state: recordState,
          label: `${row.game} · ${String(row.rating)}/5 · ${stateLabel(row.state)}`,
        })}
        rowActions={(row) => [
          {
            label: row.state === "pending" ? "Moderate review" : "Open review",
            to: `${base}/${row.id}`,
            state: recordState,
          },
          {
            label: "Revision history",
            to: `${base}/${row.id}?section=history`,
            state: recordState,
          },
          { label: "Open order", to: `/admin/orders/${row.order_id}` },
        ]}
        toolbar={
          <>
            <SavedViews
              label="Review status views"
              views={reviewViews.map((view) => ({
                label: view.label,
                to:
                  view.state === "pending"
                    ? base
                    : `${base}?${new URLSearchParams({ state: view.state }).toString()}`,
                current: view.state === state,
              }))}
            />
            <StaffRefresh
              loading={resource.loading}
              requestedAt={resource.requestedAt}
              reload={resource.reload}
            />
          </>
        }
        empty={
          after
            ? {
                title: "No more reviews",
                description: "This page is past the last review in this view.",
                action: (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    onClick={() => {
                      setParams(state === "pending" ? {} : { state });
                    }}
                  >
                    Newest reviews
                  </button>
                ),
              }
            : {
                title:
                  state === "pending"
                    ? "Nothing waiting for moderation"
                    : "No reviews in this view",
                description:
                  "Reviews from completed paid purchases appear here.",
              }
        }
      />
      {resource.data && resource.data.items.length > 0 && (
        <TablePagination
          count={resource.data.items.length}
          next={resource.data.next}
          noun={["review", "reviews"]}
          label="Review pages"
        />
      )}
    </section>
  );
}

/** The customer's own purchase reviews; its staff branch is unused. */
function PurchaseReviewList({ admin = false }: { admin?: boolean }) {
  const [params, setParams] = useSearchParams();
  const state = params.get("state") ?? (admin ? "pending" : ""),
    after = params.get("after") ?? "",
    setAfter = (v: string) => {
      const q = new URLSearchParams(params);
      if (v) q.set("after", v);
      else q.delete("after");
      setParams(q);
    },
    base = admin ? "/admin/reviews" : "/reviews",
    resource = useResource(
      `${base}?after=${encodeURIComponent(after)}&state=${encodeURIComponent(state)}`,
      listingSchema,
    );
  // R-013: no standing refresh; it re-reads on focus and visibility.
  useRefreshOnReturn(resource.reload);
  return (
    <section
      aria-label={admin ? "Review moderation queue" : "Purchase reviews"}
    >
      {admin && <h2>Review moderation queue</h2>}
      <p>
        {admin
          ? "Moderate documented content-policy violations. A low rating alone is not a reason to hide feedback."
          : "You can review a purchase once it is paid and complete. Edit or withdraw your feedback from that order."}
      </p>
      <Select
        label="Review status"
        value={state}
        change={(value) => {
          setParams({ state: value });
        }}
        options={[
          ["", "All statuses"],
          ...stateSchema.options.map(
            (value) => [value, stateLabel(value)] as const,
          ),
        ]}
      />
      {admin && (
        <StaffRefresh
          loading={resource.loading}
          requestedAt={resource.requestedAt}
          reload={resource.reload}
        />
      )}
      <ErrorNotice error={resource.error} />
      {resource.loading && <p role="status">Loading reviews…</p>}
      {resource.data && (
        <>
          <ul className="secondary-list review-list">
            {resource.data.items.map((row) => (
              <li key={row.id}>
                <Link
                  to={`${base}/${row.id}`}
                  state={{ reviewSearch: params.toString() }}
                >
                  {row.game} · {row.rating}/5 · {stateLabel(row.state)}
                </Link>
                <time dateTime={row.updated_at}>
                  <LocalTime value={row.updated_at} />
                </time>
              </li>
            ))}
          </ul>
          {!resource.data.items.length && (
            <p>
              No reviews in this view.{" "}
              {!admin && (
                <Link to="/orders">
                  Open an eligible completed order to leave feedback
                </Link>
              )}
            </p>
          )}
          {resource.data.next && (
            <Action
              onClick={() => {
                setAfter(resource.data?.next ?? "");
              }}
            >
              More reviews
            </Action>
          )}
        </>
      )}
      {after && (
        <Action
          onClick={() => {
            setAfter("");
          }}
        >
          Newest reviews
        </Action>
      )}
    </section>
  );
}
function History({ id, admin }: { id: string; admin: boolean }) {
  const [after, setAfter] = useState(0),
    resource = useResource(
      `${admin ? "/admin" : ""}/reviews/${encodeURIComponent(id)}/history?after=${String(after)}`,
      historySchema,
    );
  return (
    <section className="catalog-section">
      <h2 className="section-heading">Review revision history</h2>
      <ErrorNotice error={resource.error} />
      {resource.data && (
        <>
          <ol>
            {resource.data.revisions.map((row) => (
              <li key={row.version}>
                <Disclosure
                  summary={
                    <>
                      {actionLabel(row.action)} · {row.rating}/5 ·{" "}
                      <LocalTime value={row.created_at} />
                    </>
                  }
                >
                  <p>
                    {stateLabel(row.state)} · {row.actor_role}
                  </p>
                  <p className="preserve-lines">{row.body}</p>
                  {row.response && (
                    <p className="preserve-lines">
                      PLAYORA response: {row.response}
                    </p>
                  )}
                  {admin && row.internal_reason && (
                    <p className="preserve-lines">
                      Internal moderation note: {row.internal_reason}
                    </p>
                  )}
                  <p className="preserve-lines">
                    Accepted publication policy: {row.policy.policy.content}
                  </p>
                </Disclosure>
              </li>
            ))}
          </ol>
          {resource.data.revisions.length === 50 && (
            <Action
              onClick={() => {
                setAfter(resource.data?.revisions.at(-1)?.version ?? 0);
              }}
            >
              Later revisions
            </Action>
          )}
        </>
      )}
      {after > 0 && (
        <Action
          onClick={() => {
            setAfter(0);
          }}
        >
          First revisions
        </Action>
      )}
    </section>
  );
}
function Moderation({
  value,
  reload,
  saved,
}: {
  value: Review;
  reload: () => void;
  saved: (value: Review) => void;
}) {
  const rejectId = useId();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState(""),
    [reason, setReason] = useState(""),
    [response, setResponse] = useState(value.response),
    [checked, setChecked] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    state = value.review.state;
  useRecordDraft(
    !!note || !!reason || checked || response !== value.response,
    busy,
  );
  // The fields each decision needs; a failure names them on the form.
  function check(action: string) {
    if (action !== "respond") requireText("note", note);
    if (action === "respond") requireText("response", response);
    rejectInvalidFields([
      ...(["publish", "respond"].includes(action) && !checked
        ? [
            {
              path: "policy_checked",
              message: "Review and confirm the publication policy.",
            },
          ]
        : []),
      ...(["hide", "reject"].includes(action) && !reason
        ? [
            {
              path: "reason_code",
              message: "Choose the documented content-policy violation.",
            },
          ]
        : []),
    ]);
  }
  async function change(action: string) {
    setBusy(true);
    setError(null);
    try {
      check(action);
      const result = await post(
        `/admin/reviews/${value.review.id}/${action}`,
        {
          version: value.review.version,
          policy_checked: checked,
          reason_code: reason,
          note,
          response,
        },
        reviewSchema,
      );
      saved(result);
      reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  if (state === "withdrawn")
    return <p>The customer withdrew this review. Staff cannot republish it.</p>;
  return (
    <ActionFields error={error} busy={busy}>
      {/* R-088 (round 10, H1): moderation is not offered on a phone. */}
      <section className="catalog-section" data-edit-entry>
        <h2 className="section-heading">Publication decision</h2>
        <ErrorNotice error={error} />
        <fieldset disabled={busy}>
          <legend>Moderation controls</legend>
          <Text
            name="note"
            label="Internal moderation explanation"
            multiline
            value={note}
            change={setNote}
            help="This stays private to administrators and must explain the content-policy decision."
          />
          <Check
            name="policy_checked"
            label="I checked this content against its accepted publication policy"
            value={checked}
            change={setChecked}
          />
          {state !== "published" && (
            <Action
              disabled={busy}
              onClick={() => {
                void change("publish");
              }}
            >
              Publish customer review
            </Action>
          )}
          <Select
            name="reason_code"
            label="Content-policy violation"
            value={reason}
            change={setReason}
            options={[
              ["", "Choose a documented violation"],
              ["privacy", "Personal data or credentials"],
              ["spam", "Spam"],
              ["abuse", "Abusive content"],
              ["off_topic", "Unrelated content"],
            ]}
          />
          {state === "published" ? (
            <Action
              disabled={busy}
              onClick={() => {
                void change("hide");
              }}
            >
              Hide customer review
            </Action>
          ) : (
            state !== "rejected" && (
              // Y6: destructive, so not a jade primary, and it asks first (L8, S3).
              <Action
                variant="destructive"
                disabled={busy}
                onClick={() => {
                  // Missing fields are named before the confirm opens.
                  setError(null);
                  try {
                    check("reject");
                    setRejecting(true);
                  } catch (cause) {
                    setError(cause);
                  }
                }}
              >
                Reject customer review
              </Action>
            )
          )}
          <p>
            A low rating alone is not a content-policy violation. Customer text
            and ratings cannot be rewritten here.
          </p>
          {rejecting && (
            <Dialog
              role="alertdialog"
              className="leave-prompt"
              size="sm"
              aria-labelledby={`${rejectId}-title`}
              initialFocus="heading"
              returnFocus
              onCancel={() => {
                setRejecting(false);
              }}
            >
              <h2 id={`${rejectId}-title`} tabIndex={-1}>
                Reject this review?
              </h2>
              <p>It won’t be published.</p>
              <div className="leave-prompt-actions">
                <button
                  type="button"
                  className="btn"
                  data-variant="primary"
                  onClick={() => {
                    setRejecting(false);
                  }}
                >
                  Keep reviewing
                </button>
                <button
                  type="button"
                  className="btn leave-prompt-leave"
                  data-variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setRejecting(false);
                    void change("reject");
                  }}
                >
                  Reject customer review
                </button>
              </div>
            </Dialog>
          )}
          {state === "published" && (
            <>
              <Text
                name="response"
                label="Public PLAYORA response"
                multiline
                value={response}
                change={setResponse}
              />
              <Action
                disabled={busy}
                onClick={() => {
                  void change("respond");
                }}
              >
                Publish staff response
              </Action>
            </>
          )}
        </fieldset>
      </section>
    </ActionFields>
  );
}
export function ReviewDetail({ admin = false }: { admin?: boolean }) {
  const { id = "" } = useParams();
  return (
    <RecordDraftBoundary
      record="review"
      description="Review sections keep your moderation explanation and response. Leaving discards unsaved changes."
    >
      <ReviewWorkspace key={id} id={id} admin={admin} />
    </RecordDraftBoundary>
  );
}
function ReviewWorkspace({ id, admin }: { id: string; admin: boolean }) {
  const resource = useResource(
    `${admin ? "/admin" : ""}/reviews/${encodeURIComponent(id)}`,
    reviewSchema,
  );
  const [saved, setSaved] = useState<Review | null>(null);
  const workspace = useRef<HTMLElement>(null);
  if (denied(resource.error) && saved) setSaved(null);
  else if (!saved && resource.data) setSaved(resource.data);
  // Round 13 (M3): the document title follows the h1.
  useDocumentTitle(`Review ${id.slice(0, 8)}`);
  const value = saved,
    stale = !!(
      value &&
      resource.data &&
      value.review.version !== resource.data.review.version
    );
  const location: Location<unknown> = useLocation();
  const raw =
    location.state &&
    typeof location.state === "object" &&
    "reviewSearch" in location.state &&
    typeof location.state.reviewSearch === "string"
      ? location.state.reviewSearch
      : "";
  const input = new URLSearchParams(raw),
    query = new URLSearchParams();
  const status = input.get("state"),
    after = input.get("after");
  if (
    status !== null &&
    (status === "" || stateSchema.safeParse(status).success)
  )
    query.set("state", status);
  if (after && /^[a-zA-Z0-9_-]{1,180}$/.test(after)) query.set("after", after);
  const base = admin ? "/admin/reviews" : "/reviews";
  return (
    <section
      className="secondary-workspace"
      ref={workspace}
      data-review-pending={!value || !!resource.error || undefined}
    >
      {stale && !resource.error && (
        <section role="alert" className="catalog-section">
          <p>
            This review has a newer revision. Your unsaved moderation text is
            preserved. Loading the current review discards those changes.
          </p>
          <Action
            disabled={resource.loading}
            onClick={() => {
              if (resource.data) setSaved(resource.data);
            }}
          >
            Discard moderation draft and load current review
          </Action>
        </section>
      )}
      {/* Round 13 (M3): the 8-character reference in the h1, as the other
              records; the full ID stays in the meta line. */}
      <RecordShell
        id={id}
        title="Review"
        workspace={admin ? "Admin workspace" : "My account"}
        compactReference
        status={
          resource.error ? (
            <>
              <ErrorNotice error={resource.error} />
              <Action
                variant="secondary"
                disabled={resource.loading}
                onClick={() => {
                  workspace.current
                    ?.querySelector("h1")
                    ?.focus({ preventScroll: true });
                  resource.reload();
                }}
              >
                {resource.loading ? "Trying again…" : "Try again"}
              </Action>
            </>
          ) : value ? (
            <>
              <p>
                {value.review.game} · {value.review.rating}/5 ·{" "}
                {stateLabel(value.review.state)}
                {"\u00a0· "}
                <span className="mono">{id}</span>
              </p>
              {/* Round 14 (S4): Refresh is quiet, in the meta line, as on
                    the other records; it never heads the page. */}
              <button
                type="button"
                className="btn"
                data-variant="quiet"
                data-size="sm"
                disabled={resource.loading}
                onClick={resource.reload}
              >
                {resource.loading ? "Refreshing review…" : "Refresh review"}
              </button>
            </>
          ) : (
            <span role="status">Loading review…</span>
          )
        }
        // Round 14 (S4): one way back. On admin the breadcrumb (or its
        // "← Reviews" on a phone) leads back, as on the order record.
        back={
          admin
            ? undefined
            : {
                to: base + (query.size ? `?${query.toString()}` : ""),
                label: "Back to review list",
              }
        }
        sections={[
          {
            id: "overview",
            label: admin ? "Overview & moderation" : "Overview",
          },
          { id: "policy", label: "Accepted policy" },
          { id: "history", label: "History" },
        ]}
        keepMounted={["overview"]}
      >
        {(section) =>
          value && (
            <fieldset
              hidden={!!resource.error}
              disabled={resource.loading || stale}
            >
              {section === "overview" && (
                <>
                  <legend>Purchase review</legend>
                  <p className="preserve-lines">{value.body}</p>
                  <dl>
                    {value.policy.policy.fields.map((field) => {
                      const answer = value.answers[field.key];
                      return answer === undefined ? null : (
                        <div key={field.key}>
                          <dt>{field.label}</dt>
                          <dd>{answerText(answer)}</dd>
                        </div>
                      );
                    })}
                  </dl>
                  <Link
                    to={
                      // 03 §3.1: a customer's Progress is a path; the staff
                      // record keeps ?section= (round 37).
                      (admin
                        ? `/admin/orders/${value.review.order_id}?section=fulfillment`
                        : orderSectionPath(value.review.order_id, "progress")) +
                      "#purchase-review"
                    }
                  >
                    {admin
                      ? "Review original purchase"
                      : "Edit or withdraw from your purchase"}
                  </Link>
                  <p>
                    <Link to={`/games/${value.review.slug}/reviews`}>
                      Published game reviews
                    </Link>
                  </p>
                  {value.response && (
                    <section aria-label="PLAYORA response">
                      <h2 className="section-heading">PLAYORA response</h2>
                      <p className="preserve-lines">{value.response}</p>
                    </section>
                  )}
                  {admin && (
                    <>
                      {value.internal_reason && (
                        <p className="preserve-lines">
                          Internal moderation note: {value.internal_reason}
                        </p>
                      )}
                      <Moderation
                        key={value.review.version}
                        value={value}
                        reload={resource.reload}
                        saved={setSaved}
                      />
                    </>
                  )}
                </>
              )}
              {section === "policy" && (
                <section aria-label="Accepted review publication policy">
                  <h2 className="section-heading">
                    Accepted publication policy
                  </h2>
                  <p className="preserve-lines">
                    {value.policy.policy.content}
                  </p>
                </section>
              )}
              {section === "history" && (
                <History key={value.review.version} id={id} admin={admin} />
              )}
            </fieldset>
          )
        }
      </RecordShell>
    </section>
  );
}
