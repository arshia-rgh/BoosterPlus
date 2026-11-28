import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { RegionError } from "../ui/feedback";
import { useListRetry } from "../ui/list-retry";
import { useTimeZone } from "../ui/format";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { errorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import { conversationsSchema } from "./model";
import Deliveries from "./deliveries";
import NewSupport, { accountRequestSlug } from "./new";
import { customerStateLabel, kindLabel, stateLabel } from "./chat-state";
import "./chat.css";
import { Disclosure } from "../ui/primitives/disclosure";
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
  listDate,
  type ListTone,
  StaffRefresh,
} from "../ui/list-rows";
import {
  DataTable,
  SavedViews,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
import type { Conversation } from "./model";

type Filters = {
  state: string;
  assigned: string;
  customer: string;
  search: string;
  kind: string;
  unread: string;
};
function InboxFilters({
  value,
  apply,
}: {
  value: Filters;
  apply: (next: Filters) => void;
}) {
  return (
    <ListFilters
      title="Filter conversations"
      values={{
        search: value.search,
        state: value.state,
        kind: value.kind,
        unread: value.unread,
      }}
      search={{
        key: "search",
        label: "Search subject or full reference",
        submit: "Search",
      }}
      fields={[
        {
          key: "state",
          label: "Status",
          options: [
            ["", "All statuses"],
            ["waiting", customerStateLabel("waiting")],
            ["open", customerStateLabel("open")],
            ["resolved", customerStateLabel("resolved")],
          ],
        },
        {
          key: "kind",
          label: "Type",
          options: [
            ["", "All types"],
            ["order", kindLabel("order")],
            ["fulfillment", kindLabel("fulfillment")],
            ["submission", kindLabel("submission")],
            ["presales", kindLabel("presales")],
          ],
        },
        {
          key: "unread",
          label: "Messages",
          options: [
            ["", "All conversations"],
            ["true", "Unread only"],
          ],
        },
      ]}
      apply={(next) => {
        apply({
          state: next.state ?? "",
          assigned: "",
          customer: "",
          search: next.search ?? "",
          kind: next.kind ?? "",
          unread: next.unread ?? "",
        });
      }}
    />
  );
}

function rowTone(state: string): ListTone {
  if (state === "resolved") return "done";
  // Whose move: the customer owes "waiting", staff owe "open".
  return state === "waiting" ? "action" : "working";
}

function InboxRow({
  thread,
  to,
  state,
}: {
  thread: Conversation;
  to: string;
  state: { inboxSearch: string };
}) {
  const timeZone = useTimeZone();
  const status = customerStateLabel(thread.state);
  const order = thread.order_id || thread.linked_order_id;
  const reference = order
    ? `Order ${order.slice(0, 8)}`
    : thread.submission_id
      ? `Submission ${thread.submission_id.slice(0, 8)}`
      : "";
  const unread = thread.unread ? `${String(thread.unread)} unread` : "";
  return (
    <li>
      <Link
        data-list-result
        className="inbox-row"
        data-unread={thread.unread ? "" : undefined}
        to={to}
        state={state}
        aria-label={[
          thread.subject,
          status,
          kindLabel(thread.kind),
          reference,
          listDate(thread.updated_at, new Date(), timeZone),
          unread,
        ]
          .filter(Boolean)
          .join(" · ")}
      >
        <strong className="inbox-row-subject">{thread.subject}</strong>
        <span className="inbox-row-date">
          <ListTime iso={thread.updated_at} />
        </span>
        <span className="inbox-row-line">
          <Segments>
            <span className="inbox-row-status" data-plain="">
              <ListPill tone={rowTone(thread.state)}>{status}</ListPill>
            </span>
            {unread && (
              <span className="inbox-row-unread" data-plain="">
                <UnreadBadge>{unread}</UnreadBadge>
              </span>
            )}
            <span
              className="inbox-row-break"
              data-plain=""
              aria-hidden="true"
            />
            <span>{kindLabel(thread.kind)}</span>
            {reference && <span>{reference}</span>}
          </Segments>
        </span>
        <Chevron />
      </Link>
    </li>
  );
}

function PlusIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function NewConversation({ initiallyOpen }: { initiallyOpen: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(initiallyOpen);
  const trigger = useRef<HTMLButtonElement>(null),
    title = useRef<HTMLHeadingElement>(null),
    opened = useRef(false);
  useEffect(() => {
    if (open && opened.current) title.current?.focus();
    opened.current = false;
  }, [open]);
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  return (
    <>
      <div className="chat-inbox-heading">
        {/* 04 §12.6: the page h1 is "Messages"; this names the list for
            assistive technology without repeating it on screen. */}
        <h2 className="sr-only">Your conversations</h2>
        <button
          ref={trigger}
          type="button"
          className={`button compact chat-new-trigger${open ? " secondary" : ""}`}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            if (open) {
              close();
              return;
            }
            opened.current = true;
            setOpen(true);
          }}
        >
          {!open && <PlusIcon />}
          {open ? "Close new conversation" : "New conversation"}
        </button>
      </div>
      {open && (
        <section
          id={id}
          className="chat-new-panel"
          aria-labelledby={id + "-title"}
        >
          <div className="chat-new-panel-heading">
            <h3 id={id + "-title"} ref={title} tabIndex={-1}>
              New conversation
            </h3>
            <button type="button" className="list-text-button" onClick={close}>
              Cancel
            </button>
          </div>
          <NewSupport />
        </section>
      )}
    </>
  );
}

export default function Inbox({ admin = false }: { admin?: boolean }) {
  return admin ? <AdminInbox /> : <CustomerInbox />;
}

function CustomerInbox() {
  const [params, setParams] = useSearchParams();
  const filters: Filters = {
    state: params.get("state") ?? "",
    assigned: "",
    customer: "",
    search: params.get("search") ?? "",
    kind: params.get("kind") ?? "",
    unread: params.get("unread") ?? "",
  };
  const after = params.get("after") ?? "",
    base = "/support",
    query = new URLSearchParams({ ...filters, after }).toString();
  const resource = useResource("/conversations?" + query, conversationsSchema);
  useRefreshOnReturn(resource.reload);
  const heading = useResultsFocus(query, resource.loading);
  // Y4: after a keyboard retry, focus the first restored row or the empty state.
  const { region, retry } = useListRetry(query, resource);
  const filtered = Object.values(filters).some(Boolean);
  // R-017: no search or filters before there is a conversation to find (or
  // while a first load fails). Once there has been one, or a filter is
  // active, they stay, so clearing a filter never makes the row flicker.
  const [seen, setSeen] = useState(false);
  if (!seen && (filtered || (resource.data?.conversations.length ?? 0) > 0))
    setSeen(true);
  const searchable = seen || filtered || !!after;
  const firstPage = base + "?" + new URLSearchParams(filters).toString(),
    nextPage = resource.data?.next
      ? base +
        "?" +
        new URLSearchParams({
          ...filters,
          after: resource.data.next,
        }).toString()
      : "";
  const rows = resource.data && resource.data.conversations.length > 0 && (
    <ul className="chat-inbox-list">
      {resource.data.conversations.map((thread) => (
        <InboxRow
          key={thread.id}
          thread={thread}
          to={base + "/" + thread.id}
          state={{ inboxSearch: params.toString() }}
        />
      ))}
    </ul>
  );
  return (
    <section className="chat-inbox" ref={region}>
      <NewConversation
        initiallyOpen={
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
            params.get("listing") ?? "",
          ) || accountRequestSlug.test(params.get("account_request") ?? "")
        }
      />
      {searchable && (
        <InboxFilters
          key={JSON.stringify(filters)}
          value={filters}
          apply={(next) => {
            setParams({ ...next, search: next.search.trim() });
          }}
        />
      )}
      {/* While the list failed, its error panel carries the one retry. */}
      {!resource.error && searchable && (
        <ResultsBar
          count={resource.data?.conversations.length ?? null}
          singular="conversation"
          plural="conversations"
          more={!!resource.data?.next}
        />
      )}
      <h3 ref={heading} tabIndex={-1} className="sr-only">
        Conversation results
      </h3>
      {!resource.data ? (
        resource.loading ? (
          <ListSkeleton label="Loading conversations…" variant="rows" />
        ) : (
          <RegionError
            error={resource.error}
            message="We couldn't load your conversations."
            retry={retry}
          />
        )
      ) : (
        <>
          {resource.data.conversations.length === 0 &&
            (filtered ? (
              <EmptyPanel title="No conversations match these filters">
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
            ) : after ? (
              <EmptyPanel title="No more conversations">
                <Link to={firstPage}>Back to the first conversations</Link>
              </EmptyPanel>
            ) : (
              // The page's one action is "New conversation" above.
              <EmptyPanel title="No conversations yet" icon="chats-circle">
                <p>Start one whenever you need help.</p>
              </EmptyPanel>
            ))}
          {rows}
          {(after || nextPage) && resource.data.conversations.length > 0 && (
            <ListPager>
              {after && (
                <Link className="button secondary compact" to={firstPage}>
                  <span aria-hidden="true">←</span>
                  First conversations
                </Link>
              )}
              {nextPage && (
                <Link className="button secondary compact" to={nextPage}>
                  Next conversations
                  <span aria-hidden="true">→</span>
                </Link>
              )}
            </ListPager>
          )}
        </>
      )}
    </section>
  );
}

/** A new query moves focus to the results heading once its read settles. */
function useResultsFocus(query: string, loading: boolean) {
  const heading = useRef<HTMLHeadingElement>(null),
    lastQuery = useRef(query),
    focusResult = useRef(false);
  useEffect(() => {
    if (lastQuery.current !== query) {
      lastQuery.current = query;
      focusResult.current = true;
    }
    if (focusResult.current && !loading) {
      focusResult.current = false;
      heading.current?.focus();
    }
  }, [query, loading]);
  return heading;
}

/** Admin tone: amber when staff owe the reply, violet when the customer does. */
function staffTone(state: Conversation["state"]): ListTone {
  if (state === "resolved") return "done";
  return state === "open" ? "action" : "working";
}
function threadReference(thread: Conversation) {
  const order = thread.order_id || thread.linked_order_id;
  return order
    ? { word: "Order", id: order.slice(0, 8), to: `/admin/orders/${order}` }
    : thread.submission_id
      ? {
          word: "Submission",
          id: thread.submission_id.slice(0, 8),
          to: `/admin/submissions/${thread.submission_id}`,
        }
      : null;
}
const staffViews: { label: string; query: Record<string, string> }[] = [
  { label: "All conversations", query: {} },
  { label: "Needs staff reply", query: { state: "open" } },
  { label: "Unassigned", query: { assigned: "unassigned" } },
  { label: "Assigned to me", query: { assigned: "me" } },
  { label: "Unread", query: { unread: "true" } },
];

/**
 * Staff Messages queue (04 §14.1 A): ListFilters, saved views, a DataTable
 * whose rows open the conversation, and numbered pagination. The list never
 * shows message text; the API returns none.
 */
function AdminInbox() {
  const [params, setParams] = useSearchParams();
  const filters: Filters = {
    state: params.get("state") ?? "",
    assigned: params.get("assigned") ?? "",
    customer: params.get("customer") ?? "",
    search: params.get("search") ?? "",
    kind: params.get("kind") ?? "",
    unread: params.get("unread") ?? "",
  };
  const after = params.get("after") ?? "",
    base = "/admin/support",
    query = new URLSearchParams({ ...filters, after }).toString();
  const resource = useResource(
    "/admin/conversations?" + query,
    conversationsSchema,
  );
  const heading = useResultsFocus(query, resource.loading);
  const values = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => !!value),
  );
  const filtered = Object.keys(values).length > 0;
  const firstPage =
    base + (filtered ? "?" + new URLSearchParams(values).toString() : "");
  const state = { inboxSearch: params.toString() };
  const currentView = staffViews.find(
    (view) =>
      Object.keys(values).length === Object.keys(view.query).length &&
      Object.entries(view.query).every(
        ([key, value]) => new Map(Object.entries(values)).get(key) === value,
      ),
  );
  const columns: Column<Conversation>[] = [
    {
      key: "subject",
      header: "Conversation",
      cell: (thread) => thread.subject,
      sortValue: (thread) => thread.subject,
    },
    {
      key: "status",
      header: "Status",
      cell: (thread) => (
        <ListPill tone={staffTone(thread.state)}>
          {stateLabel(thread.state)}
        </ListPill>
      ),
      sortValue: (thread) => stateLabel(thread.state),
    },
    {
      key: "unread",
      header: "Unread",
      numeric: true,
      cell: (thread) =>
        thread.unread ? (
          <UnreadBadge>{`${String(thread.unread)} unread`}</UnreadBadge>
        ) : (
          <span className="data-table-quiet">None</span>
        ),
      sortValue: (thread) => thread.unread,
    },
    {
      key: "kind",
      header: "Type",
      cell: (thread) => kindLabel(thread.kind),
      sortValue: (thread) => kindLabel(thread.kind),
    },
    {
      key: "reference",
      header: "Linked record",
      cell: (thread) => {
        const reference = threadReference(thread);
        return reference ? (
          <span>
            {reference.word}{" "}
            <span className="data-table-mono">{reference.id}</span>
          </span>
        ) : (
          <span className="data-table-quiet">None</span>
        );
      },
    },
    {
      key: "assigned",
      header: "Assigned",
      cell: (thread) =>
        thread.assigned_to ? (
          <span className="data-table-mono">
            {thread.assigned_to.slice(0, 8)}
          </span>
        ) : (
          <span className="data-table-quiet">Unassigned</span>
        ),
    },
    {
      key: "updated",
      header: "Updated",
      cell: (thread) => (
        <time dateTime={thread.updated_at}>
          {localDateTime(thread.updated_at)}
        </time>
      ),
      sortValue: (thread) => thread.updated_at,
    },
  ];
  return (
    <section className="staff-inbox">
      <h2 ref={heading} tabIndex={-1} className="sr-only">
        Conversation results
      </h2>
      <ListFilters
        title="Filter conversations"
        values={values}
        search={{
          key: "search",
          label: "Search subject or full reference",
          submit: "Search",
        }}
        fields={[
          {
            key: "state",
            label: "Conversation status",
            options: [
              ["", "All statuses"],
              ["open", stateLabel("open")],
              ["waiting", stateLabel("waiting")],
              ["resolved", stateLabel("resolved")],
            ],
          },
          {
            key: "kind",
            label: "Conversation type",
            options: [
              ["", "All conversations"],
              ["order", kindLabel("order")],
              ["submission", kindLabel("submission")],
              ["presales", kindLabel("presales")],
              ["fulfillment", kindLabel("fulfillment")],
            ],
          },
          {
            key: "unread",
            label: "Read status",
            options: [
              ["", "All messages"],
              ["true", "Unread only"],
            ],
          },
          {
            key: "assigned",
            label: "Staff assignment",
            options: [
              ["", "All assignments"],
              ["me", "Assigned to me"],
              ["unassigned", "Unassigned"],
              ...(filters.assigned &&
              !["me", "unassigned"].includes(filters.assigned)
                ? [[filters.assigned, filters.assigned] as const]
                : []),
            ],
          },
          { key: "customer", label: "Customer ID", maxLength: 80 },
        ]}
        apply={(next) => {
          setParams(next);
        }}
      />
      <p className="quiet">
        Search matches the subject or a full reference. Message text isn’t
        searched.
      </p>
      <DataTable<Conversation>
        id="admin-conversations"
        label="Conversations"
        columns={columns}
        rows={resource.data?.conversations ?? null}
        loading={resource.loading}
        error={
          resource.error
            ? `Your filters are kept. ${errorMessage(resource.error)}`
            : null
        }
        onRetry={resource.reload}
        rowKey={(thread) => thread.id}
        rowName={(thread) => `conversation ${thread.subject}`}
        rowData={(thread) => ({
          "data-conversation-id": thread.id,
          ...(thread.unread ? { "data-unread": "" } : {}),
        })}
        rowLink={(thread) => ({
          to: `${base}/${thread.id}`,
          state,
          label: thread.subject,
        })}
        rowActions={(thread) => {
          const reference = threadReference(thread);
          return [
            {
              label: "Open conversation",
              to: `${base}/${thread.id}`,
              state,
            },
            ...(reference
              ? [
                  {
                    label: reference.to.startsWith("/admin/orders/")
                      ? "Open linked order"
                      : "Open linked submission",
                    to: reference.to,
                  },
                ]
              : []),
          ];
        }}
        toolbar={
          <>
            <SavedViews
              label="Saved conversation views"
              views={staffViews.map((view) => ({
                label: view.label,
                to:
                  base +
                  (Object.keys(view.query).length
                    ? `?${new URLSearchParams(view.query).toString()}`
                    : ""),
                current: currentView === view,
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
          filtered
            ? {
                title: "No conversations match these filters",
                description:
                  "Clear or change the filters to see more conversations.",
                action: (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    onClick={() => {
                      setParams({});
                    }}
                  >
                    Clear filters
                  </button>
                ),
              }
            : after
              ? {
                  title: "No more conversations",
                  description: "This page is past the last conversation.",
                  action: (
                    <Link to={firstPage}>Back to the first conversations</Link>
                  ),
                }
              : {
                  title: "No conversations yet",
                  description:
                    "Customer, seller and order conversations appear here.",
                }
        }
      />
      {resource.data && resource.data.conversations.length > 0 && (
        <TablePagination
          count={resource.data.conversations.length}
          next={resource.data.next}
          noun={["conversation", "conversations"]}
          label="Conversation pages"
        />
      )}
      {/* Round 12 (L3): painted once the list has answered, so the list
          growing past its skeleton never pushes it down (CLS 0.05 at 768). */}
      {(!!resource.data || !!resource.error) && (
        <Disclosure summary="Notification delivery history">
          <Deliveries />
        </Disclosure>
      )}
    </section>
  );
}
