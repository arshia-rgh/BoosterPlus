import { useEffect, useId, useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { conversationsSchema } from "./model";
import Deliveries from "./deliveries";
import NewSupport, { accountRequestSlug } from "./new";
import { customerStateLabel, kindLabel, stateLabel } from "./chat-state";
import "./chat.css";
import { FilterDisclosure } from "../ui/filter-disclosure";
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
} from "../ui/list-rows";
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
  admin,
  apply,
}: {
  value: Filters;
  admin: boolean;
  apply: (next: Filters) => void;
}) {
  const [draft, setDraft] = useState(value);
  if (!admin)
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
  return (
    <FilterDisclosure
      search={
        <Text
          label="Search conversations"
          value={draft.search}
          change={(search) => {
            setDraft({ ...draft, search });
          }}
          help="Subject or full reference. Message text isn’t searched."
        />
      }
      searchLabel="Search conversations"
      searchButtonText="Search"
      applyLabel="Search conversations"
      onSubmit={(event) => {
        event.preventDefault();
        apply(draft);
      }}
      count={
        [value.state, value.kind, value.unread, value.assigned].filter(Boolean)
          .length
      }
      applied={[
        ...(value.search ? [`Search: ${value.search}`] : []),
        ...(value.state ? [`Status: ${stateLabel(value.state)}`] : []),
        ...(value.kind ? [`Type: ${kindLabel(value.kind)}`] : []),
        ...(value.unread ? ["Unread only"] : []),
        ...(value.assigned
          ? [
              value.assigned === "me"
                ? "Assigned to me"
                : value.assigned === "unassigned"
                  ? "Unassigned"
                  : `Assignment: ${value.assigned}`,
            ]
          : []),
      ]}
      dirty={JSON.stringify(draft) !== JSON.stringify(value)}
    >
      <Select
        label="Conversation status"
        value={draft.state}
        options={[
          ["", "All statuses"],
          ["open", "Needs staff reply"],
          ["waiting", "Waiting for customer"],
          ["resolved", "Resolved"],
        ]}
        change={(state) => {
          setDraft({ ...draft, state });
        }}
      />
      <Select
        label="Conversation type"
        value={draft.kind}
        options={[
          ["", "All conversations"],
          ["order", "Private order support"],
          ["submission", "Private seller review"],
          ["presales", "Pre-sales support"],
          ["fulfillment", "Shared order chat"],
        ]}
        change={(kind) => {
          setDraft({ ...draft, kind });
        }}
      />
      <Select
        label="Read status"
        value={draft.unread}
        options={[
          ["", "All messages"],
          ["true", "Unread only"],
        ]}
        change={(unread) => {
          setDraft({ ...draft, unread });
        }}
      />
      <Select
        label="Staff assignment"
        value={draft.assigned}
        options={[
          ["", "All assignments"],
          ["me", "Assigned to me"],
          ["unassigned", "Unassigned"],
        ]}
        change={(assigned) => {
          setDraft({ ...draft, assigned });
        }}
      />
    </FilterDisclosure>
  );
}

function rowTone(state: string, admin: boolean): ListTone {
  if (state === "resolved") return "done";
  // Whose move: the customer owes "waiting", staff owe "open".
  return (state === "waiting") !== admin ? "action" : "working";
}

function InboxRow({
  thread,
  admin,
  to,
  state,
}: {
  thread: Conversation;
  admin: boolean;
  to: string;
  state: { inboxSearch: string };
}) {
  const status = admin
    ? stateLabel(thread.state)
    : customerStateLabel(thread.state);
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
        className="inbox-row"
        data-unread={thread.unread ? "" : undefined}
        to={to}
        state={state}
        aria-label={[
          thread.subject,
          status,
          kindLabel(thread.kind),
          reference,
          listDate(thread.updated_at),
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
              <ListPill tone={rowTone(thread.state, admin)}>{status}</ListPill>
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
        <h2>Your conversations</h2>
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
  const ResultsHeading = admin ? "h2" : "h3";
  const [params, setParams] = useSearchParams();
  const filters: Filters = {
    state: params.get("state") ?? "",
    assigned: admin ? (params.get("assigned") ?? "") : "",
    customer: admin ? (params.get("customer") ?? "") : "",
    search: params.get("search") ?? "",
    kind: params.get("kind") ?? "",
    unread: params.get("unread") ?? "",
  };
  const after = params.get("after") ?? "",
    base = (admin ? "/admin" : "") + "/support",
    query = new URLSearchParams({ ...filters, after }).toString();
  const resource = useResource(
    (admin ? "/admin" : "") + "/conversations?" + query,
    conversationsSchema,
  );
  const heading = useRef<HTMLHeadingElement>(null),
    lastQuery = useRef(query),
    focusResult = useRef(false);
  useEffect(() => {
    if (lastQuery.current !== query) {
      lastQuery.current = query;
      focusResult.current = true;
    }
    if (focusResult.current && !resource.loading) {
      focusResult.current = false;
      heading.current?.focus();
    }
  }, [query, resource.loading]);
  const filtered = Object.values(filters).some(Boolean);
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
          admin={admin}
          to={base + "/" + thread.id}
          state={{ inboxSearch: params.toString() }}
        />
      ))}
    </ul>
  );
  return (
    <section className="chat-inbox">
      {!admin && (
        <NewConversation
          initiallyOpen={
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
              params.get("listing") ?? "",
            ) || accountRequestSlug.test(params.get("account_request") ?? "")
          }
        />
      )}
      {admin && filters.customer && (
        <p>
          Customer filter: {filters.customer}{" "}
          <Action
            onClick={() => {
              setParams({ ...filters, customer: "" });
            }}
          >
            Clear customer filter
          </Action>
        </p>
      )}
      <InboxFilters
        key={JSON.stringify(filters)}
        value={filters}
        admin={admin}
        apply={(next) => {
          setParams({ ...next, search: next.search.trim() });
        }}
      />
      {admin ? (
        <div className="chat-inbox-actions compact-list-utilities">
          <Action
            variant="secondary"
            disabled={resource.loading}
            onClick={resource.reload}
          >
            {resource.loading ? "Refreshing inbox…" : "Refresh inbox"}
          </Action>
          {filtered && (
            <Action
              variant="secondary"
              onClick={() => {
                setParams({});
              }}
            >
              Clear filters
            </Action>
          )}
          {after && <Link to={firstPage}>First conversations</Link>}
        </div>
      ) : (
        <ResultsBar
          count={resource.data?.conversations.length ?? null}
          singular="conversation"
          plural="conversations"
          more={!!resource.data?.next}
          loading={resource.loading}
          reload={resource.reload}
        />
      )}
      <ErrorNotice error={resource.error} />
      <ResultsHeading ref={heading} tabIndex={-1} className="sr-only">
        Conversation results
      </ResultsHeading>
      {admin ? (
        !resource.data ? (
          <p role="status">
            {resource.loading
              ? "Loading conversations…"
              : "Conversations could not be loaded. Use Refresh inbox to try again."}
          </p>
        ) : (
          <>
            <p className="quiet" role="status">
              {resource.data.conversations.length === 0
                ? filtered
                  ? "No conversations match these filters. Clear or change the filters to see more."
                  : after
                    ? "No more conversations on this page. Return to the first conversations."
                    : "No conversations yet. Start a conversation when you need help."
                : `Conversations: ${String(resource.data.conversations.length)}${resource.data.next ? " · more available" : ""}`}
            </p>
            {rows}
            {nextPage && <Link to={nextPage}>Next conversations</Link>}
          </>
        )
      ) : !resource.data ? (
        resource.loading ? (
          <ListSkeleton label="Loading conversations…" variant="rows" />
        ) : (
          <EmptyPanel title="Conversations could not be loaded.">
            <button
              type="button"
              className="button secondary compact"
              onClick={resource.reload}
            >
              Try again
            </button>
          </EmptyPanel>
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
              <EmptyPanel title="No conversations yet">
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
      {admin && (
        <details>
          <summary>Notification delivery history</summary>
          <Deliveries />
        </details>
      )}
    </section>
  );
}
