import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { conversationsSchema } from "./model";
import Deliveries from "./deliveries";
import NewSupport, { accountRequestSlug } from "./new";
import { kindLabel, stateLabel } from "./chat-state";
import "./chat.css";
import { FilterDisclosure } from "../ui/filter-disclosure";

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
        onSubmit={(event) => {
          event.preventDefault();
          apply(draft);
        }}
        count={[value.state, value.kind, value.unread].filter(Boolean).length}
        applied={[
          ...(value.search ? [`Search: ${value.search}`] : []),
          ...(value.state ? [`Status: ${stateLabel(value.state)}`] : []),
          ...(value.kind ? [`Type: ${kindLabel(value.kind)}`] : []),
          ...(value.unread ? ["Unread only"] : []),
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
            ["fulfillment", "Shared boosting coordination"],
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
      </FilterDisclosure>
    );
  return (
    <form
      className="chat-inbox-filters filter-grid"
      onSubmit={(event) => {
        event.preventDefault();
        apply(draft);
      }}
    >
      <Text
        label="Search conversations"
        value={draft.search}
        change={(search) => {
          setDraft({ ...draft, search });
        }}
        help="Subject or full reference. Message text isn’t searched."
      />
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
          ["fulfillment", "Shared boosting coordination"],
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

      <div className="form-actions">
        <button className="button" type="submit">
          Search conversations
        </button>
      </div>
    </form>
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
  return (
    <section className="chat-inbox">
      <div className="chat-inbox-heading">
        {!admin && <h2>Your conversations</h2>}
      </div>
      {!admin && (
        <details
          open={
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
              params.get("listing") ?? "",
            ) || accountRequestSlug.test(params.get("account_request") ?? "")
          }
        >
          <summary>New conversation</summary>
          <NewSupport />
        </details>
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
      <div
        className={
          admin
            ? "chat-inbox-actions"
            : "chat-inbox-actions compact-list-utilities"
        }
      >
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
        {after && (
          <Link to={base + "?" + new URLSearchParams(filters).toString()}>
            First conversations
          </Link>
        )}
      </div>
      <ErrorNotice error={resource.error} />
      <ResultsHeading ref={heading} tabIndex={-1} className="sr-only">
        Conversation results
      </ResultsHeading>
      {!resource.data ? (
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
          <ul className="chat-inbox-list">
            {resource.data.conversations.map((thread) => (
              <li key={thread.id}>
                <Link
                  to={base + "/" + thread.id}
                  state={{ inboxSearch: params.toString() }}
                >
                  <span>
                    <strong>{thread.subject}</strong>
                    <small>
                      {kindLabel(thread.kind)} · {stateLabel(thread.state)}
                    </small>
                    {(thread.order_id || thread.linked_order_id) && (
                      <small>
                        Order{" "}
                        {(thread.order_id || thread.linked_order_id).slice(
                          0,
                          8,
                        )}
                      </small>
                    )}
                    {thread.submission_id && (
                      <small>
                        Submission {thread.submission_id.slice(0, 8)}
                      </small>
                    )}
                  </span>
                  {!!thread.unread && (
                    <span className="chat-unread">{thread.unread} unread</span>
                  )}
                  <time dateTime={thread.updated_at}>
                    {new Date(thread.updated_at).toLocaleString()}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
          {resource.data.next && (
            <Link
              to={
                base +
                "?" +
                new URLSearchParams({
                  ...filters,
                  after: resource.data.next,
                }).toString()
              }
            >
              Next conversations
            </Link>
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
