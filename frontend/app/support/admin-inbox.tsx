import { useState } from "react";
import { useI18n } from "../i18n/provider";
import { Link, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { RegionError } from "../ui/feedback";
import { useListRetry } from "../ui/list-retry";
import { formatWaiting } from "../ui/format";
import { useMinuteClock } from "../ui/local-time";
import { localDateTime } from "../ui/data-table";
import { Dialog } from "../ui/primitives/dialog";
import { Note } from "../ui/note";
import {
  PageActions,
  StaffLead,
  Pill,
  StaffEmpty,
  StaffFilters,
  StaffPager,
} from "../admin/staff-page";
import type { ListTone } from "../ui/list-rows";
import { conversationsSchema, type Conversation } from "./model";
import { kindLabel, stateLabel } from "./chat-state";
import { useResultsFocus } from "./inbox";
import Deliveries from "./deliveries";
import "./inbox.css";

type Query = Record<string, string>;

/** The filters a URL carries, without empty ones. */
function filters(params: URLSearchParams): Query {
  return Object.fromEntries(
    ["state", "assigned", "customer", "search", "kind", "unread"].flatMap(
      (key) => {
        const value = params.get(key);
        return value ? [[key, value]] : [];
      },
    ),
  );
}

/** The status a filter set asks for: none on the landing view means open. */
function status(set: Query) {
  if (Object.keys(set).length === 0) return "open";
  return set.state === "all" ? "" : (set.state ?? "");
}

export function InboxLead() {
  const { t } = useI18n("support");
  return (
    <StaffLead>
      {t("support:inbox.staffLead", {
        defaultValue: "Customer, seller and order conversations.",
      })}
    </StaffLead>
  );
}

/**
 * Staff Messages (board AdmMessages, card #568): saved views, one filter
 * row, a table that becomes cards below 1280, and Previous / Next. The
 * list never shows message text; the API returns none.
 */
export default function AdminInbox() {
  const { t, locale } = useI18n("support");
  const [params, setParams] = useSearchParams();
  const base = "/admin/support";
  const set = filters(params);
  // The landing view is "Needs staff reply"; "all" asks for every status.
  const landing = Object.keys(set).length === 0;
  const state = status(set);
  const views: { label: string; query: Query }[] = [
    {
      label: t("support:copy.needsStaffReply", {
        defaultValue: "Needs staff reply",
      }),
      query: {},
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
  const same = (query: Query) =>
    JSON.stringify(Object.entries(query).sort()) ===
    JSON.stringify(Object.entries(set).sort());
  const current =
    views.find((view) => same(view.query)) ??
    (same({ state: "open" }) ? views[0] : undefined);
  const after = params.get("after") ?? "";
  const firstPage = (() => {
    const first = new URLSearchParams(params);
    for (const name of ["after", "offset", "pages"]) first.delete(name);
    const query = first.toString();
    return base + (query ? "?" + query : "");
  })();
  // Card #150: a triage view, or any list of threads staff owe a reply,
  // shows who has waited longest first.
  const query = new URLSearchParams({
    ...set,
    state,
    after,
    ...(current || state === "open" ? { sort: "waiting", dir: "desc" } : {}),
  }).toString();
  const resource = useResource(
    "/admin/conversations?" + query,
    conversationsSchema,
  );
  // A new filter, view or page moves focus to the results once they load.
  const heading = useResultsFocus(query, resource.loading);
  // After a keyboard retry, focus the first restored row or the empty state.
  const { region, retry } = useListRetry(query, resource);
  const now = useMinuteClock();
  const [deliveries, setDeliveries] = useState(false);
  // The status shown stays the status asked for: with no other filter an
  // absent state means "open" (the landing view), with one it means every
  // status, so write it whenever it differs from what the URL would imply.
  // Built on the latest URL, so a search still loading stays (#658).
  const apply = (key: string, value: string) => {
    setParams(
      (previous) => {
        const set = filters(previous);
        const next = new URLSearchParams(set);
        next.delete("state");
        if (key !== "state") {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        const asked = key === "state" ? value : status(set);
        const implied = [...next.keys()].length > 0 ? "" : "open";
        if (asked !== implied) next.set("state", asked || "all");
        return next;
      },
      // Outside a data router updates build on rendered params: render first.
      { flushSync: true },
    );
  };
  const rows = resource.data?.conversations;
  const labels = {
    conversation: t("support:copy.conversation", {
      defaultValue: "Conversation",
    }),
    linked: t("support:copy.linkedRecord", { defaultValue: "Linked record" }),
    status: t("support:copy.status", { defaultValue: "Status" }),
    assigned: t("support:copy.assigned", { defaultValue: "Assigned" }),
    waiting: t("support:copy.waiting", { defaultValue: "Waiting" }),
    updated: t("support:copy.updated", { defaultValue: "Updated" }),
  };
  const title = t("inbox.conversationsTitle", {
    defaultValue: "Conversations",
  });
  return (
    <section className="staff-page msgs-staff" ref={region}>
      <PageActions>
        <button
          type="button"
          className="btn"
          data-variant="quiet"
          aria-haspopup="dialog"
          onClick={() => {
            setDeliveries(true);
          }}
        >
          {t("support:copy.notificationDeliveryHistory", {
            defaultValue: "Notification delivery history",
          })}
        </button>
      </PageActions>
      {deliveries && (
        <Dialog
          size="lg"
          title={t("support:copy.notificationDeliveryHistory", {
            defaultValue: "Notification delivery history",
          })}
          closeLabel={t("support:inbox.close", { defaultValue: "Close" })}
          returnFocus
          onCancel={() => {
            setDeliveries(false);
          }}
        >
          <Deliveries />
        </Dialog>
      )}
      {/* Board AdmMessages and DESIGN.md §6.9: saved views are a segmented
          control; they stay links, so each view keeps its own address. */}
      <nav
        className="msgs-views"
        aria-label={t("inbox.savedConversationViews", {
          defaultValue: "Saved conversation views",
        })}
      >
        {views.map((view) => (
          <Link
            key={view.label}
            to={
              base +
              (Object.keys(view.query).length
                ? `?${new URLSearchParams(view.query).toString()}`
                : "")
            }
            aria-current={current === view ? "page" : undefined}
          >
            {view.label}
          </Link>
        ))}
      </nav>
      <StaffFilters
        label={t("inbox.filterConversations", {
          defaultValue: "Filter conversations",
        })}
        search={{
          key: "search",
          label: t("support:copy.searchSubjectOrFullReference", {
            defaultValue: "Search subject or full reference",
          }),
          value: set.search ?? "",
        }}
        selects={[
          {
            key: "state",
            label: t("support:copy.conversationStatus", {
              defaultValue: "Conversation status",
            }),
            value: state,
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
            value: set.kind ?? "",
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
            label: t("support:copy.readStatus", {
              defaultValue: "Read status",
            }),
            value: set.unread ?? "",
            options: [
              ["", t("support:inbox.readAll", { defaultValue: "All" })],
              ["true", t("support:copy.unread", { defaultValue: "Unread" })],
            ],
          },
          {
            key: "assigned",
            label: t("support:copy.staffAssignment", {
              defaultValue: "Staff assignment",
            }),
            value: set.assigned ?? "",
            options: [
              ["", t("support:inbox.anyone", { defaultValue: "Anyone" })],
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
              ...(set.assigned && !["me", "unassigned"].includes(set.assigned)
                ? [[set.assigned, set.assigned] as const]
                : []),
            ],
          },
        ]}
        apply={apply}
      />
      {set.customer && (
        // Links from a customer's record filter by that customer.
        <Note
          tone="info"
          action={
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              data-size="sm"
              onClick={() => {
                apply("customer", "");
              }}
            >
              {t("support:inbox.showAllCustomers", {
                defaultValue: "Show all customers",
              })}
            </button>
          }
        >
          {t("support:inbox.oneCustomer", {
            defaultValue: "Showing one customer’s conversations.",
          })}
        </Note>
      )}
      {/* Also where a keyboard retry lands once the list loads (useListRetry). */}
      <h2 ref={heading} tabIndex={-1} className="sr-only" data-list-result>
        {t("inbox.conversationResults", {
          defaultValue: "Conversation results",
        })}
      </h2>
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("support:inbox.loadFailure", {
            defaultValue: "We couldn't load your conversations.",
          })}
          retry={retry}
          busy={resource.loading}
        />
      ) : !rows ? (
        <p className="staff-panel-line" role="status">
          {t("inbox.loadingConversations", {
            defaultValue: "Loading conversations…",
          })}
        </p>
      ) : rows.length === 0 && after ? (
        // A later page that came back empty: page 1 may still have rows.
        <StaffEmpty
          title={t("inbox.noMoreConversations", {
            defaultValue: "No more conversations",
          })}
        >
          <Link className="btn" data-variant="secondary" to={firstPage}>
            {t("inbox.backToTheFirstConversations", {
              defaultValue: "Back to the first conversations",
            })}
          </Link>
        </StaffEmpty>
      ) : rows.length === 0 && landing ? (
        // The default view filters nothing by hand: nothing is waiting.
        <StaffEmpty
          title={t("support:inbox.nothingWaiting", {
            defaultValue: "No conversation needs a staff reply.",
          })}
        >
          {t("inbox.staffEmptyHint", {
            defaultValue:
              "Customer, seller and order conversations appear here.",
          })}
        </StaffEmpty>
      ) : rows.length === 0 ? (
        <StaffEmpty
          title={t("support:copy.noConversationsMatchTheseFilters", {
            defaultValue: "No conversations match these filters",
          })}
        >
          {t("inbox.staffEmptyHint", {
            defaultValue:
              "Customer, seller and order conversations appear here.",
          })}
          {/* Clearing every filter shows every status, not just the default. */}
          <Link
            className="btn"
            data-variant="secondary"
            to={base + "?state=all"}
          >
            {t("inbox.clearFilters", { defaultValue: "Clear filters" })}
          </Link>
        </StaffEmpty>
      ) : (
        <div className="staff-table-wrap">
          <table className="staff-t" aria-busy={resource.loading}>
            <caption className="ui-visually-hidden">{title}</caption>
            <thead>
              <tr>
                <th scope="col" data-w="26">
                  {labels.conversation}
                </th>
                <th scope="col" data-w="19">
                  {labels.linked}
                </th>
                <th scope="col" data-w="18">
                  {labels.status}
                </th>
                <th scope="col" data-w="14">
                  {labels.assigned}
                </th>
                <th scope="col" data-w="10">
                  {labels.waiting}
                </th>
                <th scope="col" data-w="12">
                  {labels.updated}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((thread) => (
                <Row
                  key={thread.id}
                  thread={thread}
                  labels={labels}
                  state={{ inboxSearch: params.toString() }}
                  waiting={
                    thread.state_changed_at &&
                    now !== null &&
                    thread.state !== "resolved"
                      ? (formatWaiting(thread.state_changed_at, now, locale) ??
                        "")
                      : ""
                  }
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows && rows.length > 0 && (
        <StaffPager
          label={t("inbox.conversationPages", {
            defaultValue: "Conversation pages",
          })}
          count={rows.length}
          next={resource.data?.next ?? ""}
          nextLabel={t("support:inbox.next", {
            defaultValue: "Next conversations",
          })}
        />
      )}
    </section>
  );
}

function Row({
  thread,
  labels,
  state,
  waiting,
}: {
  thread: Conversation;
  labels: Record<
    "conversation" | "linked" | "status" | "assigned" | "waiting" | "updated",
    string
  >;
  state: { inboxSearch: string };
  waiting: string;
}) {
  const { t, locale, formatNumber } = useI18n("support");
  const order = thread.order_id || thread.linked_order_id;
  return (
    <tr data-unread={thread.unread ? "" : undefined}>
      <td data-label={labels.conversation}>
        <span className="staff-cell">
          <Link
            className="staff-name staff-name-link"
            to={`/admin/support/${thread.id}`}
            state={state}
          >
            <bdi>{thread.subject}</bdi>
            {!!thread.unread && (
              <span className="ui-visually-hidden">
                {", "}
                {t("support:inbox.unreadCount", {
                  defaultValue: "{{countLabel}} unread",
                  countLabel: formatNumber(thread.unread),
                })}
              </span>
            )}
          </Link>
          <span className="staff-small staff-mono msgs-ref" title={thread.id}>
            <bdi dir="ltr">{thread.id}</bdi>
          </span>
        </span>
      </td>
      <td data-label={labels.linked}>
        {order ? (
          <Link className="staff-small" to={`/admin/orders/${order}`}>
            {t("support:copy.openLinkedOrder", {
              defaultValue: "Open linked order",
            })}
          </Link>
        ) : thread.submission_id ? (
          <Link
            className="staff-small"
            to={`/admin/submissions/${thread.submission_id}`}
          >
            {t("support:copy.openLinkedSubmission", {
              defaultValue: "Open linked submission",
            })}
          </Link>
        ) : (
          <span className="staff-subtle">—</span>
        )}
      </td>
      <td data-label={labels.status}>
        <Pill tone={messagesTone(thread.state)}>
          {stateLabel(thread.state, t)}
        </Pill>
      </td>
      <td data-label={labels.assigned}>
        {thread.assigned_to ? (
          <bdi>{thread.assigned_name || thread.assigned_to}</bdi>
        ) : (
          <span className="staff-subtle">
            {t("inbox.unassigned", { defaultValue: "Unassigned" })}
          </span>
        )}
      </td>
      <td data-label={labels.waiting}>
        {waiting && thread.state_changed_at ? (
          <time
            className="staff-small"
            dateTime={thread.state_changed_at}
            title={localDateTime(thread.state_changed_at, locale)}
          >
            {waiting}
          </time>
        ) : (
          <span className="staff-subtle">—</span>
        )}
      </td>
      <td data-label={labels.updated}>
        <time className="staff-small staff-subtle" dateTime={thread.updated_at}>
          {localDateTime(thread.updated_at, locale)}
        </time>
      </td>
    </tr>
  );
}

/** Staff pill (board AdmMessages): amber while staff owe the reply, else neutral. */
function messagesTone(state: Conversation["state"]): ListTone {
  return state === "open" ? "action" : "closed";
}
