import { type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { RegionError } from "../ui/feedback";
import { useListRetry } from "../ui/list-retry";
import { formatWaiting, useTimeZone } from "../ui/format";
import { useMinuteClock } from "../ui/local-time";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { errorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import { conversationsSchema } from "./model";
import { IdentityRef } from "../ui/identity-ref";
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
  useUrlSort,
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
  const { t } = useI18n("support");
  return (
    <ListFilters
      title={t("inbox.filterConversations", {
        defaultValue: "Filter conversations",
      })}
      values={{
        search: value.search,
        state: value.state,
        kind: value.kind,
        unread: value.unread,
      }}
      search={{
        key: "search",
        label: t("support:copy.searchSubjectOrFullReference", {
          defaultValue: "Search subject or full reference",
        }),
        submit: t("support:copy.search", { defaultValue: "Search" }),
      }}
      fields={[
        {
          key: "state",
          label: t("support:copy.status", { defaultValue: "Status" }),
          options: [
            [
              "",
              t("support:copy.allStatuses", { defaultValue: "All statuses" }),
            ],
            ["waiting", customerStateLabel("waiting", t)],
            ["open", customerStateLabel("open", t)],
            ["resolved", customerStateLabel("resolved", t)],
          ],
        },
        {
          key: "kind",
          label: t("support:copy.type", { defaultValue: "Type" }),
          options: [
            ["", t("support:copy.allTypes", { defaultValue: "All types" })],
            ["order", kindLabel("order", t)],
            ["fulfillment", kindLabel("fulfillment", t)],
            ["submission", kindLabel("submission", t)],
            ["presales", kindLabel("presales", t)],
          ],
        },
        {
          key: "unread",
          label: t("support:copy.messages", { defaultValue: "Messages" }),
          options: [
            [
              "",
              t("support:copy.allConversations", {
                defaultValue: "All conversations",
              }),
            ],
            [
              "true",
              t("support:copy.unreadOnly", { defaultValue: "Unread only" }),
            ],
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
  const { t, locale, formatNumber } = useI18n("support");
  const timeZone = useTimeZone();
  const status = customerStateLabel(thread.state, t);
  const order = thread.order_id || thread.linked_order_id;
  const reference = order
    ? t("support:inbox.orderReference", {
        defaultValue: "Order {{id}}",
        id: order.slice(0, 8),
      })
    : thread.submission_id
      ? t("support:inbox.submissionReference", {
          defaultValue: "Submission {{id}}",
          id: thread.submission_id.slice(0, 8),
        })
      : "";
  const unread = thread.unread
    ? t("support:inbox.unreadCount", {
        defaultValue: "{{countLabel}} unread",
        countLabel: formatNumber(thread.unread),
      })
    : "";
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
          kindLabel(thread.kind, t),
          reference,
          listDate(thread.updated_at, new Date(), timeZone, locale),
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
            <span>{kindLabel(thread.kind, t)}</span>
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
  const { t } = useI18n("support");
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
        <h2 className="sr-only">
          {t("inbox.yourConversations", { defaultValue: "Your conversations" })}
        </h2>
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
          {open
            ? t("support:copy.closeNewConversation", {
                defaultValue: "Close new conversation",
              })
            : t("support:copy.newConversation", {
                defaultValue: "New conversation",
              })}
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
              {t("inbox.newConversation", { defaultValue: "New conversation" })}
            </h3>
            <button type="button" className="list-text-button" onClick={close}>
              {t("inbox.cancel", { defaultValue: "Cancel" })}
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
  const { t } = useI18n("support");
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
          singular={t("support:inbox.conversation", {
            defaultValue: "conversation",
          })}
          plural={t("support:inbox.conversations", {
            defaultValue: "conversations",
          })}
          more={!!resource.data?.next}
        />
      )}
      <h3 ref={heading} tabIndex={-1} className="sr-only">
        {t("inbox.conversationResults", {
          defaultValue: "Conversation results",
        })}
      </h3>
      {!resource.data ? (
        resource.loading ? (
          <ListSkeleton
            label={t("inbox.loadingConversations", {
              defaultValue: "Loading conversations…",
            })}
            variant="rows"
          />
        ) : (
          <RegionError
            error={resource.error}
            message={t("support:inbox.loadFailure", {
              defaultValue: "We couldn't load your conversations.",
            })}
            retry={retry}
          />
        )
      ) : (
        <>
          {resource.data.conversations.length === 0 &&
            (filtered ? (
              <EmptyPanel
                title={t("inbox.noConversationsMatchTheseFilters", {
                  defaultValue: "No conversations match these filters",
                })}
              >
                <button
                  type="button"
                  className="list-text-button"
                  onClick={() => {
                    setParams({});
                  }}
                >
                  {t("inbox.clearFilters", { defaultValue: "Clear filters" })}
                </button>
              </EmptyPanel>
            ) : after ? (
              <EmptyPanel
                title={t("inbox.noMoreConversations", {
                  defaultValue: "No more conversations",
                })}
              >
                <Link to={firstPage}>
                  {t("inbox.backToTheFirstConversations", {
                    defaultValue: "Back to the first conversations",
                  })}
                </Link>
              </EmptyPanel>
            ) : (
              // The page's one action is "New conversation" above.
              <EmptyPanel
                title={t("inbox.noConversationsYet", {
                  defaultValue: "No conversations yet",
                })}
                icon="chats-circle"
              >
                <p>
                  {t("inbox.startOneWheneverYouNeedHelp", {
                    defaultValue: "Start one whenever you need help.",
                  })}
                </p>
              </EmptyPanel>
            ))}
          {rows}
          {(after || nextPage) && resource.data.conversations.length > 0 && (
            <ListPager>
              {after && (
                <Link className="button secondary compact" to={firstPage}>
                  <span aria-hidden="true" data-directional="true">
                    ←
                  </span>
                  {t("support:inbox.first", {
                    defaultValue: "First conversations",
                  })}
                </Link>
              )}
              {nextPage && (
                <Link className="button secondary compact" to={nextPage}>
                  {t("support:inbox.next", {
                    defaultValue: "Next conversations",
                  })}
                  <span aria-hidden="true" data-directional="true">
                    →
                  </span>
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
function useResultsFocus(
  query: string,
  loading: boolean,
  /** Staff list (card #150): what is filtered, the sort, and whether rows came. */
  view?: { filters: string; sort: string; rows: boolean },
) {
  const heading = useRef<HTMLHeadingElement>(null),
    lastQuery = useRef(query),
    last = useRef(view),
    focusResult = useRef<"none" | "results" | "sort">("none");
  useEffect(() => {
    if (lastQuery.current !== query) {
      // Only the sort changed (a header press, even from a later page): the
      // DataTable keeps focus on that header. A filter or view change, which
      // may bring its own default sort, still moves focus to the results.
      const sortOnly =
        !!view &&
        !!last.current &&
        last.current.filters === view.filters &&
        last.current.sort !== view.sort;
      focusResult.current = sortOnly ? "sort" : "results";
      lastQuery.current = query;
    }
    last.current = view;
    if (focusResult.current !== "none" && !loading) {
      // A sort that ends in an error or an empty list has no header to keep.
      if (focusResult.current === "results" || !view?.rows)
        heading.current?.focus();
      focusResult.current = "none";
    }
  });
  return heading;
}

/** Admin tone: amber when staff owe the reply, violet when the customer does. */
export function staffTone(state: Conversation["state"]): ListTone {
  if (state === "resolved") return "done";
  return state === "open" ? "action" : "working";
}
function threadReference(thread: Conversation, t: Translator) {
  const order = thread.order_id || thread.linked_order_id;
  return order
    ? {
        word: t("support:copy.order", { defaultValue: "Order" }),
        id: order.slice(0, 8),
        to: `/admin/orders/${order}`,
      }
    : thread.submission_id
      ? {
          word: t("support:copy.submission", { defaultValue: "Submission" }),
          id: thread.submission_id.slice(0, 8),
          to: `/admin/submissions/${thread.submission_id}`,
        }
      : null;
}
function getStaffViews(
  t: Translator,
): { label: string; query: Record<string, string> }[] {
  return [
    {
      label: t("support:copy.allConversations", {
        defaultValue: "All conversations",
      }),
      query: {},
    },
    {
      label: t("support:copy.needsStaffReply", {
        defaultValue: "Needs staff reply",
      }),
      query: { state: "open" },
    },
    {
      label: t("support:copy.unassigned", { defaultValue: "Unassigned" }),
      query: { assigned: "unassigned" },
    },
    {
      label: t("support:copy.assignedToMe", { defaultValue: "Assigned to me" }),
      query: { assigned: "me" },
    },
    {
      label: t("support:copy.unread", { defaultValue: "Unread" }),
      query: { unread: "true" },
    },
  ];
}

/**
 * Staff Messages queue (04 §14.1 A): ListFilters, saved views, a DataTable
 * whose rows open the conversation, and numbered pagination. The list never
 * shows message text; the API returns none.
 */
function AdminInbox() {
  const { t, locale, formatNumber } = useI18n("support");
  const [params, setParams] = useSearchParams();
  const filters: Filters = {
    state: params.get("state") ?? "",
    assigned: params.get("assigned") ?? "",
    customer: params.get("customer") ?? "",
    search: params.get("search") ?? "",
    kind: params.get("kind") ?? "",
    unread: params.get("unread") ?? "",
  };
  const values = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => !!value),
  );
  const staffViews = getStaffViews(t);
  const currentView = staffViews.find(
    (view) =>
      Object.keys(values).length === Object.keys(view.query).length &&
      Object.entries(view.query).every(
        ([key, value]) => new Map(Object.entries(values)).get(key) === value,
      ),
  );
  // A triage view (any saved view but All) shows one time column by
  // default, Waiting, so the table fits its column from 1280 (§8.2); the
  // All view shows Updated. Both stay under Columns (card #150).
  const triage = !!currentView && Object.keys(currentView.query).length > 0;
  // Card #150: a triage view lists who has waited longest first.
  const ordering = useUrlSort(
    params,
    setParams,
    triage
      ? { key: "waiting", direction: "descending" }
      : { key: "updated", direction: "descending" },
    ["waiting", "updated"],
  );
  const after = params.get("after") ?? "",
    base = "/admin/support",
    query = new URLSearchParams({
      ...filters,
      after,
      ...ordering.query,
    }).toString();
  const resource = useResource(
    "/admin/conversations?" + query,
    conversationsSchema,
  );
  const heading = useResultsFocus(query, resource.loading, {
    filters: new URLSearchParams(filters).toString(),
    sort: new URLSearchParams(ordering.query).toString(),
    rows: !resource.error && (resource.data?.conversations.length ?? 0) > 0,
  });
  const now = useMinuteClock();
  const filtered = Object.keys(values).length > 0;
  // The first page keeps the chosen sort (card #150).
  const first = new URLSearchParams(values);
  for (const key of ["sort", "dir"])
    if (params.has(key)) first.set(key, params.get(key) ?? "");
  const firstPage = base + (first.toString() ? "?" + first.toString() : "");
  const state = { inboxSearch: params.toString() };
  const columns: Column<Conversation>[] = [
    {
      key: "subject",
      header: t("support:copy.conversation", { defaultValue: "Conversation" }),
      cell: (thread) => thread.subject,
    },
    {
      key: "status",
      header: t("support:copy.status", { defaultValue: "Status" }),
      cell: (thread) => (
        <ListPill tone={staffTone(thread.state)}>
          {stateLabel(thread.state, t)}
        </ListPill>
      ),
    },
    {
      key: "waiting",
      header: t("support:copy.waiting", { defaultValue: "Waiting" }),
      numeric: true,
      // A resolved thread is not waiting on anyone.
      cell: (thread) => {
        const since = thread.state_changed_at;
        const text =
          since && now !== null && thread.state !== "resolved"
            ? formatWaiting(since, now, locale)
            : null;
        return since && text ? (
          <time dateTime={since} title={localDateTime(since, locale)}>
            {text}
          </time>
        ) : null;
      },
      sortKey: "waiting",
      sortFirst: "descending",
      defaultHidden: !triage,
    },
    {
      key: "unread",
      header: t("support:copy.unread", { defaultValue: "Unread" }),
      numeric: true,
      cell: (thread) =>
        thread.unread ? (
          <UnreadBadge>
            {t("support:inbox.unreadCount", {
              defaultValue: "{{countLabel}} unread",
              countLabel: formatNumber(thread.unread),
            })}
          </UnreadBadge>
        ) : (
          <span className="data-table-quiet">
            {t("inbox.none", { defaultValue: "None" })}
          </span>
        ),
    },
    {
      key: "kind",
      header: t("support:copy.type", { defaultValue: "Type" }),
      cell: (thread) => kindLabel(thread.kind, t),
    },
    {
      key: "reference",
      header: t("support:copy.linkedRecord", { defaultValue: "Linked record" }),
      cell: (thread) => {
        const reference = threadReference(thread, t);
        return reference ? (
          <span>
            {reference.word}{" "}
            <span className="data-table-mono">{reference.id}</span>
          </span>
        ) : (
          <span className="data-table-quiet">
            {t("inbox.none", { defaultValue: "None" })}
          </span>
        );
      },
    },
    {
      key: "assigned",
      header: t("support:copy.assigned", { defaultValue: "Assigned" }),
      cell: (thread) =>
        thread.assigned_to ? (
          <IdentityRef
            kind={t("support:copy.staffMember", {
              defaultValue: "Staff member",
            })}
            id={thread.assigned_to}
            name={thread.assigned_name}
            person
          />
        ) : (
          <span className="data-table-quiet">
            {t("inbox.unassigned", { defaultValue: "Unassigned" })}
          </span>
        ),
    },
    {
      key: "updated",
      header: t("support:copy.updated", { defaultValue: "Updated" }),
      cell: (thread) => (
        <time dateTime={thread.updated_at}>
          {localDateTime(thread.updated_at, locale)}
        </time>
      ),
      sortKey: "updated",
      defaultHidden: triage,
    },
  ];
  return (
    <section className="staff-inbox">
      <h2 ref={heading} tabIndex={-1} className="sr-only">
        {t("inbox.conversationResults", {
          defaultValue: "Conversation results",
        })}
      </h2>
      <ListFilters
        title={t("inbox.filterConversations", {
          defaultValue: "Filter conversations",
        })}
        values={values}
        search={{
          key: "search",
          label: t("support:copy.searchSubjectOrFullReference", {
            defaultValue: "Search subject or full reference",
          }),
          submit: t("support:copy.search", { defaultValue: "Search" }),
        }}
        fields={[
          {
            key: "state",
            label: t("support:copy.conversationStatus", {
              defaultValue: "Conversation status",
            }),
            options: [
              [
                "",
                t("support:copy.allStatuses", { defaultValue: "All statuses" }),
              ],
              ["open", stateLabel("open", t)],
              ["waiting", stateLabel("waiting", t)],
              ["resolved", stateLabel("resolved", t)],
            ],
          },
          {
            key: "kind",
            label: t("support:copy.conversationType", {
              defaultValue: "Conversation type",
            }),
            options: [
              [
                "",
                t("support:copy.allConversations", {
                  defaultValue: "All conversations",
                }),
              ],
              ["order", kindLabel("order", t)],
              ["submission", kindLabel("submission", t)],
              ["presales", kindLabel("presales", t)],
              ["fulfillment", kindLabel("fulfillment", t)],
            ],
          },
          {
            key: "unread",
            label: t("support:copy.readStatus", {
              defaultValue: "Read status",
            }),
            options: [
              [
                "",
                t("support:copy.allMessages", { defaultValue: "All messages" }),
              ],
              [
                "true",
                t("support:copy.unreadOnly", { defaultValue: "Unread only" }),
              ],
            ],
          },
          {
            key: "assigned",
            label: t("support:copy.staffAssignment", {
              defaultValue: "Staff assignment",
            }),
            options: [
              [
                "",
                t("support:copy.allAssignments", {
                  defaultValue: "All assignments",
                }),
              ],
              [
                "me",
                t("support:copy.assignedToMe", {
                  defaultValue: "Assigned to me",
                }),
              ],
              [
                "unassigned",
                t("support:copy.unassigned", { defaultValue: "Unassigned" }),
              ],
              ...(filters.assigned &&
              !["me", "unassigned"].includes(filters.assigned)
                ? [[filters.assigned, filters.assigned] as const]
                : []),
            ],
          },
          {
            key: "customer",
            label: t("support:copy.customerID", {
              defaultValue: "Customer ID",
            }),
            maxLength: 80,
          },
        ]}
        apply={(next) => {
          setParams(next);
        }}
      />
      <p className="quiet">
        {t("inbox.searchMatchesTheSubjectOrAFull", {
          defaultValue:
            "Search matches the subject or a full reference. Message text isn’t searched.",
        })}
      </p>
      <DataTable<Conversation>
        id="admin-conversations"
        label={t("inbox.conversationsTitle", { defaultValue: "Conversations" })}
        columns={columns}
        rows={resource.data?.conversations ?? null}
        loading={resource.loading}
        error={
          resource.error
            ? t("support:inbox.filtersKept", {
                defaultValue: "Your filters are kept. {{message}}",
                message: errorMessage(resource.error, t, locale),
              })
            : null
        }
        onRetry={resource.reload}
        rowKey={(thread) => thread.id}
        serverSort={ordering}
        rowName={(thread) =>
          t("support:inbox.rowName", {
            defaultValue: "conversation {{subject}}",
            subject: thread.subject,
          })
        }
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
          const reference = threadReference(thread, t);
          return [
            {
              label: t("support:copy.openConversation", {
                defaultValue: "Open conversation",
              }),
              to: `${base}/${thread.id}`,
              state,
            },
            ...(reference
              ? [
                  {
                    label: reference.to.startsWith("/admin/orders/")
                      ? t("support:copy.openLinkedOrder", {
                          defaultValue: "Open linked order",
                        })
                      : t("support:copy.openLinkedSubmission", {
                          defaultValue: "Open linked submission",
                        }),
                    to: reference.to,
                  },
                ]
              : []),
          ];
        }}
        toolbar={
          <>
            <SavedViews
              label={t("inbox.savedConversationViews", {
                defaultValue: "Saved conversation views",
              })}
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
                title: t("support:copy.noConversationsMatchTheseFilters", {
                  defaultValue: "No conversations match these filters",
                }),
                description: t(
                  "support:copy.clearOrChangeTheFiltersToSeeMoreConversations",
                  {
                    defaultValue:
                      "Clear or change the filters to see more conversations.",
                  },
                ),
                action: (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    onClick={() => {
                      setParams({});
                    }}
                  >
                    {t("inbox.clearFilters", { defaultValue: "Clear filters" })}
                  </button>
                ),
              }
            : after
              ? {
                  title: t("support:copy.noMoreConversations", {
                    defaultValue: "No more conversations",
                  }),
                  description: t(
                    "support:copy.thisPageIsPastTheLastConversation",
                    {
                      defaultValue: "This page is past the last conversation.",
                    },
                  ),
                  action: (
                    <Link to={firstPage}>
                      {t("inbox.backToTheFirstConversations", {
                        defaultValue: "Back to the first conversations",
                      })}
                    </Link>
                  ),
                }
              : {
                  title: t("support:copy.noConversationsYet", {
                    defaultValue: "No conversations yet",
                  }),
                  description: t(
                    "support:copy.customerSellerAndOrderConversationsAppearHere",
                    {
                      defaultValue:
                        "Customer, seller and order conversations appear here.",
                    },
                  ),
                }
        }
      />
      {resource.data && resource.data.conversations.length > 0 && (
        <TablePagination
          count={resource.data.conversations.length}
          next={resource.data.next}
          noun={["conversation", "conversations"]}
          label={t("inbox.conversationPages", {
            defaultValue: "Conversation pages",
          })}
        />
      )}
      {/* Round 12 (L3): painted once the list has answered, so the list
          growing past its skeleton never pushes it down (CLS 0.05 at 768). */}
      {(!!resource.data || !!resource.error) && (
        <Disclosure
          summary={t("support:copy.notificationDeliveryHistory", {
            defaultValue: "Notification delivery history",
          })}
        >
          <Deliveries />
        </Disclosure>
      )}
    </section>
  );
}
