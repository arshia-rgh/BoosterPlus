import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { RegionError } from "../ui/feedback";
import { useListRetry } from "../ui/list-retry";
import { useTimeZone } from "../ui/format";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { conversationsSchema } from "./model";
import NewSupport, { accountRequestSlug } from "./new";
import { customerStateLabel, kindLabel } from "./chat-state";
import "./chat.css";
import "./inbox.css";
import { HeaderActions, HeaderLead } from "./header-slots";
import { Check, Select, Text } from "../catalog/controls";
import { Dialog } from "../ui/primitives/dialog";
import { Icon } from "../ui/icon";
import { RelativeTime } from "../ui/local-time";
import {
  EmptyPanel,
  ListPager,
  ListPill,
  ListSkeleton,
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

/** The board's filter card: applies on change; the search on Enter. */
function CustomerFilters({
  value,
  apply,
}: {
  value: Filters;
  apply: (next: Filters) => void;
}) {
  const { t } = useI18n("support");
  const [search, setSearch] = useState(value.search);
  // A select or checkbox keeps the applied search; only Enter applies the draft.
  const set = (patch: Partial<Filters>) => {
    apply({ ...value, ...patch });
  };
  return (
    <form
      role="search"
      aria-label={t("inbox.filterConversations", {
        defaultValue: "Filter conversations",
      })}
      className="msgs-filters"
      onSubmit={(event) => {
        event.preventDefault();
        set({ search: search.trim() });
      }}
    >
      <div className="msgs-filter-search">
        <Text
          label={t("support:copy.searchSubjectOrFullReference", {
            defaultValue: "Search subject or full reference",
          })}
          placeholder={t("support:inbox.searchPlaceholder", {
            defaultValue: "Subject or reference",
          })}
          value={search}
          change={setSearch}
        />
      </div>
      <div className="msgs-filter-select">
        <Select
          label={t("support:copy.status", { defaultValue: "Status" })}
          value={value.state}
          options={[
            ["", t("support:inbox.anyStatus", { defaultValue: "Any status" })],
            ["open", customerStateLabel("open", t)],
            ["waiting", customerStateLabel("waiting", t)],
            ["resolved", customerStateLabel("resolved", t)],
          ]}
          change={(state) => {
            set({ state });
          }}
        />
      </div>
      <div className="msgs-filter-select">
        <Select
          label={t("support:copy.type", { defaultValue: "Type" })}
          value={value.kind}
          options={[
            ["", t("support:copy.allTypes", { defaultValue: "All types" })],
            [
              "order",
              t("support:inbox.kindOrders", { defaultValue: "Orders" }),
            ],
            // The booster chat is its own kind on the server (exact match).
            ["fulfillment", kindLabel("fulfillment", t)],
            ["submission", kindLabel("submission", t)],
            [
              "presales",
              t("support:inbox.kindGeneral", { defaultValue: "General" }),
            ],
          ]}
          change={(kind) => {
            set({ kind });
          }}
        />
      </div>
      <div className="msgs-filter-check">
        <Check
          label={t("support:copy.unreadOnly", { defaultValue: "Unread only" })}
          value={value.unread === "true"}
          change={(on) => {
            set({ unread: on ? "true" : "" });
          }}
        />
      </div>
    </form>
  );
}

/** Customer pill: Open (info), Answered (jade), Closed (neutral). */
function rowTone(state: string): ListTone {
  if (state === "resolved") return "closed";
  return state === "waiting" ? "done" : "working";
}

/** A thread row's accessible name as one message; reference and unread are optional. */
function rowLabel(
  t: Translator,
  values: {
    subject: string;
    status: string;
    reference: string;
    date: string;
    unread: string;
  },
) {
  if (values.reference && values.unread)
    return t("support:inbox.rowLabelReferenceUnread", {
      defaultValue:
        "{{subject}} · {{status}} · {{reference}} · {{date}} · {{unread}}",
      ...values,
    });
  if (values.reference)
    return t("support:inbox.rowLabelReference", {
      defaultValue: "{{subject}} · {{status}} · {{reference}} · {{date}}",
      ...values,
    });
  if (values.unread)
    return t("support:inbox.rowLabelUnread", {
      defaultValue: "{{subject}} · {{status}} · {{date}} · {{unread}}",
      ...values,
    });
  return t("support:inbox.rowLabel", {
    defaultValue: "{{subject}} · {{status}} · {{date}}",
    ...values,
  });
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
  const { t, i18n, locale, formatNumber } = useI18n("support");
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
    <li className="msgs-item">
      <Link
        data-list-result
        className="msgs-row"
        to={to}
        state={state}
        aria-label={rowLabel(t, {
          subject: thread.subject,
          status,
          reference,
          date: listDate(thread.updated_at, new Date(), timeZone, locale),
          unread,
        })}
      >
        <span className="msgs-avatar" aria-hidden="true">
          {"PLAYORA".slice(0, 1)}
        </span>
        <span className="msgs-text">
          <span className="msgs-subject">
            <bdi>{thread.subject}</bdi>
          </span>
          <span className="msgs-meta">
            {reference && (
              <>
                <bdi>{reference}</bdi>
                {" · "}
              </>
            )}
            {/* One whole message, so each language places the time itself. */}
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="support:inbox.updatedAt"
              defaults="Updated <time/>"
              values={{}}
              components={{ time: <RelativeTime value={thread.updated_at} /> }}
            />
          </span>
        </span>
        <span className="msgs-end">
          {thread.unread > 0 && (
            <span className="msgs-badge" aria-hidden="true">
              {formatNumber(thread.unread)}
            </span>
          )}
          <ListPill tone={rowTone(thread.state)}>{status}</ListPill>
          <Icon name="arrow-right" directional className="msgs-chevron" />
        </span>
      </Link>
    </li>
  );
}

function NewConversation({
  initiallyOpen,
  closed,
}: {
  initiallyOpen: boolean;
  /** A conversation may exist by now (its first message unconfirmed). */
  closed: () => void;
}) {
  const { t } = useI18n("support");
  const navigate = useNavigate();
  const [open, setOpen] = useState(initiallyOpen);
  // Set once the dialog has created a conversation (its first message may have failed).
  const created = useRef("");
  // A start request in flight finishes in the open dialog, never a closed one.
  const [pending, setPending] = useState(false);
  const close = () => {
    if (pending) return;
    setOpen(false);
    // Closing then opens it, so an empty conversation never sits unexplained.
    if (created.current) void navigate("/support/" + created.current);
    else closed();
  };
  return (
    <>
      <button
        type="button"
        className="btn"
        data-variant="primary"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        <Icon name="plus" size="sm" />
        {t("support:copy.newConversation", {
          defaultValue: "New conversation",
        })}
      </button>
      {open && (
        <Dialog
          className="chat-start-dialog"
          size="md"
          title={t("support:copy.startAConversation", {
            defaultValue: "Start a conversation",
          })}
          closeLabel={t("support:inbox.close", { defaultValue: "Close" })}
          initialFocus="first-field"
          returnFocus
          onCancel={close}
          closeDisabled={pending}
        >
          <NewSupport
            cancel={close}
            opened={(id) => {
              created.current = id;
            }}
            pending={setPending}
          />
        </Dialog>
      )}
    </>
  );
}

export default function Inbox() {
  return <CustomerInbox />;
}

function CustomerInbox() {
  const { t } = useI18n("support");
  const [params, setParams] = useSearchParams();
  // The way back keeps the filters, never a start-dialog link (listing, request).
  const listSearch = new URLSearchParams(
    [...params].filter(
      ([key]) => key !== "listing" && key !== "account_request",
    ),
  ).toString();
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
  return (
    <section className="msgs-page" ref={region}>
      <HeaderLead>
        {t("support:inbox.lead", {
          defaultValue: "Conversations with PLAYORA support.",
        })}
      </HeaderLead>
      <HeaderActions>
        <NewConversation
          initiallyOpen={
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
              params.get("listing") ?? "",
            ) || accountRequestSlug.test(params.get("account_request") ?? "")
          }
          closed={resource.reload}
        />
      </HeaderActions>
      {searchable && (
        <CustomerFilters
          key={JSON.stringify(filters)}
          value={filters}
          apply={(next) => {
            // Render before the next event, so a quick second change builds
            // on this one (navigation is a transition otherwise).
            setParams(
              Object.fromEntries(
                Object.entries(next).filter(([, value]) => value),
              ),
              { flushSync: true },
            );
          }}
        />
      )}
      <h2 ref={heading} tabIndex={-1} className="sr-only">
        {t("inbox.conversationResults", {
          defaultValue: "Conversation results",
        })}
      </h2>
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
      ) : resource.data.conversations.length === 0 ? (
        filtered ? (
          <EmptyPanel
            title={t("inbox.noConversationsMatchTheseFilters", {
              defaultValue: "No conversations match these filters",
            })}
            icon="magnifying-glass"
          >
            <p>
              {t("inbox.customerEmptyHint", {
                defaultValue: "Your conversations with PLAYORA appear here.",
              })}
            </p>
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
          // The page's one action is "New conversation" in the header.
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
        )
      ) : (
        <>
          <ul className="msgs-list">
            {resource.data.conversations.map((thread) => (
              <InboxRow
                key={thread.id}
                thread={thread}
                to={base + "/" + thread.id}
                state={{ inboxSearch: listSearch }}
              />
            ))}
          </ul>
          {(after || nextPage) && (
            <ListPager>
              {after && (
                <Link
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  to={firstPage}
                >
                  <Icon name="arrow-left" size="sm" directional />
                  {t("support:inbox.first", {
                    defaultValue: "First conversations",
                  })}
                </Link>
              )}
              {nextPage && (
                <Link
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  to={nextPage}
                >
                  {t("support:inbox.next", {
                    defaultValue: "Next conversations",
                  })}
                  <Icon name="arrow-right" size="sm" directional />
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
export function useResultsFocus(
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

export function staffTone(state: Conversation["state"]): ListTone {
  if (state === "resolved") return "done";
  return state === "open" ? "action" : "working";
}
