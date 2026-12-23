import { OwnConnectionNotice } from "../ui/connection-notice";
import {
  retryConnection,
  useConnectionLost,
} from "../ui/connection-notice-store";
import { type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useTimeZone } from "../ui/format";
import { useListRetry } from "../ui/list-retry";
import { PanelState, RegionError } from "../ui/feedback";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { Loading } from "../ui/loading";
import { TableRegion } from "../ui/primitives";
import { Card, GameTag } from "../ui/primitives/surfaces";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
  type Location,
} from "../portal-router";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import {
  reconnectedEvent,
  sessionEventMatches,
  sessionVerificationReason,
  type VerificationReason,
} from "../identity/portal";
import { APIError } from "../identity/api";
import { VerificationLink } from "../account/return-path";
import { focusValidationTarget } from "../ui/form-validation";
import { denied } from "../support/chat-state";
import Thread from "../support/thread";
import { useResource } from "../orders/resource";
import { RecordShell } from "../ui/record-shell";
import { Note } from "../ui/note";
import { serviceTitle, workStatus, workTone } from "./work-presentation";
import { ListPill, ListSkeleton } from "../ui/list-rows";
import { WorkHead } from "./work-head";
import { AvailabilityButton, WorkLink } from "./booster-home";
import {
  PayAgreementCard,
  StartChecklist,
  WorkFacts,
  WorkStatusNote,
  WorkSteps,
} from "./pro-order";
import { listingSchema, workSchema, type Work } from "./model";
import { WorkSummary } from "./work-summary";
import AssignmentActions from "./readiness";
import { orderClarity } from "../orders/order-clarity";
import { useWorkReadiness } from "../orders/order-work";

import Bookings from "./bookings";
import { sessionTime } from "./agenda";
import "../orders/order-workspace.css";
import "./booster.css";
import "../ui/data-table.css";
const sourceSchema = z.object({
  assignmentSearch: z.string().max(2048).optional(),
  assignmentOrigin: z.enum(["calendar", "overview"]).optional(),
});
const sections = (t: Translator) => [
  {
    id: "overview",
    label: t("fulfillment:copy.overview", { defaultValue: "Overview" }),
  },
  {
    id: "progress",
    label: t("fulfillment:copy.progress", { defaultValue: "Progress" }),
  },
  {
    id: "messages",
    label: t("fulfillment:copy.messagesProof", {
      defaultValue: "Messages & proof",
    }),
  },
  {
    id: "sessions",
    label: t("fulfillment:copy.sessions", { defaultValue: "Sessions" }),
  },
];
const assignmentStates = [
  "",
  "active",
  "queued",
  "in_progress",
  "on_hold",
  "review",
  "completed",
] as const;

/**
 * Pro assigned work (canvas board ProOrders): search and status apply as
 * they change (no Apply button), a six-column table that becomes
 * label/value rows below 1280, and paging by the API's cursor.
 */
export function BoosterQueue() {
  const viewerZone = useTimeZone();
  const { t, formatNumber, locale, formatMoney } = useI18n("fulfillment");
  const [params, setParams] = useSearchParams();
  const applied = params.get("search") ?? "";
  const state = params.get("state") ?? "";
  const query = new URLSearchParams({
    after: params.get("after") ?? "",
    search: applied,
    state,
  });
  const resource = useResource(
    `/booster/fulfillment?${query.toString()}`,
    listingSchema,
  );
  const { region, retry } = useListRetry<HTMLDivElement>(
    query.toString(),
    resource,
  );
  useRefreshOnReturn(resource.reload);
  const [draft, setDraft] = useState(applied);
  const apply = useCallback(
    (next: Record<string, string>, replace = false) => {
      setParams(
        (previous) => {
          const result = new URLSearchParams(previous);
          result.delete("after");
          for (const [key, value] of Object.entries(next))
            if (value) result.set(key, value);
            else result.delete(key);
          return result;
        },
        // Commit outside a transition, before the next event: the next
        // change builds on the rendered params (#634). This holds while
        // query changes run no loader (shouldRevalidateLocale).
        { replace, flushSync: true },
      );
    },
    [setParams],
  );
  // Back and forward move the field with the URL; typing does not.
  const [shown, setShown] = useState(applied);
  if (shown !== applied) {
    setShown(applied);
    if (draft.trim() !== applied) setDraft(applied);
  }
  useEffect(() => {
    if (draft.trim() === applied) return;
    const timer = window.setTimeout(() => {
      apply({ search: draft.trim() }, true);
    }, 400);
    return () => {
      window.clearTimeout(timer);
    };
  }, [draft, applied, apply]);
  const page = (after: string) => {
    // Only `after` may be stale here; every other write goes through
    // apply(), which commits before the next event and drops `after`.
    setParams((previous) => {
      const result = new URLSearchParams(previous);
      if (after) result.set("after", after);
      else result.delete("after");
      return result;
    });
  };
  const columns = {
    assignment: t("boosterWorkspace.columnAssignment", {
      defaultValue: "Assignment",
    }),
    service: t("boosterWorkspace.columnService", { defaultValue: "Service" }),
    mode: t("boosterWorkspace.columnMode", { defaultValue: "Mode" }),
    status: t("boosterWorkspace.columnStatus", { defaultValue: "Status" }),
    progress: t("boosterWorkspace.columnProgress", {
      defaultValue: "Progress",
    }),
    pay: t("boosterWorkspace.columnPay", { defaultValue: "Pay" }),
  };
  const items = resource.data?.items ?? [];
  const filtered = !!(applied || state);
  return (
    <div className="work-page" ref={region}>
      <WorkHead
        title={t("copy.assignedWork", { defaultValue: "Assigned work" })}
        lead={t("boosterWorkspace.onlyYourAssignedWorkAppearsHereEach", {
          defaultValue:
            "Only your assigned work appears here. Each assignment keeps its instructions, progress, messages and sessions together.",
        })}
        actions={<AvailabilityButton icon />}
      />
      {/* The table region carries the name; one landmark per name. */}
      <section className="work-queue">
        <h2>
          {t("boosterWorkspace.assignmentQueue", {
            defaultValue: "Assignment queue",
          })}
        </h2>
        <form
          className="work-filters"
          role="search"
          aria-label={t("boosterWorkspace.filterAssignments", {
            defaultValue: "Filter assignments",
          })}
          onSubmit={(event) => {
            event.preventDefault();
            apply({ search: draft.trim() });
          }}
        >
          <div className="ui-field work-filter-search">
            <label htmlFor="work-search">
              {t("boosterWorkspace.searchGameOrFullOrderID", {
                defaultValue: "Search game or full order ID",
              })}
            </label>
            <input
              id="work-search"
              type="search"
              value={draft}
              placeholder={t("boosterWorkspace.searchGameOrFullOrderID", {
                defaultValue: "Search game or full order ID",
              })}
              onChange={(event) => {
                setDraft(event.target.value);
              }}
            />
          </div>
          <div className="ui-field work-filter-state">
            <label htmlFor="work-state">
              {t("boosterWorkspace.assignmentStatus", {
                defaultValue: "Assignment status",
              })}
            </label>
            <select
              id="work-state"
              value={state}
              onChange={(event) => {
                apply({ state: event.target.value, search: draft.trim() });
              }}
            >
              {assignmentStates.map((value) => (
                <option key={value} value={value}>
                  {queueStateLabel(value, t)}
                </option>
              ))}
            </select>
          </div>
        </form>
        {!!resource.error && (
          <RegionError
            error={resource.error}
            message={t("fulfillment:boosterWorkspace.loadError", {
              defaultValue: "Your assignments couldn’t load.",
            })}
            retry={retry}
            busy={resource.loading}
          />
        )}
        {!resource.data && resource.loading ? (
          <ListSkeleton
            label={t("boosterWorkspace.loadingAssignedWork", {
              defaultValue: "Loading assigned work…",
            })}
            variant="rows"
          />
        ) : resource.data && !items.length ? (
          <div data-list-result tabIndex={-1} className="work-empty">
            {filtered ? (
              <PanelState
                kind="empty"
                icon="magnifying-glass"
                title={t("fulfillment:copy.noAssignmentsMatchTheseFilters", {
                  defaultValue: "No assignments match these filters.",
                })}
                description={t("boosterWorkspace.clearSearchOrStatus", {
                  defaultValue: "Clear the search or choose another status.",
                })}
              >
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  onClick={() => {
                    setDraft("");
                    apply({ search: "", state: "" });
                  }}
                >
                  {t("boosterWorkspace.clearFilters", {
                    defaultValue: "Clear filters",
                  })}
                </button>
              </PanelState>
            ) : (
              <PanelState
                kind="empty"
                icon="package"
                title={t("boosterWorkspace.noAssignedWorkYet", {
                  defaultValue: "No assigned work yet.",
                })}
                description={t("boosterWorkspace.keepAvailabilityCurrent", {
                  defaultValue: "Keep your availability current.",
                })}
              >
                <AvailabilityButton />
              </PanelState>
            )}
          </div>
        ) : (
          !!items.length && (
            <>
              <div className="data-table work-table" data-density="comfortable">
                <TableRegion
                  label={t("boosterWorkspace.assignmentQueue", {
                    defaultValue: "Assignment queue",
                  })}
                  className="data-table-region"
                >
                  <table aria-busy={resource.loading || undefined}>
                    <thead>
                      <tr>
                        <th scope="col" data-primary>
                          {columns.assignment}
                        </th>
                        <th scope="col">{columns.service}</th>
                        <th scope="col">{columns.mode}</th>
                        <th scope="col">{columns.status}</th>
                        <th scope="col">{columns.progress}</th>
                        <th scope="col" data-numeric>
                          {columns.pay}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((work) => (
                        <tr key={work.order_id}>
                          <td data-primary>
                            <Link
                              className="data-table-row-link work-ref"
                              data-list-result
                              to={`/booster/orders/${work.order_id}`}
                              state={{ assignmentSearch: params.toString() }}
                              aria-label={t(
                                "fulfillment:sentences.viewAssignmentService",
                                {
                                  defaultValue:
                                    "View assignment {{id}} · {{service}} · {{game}}",
                                  id: work.order_id.slice(0, 8),
                                  service: serviceTitle(work, t),
                                  game: work.game,
                                },
                              )}
                            >
                              {work.order_id.slice(0, 8)}
                            </Link>
                          </td>
                          <td data-label={columns.service}>
                            <span className="work-cell">
                              <span>{serviceTitle(work, t)}</span>
                              <GameTag game={work.game_slug ?? ""}>
                                {work.game}
                              </GameTag>
                            </span>
                          </td>
                          <td data-label={columns.mode}>
                            <ListPill tone="closed">
                              {work.mode === "account"
                                ? t("fulfillment:copy.playOnAccount", {
                                    defaultValue: "Play on account",
                                  })
                                : t("fulfillment:copy.playTogether", {
                                    defaultValue: "Play together",
                                  })}
                            </ListPill>
                          </td>
                          <td data-label={columns.status}>
                            <ListPill tone={workTone(work)}>
                              {workStatus(work, t)}
                            </ListPill>
                          </td>
                          <td data-label={columns.progress}>
                            <span className="work-cell work-small">
                              <span>
                                {t(
                                  "fulfillment:boosterWorkspace.reportedProgressPercent",
                                  {
                                    defaultValue:
                                      "Reported progress, {{percent}}",
                                    percent: formatNumber(work.progress / 100, {
                                      style: "percent",
                                      maximumFractionDigits: 2,
                                    }),
                                  },
                                )}
                              </span>
                              {work.next_session && (
                                <span className="work-subtle tabular">
                                  {t(
                                    "fulfillment:boosterWorkspace.nextSession",
                                    {
                                      defaultValue: "Next session {{time}}",
                                      time: sessionTime(
                                        work.next_session.starts_at,
                                        work.next_session.timezone,
                                        locale,
                                        viewerZone,
                                      ),
                                    },
                                  )}
                                </span>
                              )}
                            </span>
                          </td>
                          <td data-label={columns.pay} data-numeric>
                            {work.earnings_id &&
                            work.pay_net_minor !== undefined ? (
                              <>
                                <span className="money">
                                  {formatMoney(work.pay_net_minor)}
                                </span>{" "}
                                {work.pay_agreement_state === "accepted" ? (
                                  <span className="work-muted work-small">
                                    {t(
                                      "fulfillment:boosterWorkspace.payAgreed",
                                      {
                                        defaultValue: "agreed",
                                      },
                                    )}
                                  </span>
                                ) : work.pay_agreement_state === "declined" ? (
                                  <span className="work-muted work-small">
                                    {t(
                                      "fulfillment:boosterWorkspace.payDeclined",
                                      { defaultValue: "declined" },
                                    )}
                                  </span>
                                ) : (
                                  <>
                                    <br />
                                    <Link
                                      className="ui-link work-small"
                                      to={`/booster/earnings/${work.earnings_id}`}
                                    >
                                      {t(
                                        "fulfillment:boosterWorkspace.payProposed",
                                        {
                                          defaultValue:
                                            "proposed · review it in Earnings",
                                        },
                                      )}
                                    </Link>
                                  </>
                                )}
                              </>
                            ) : work.legacy_pay ? null : (
                              <span className="work-subtle work-small">
                                {t(
                                  "fulfillment:boosterWorkspace.payUnavailable",
                                  { defaultValue: "Pay unavailable" },
                                )}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableRegion>
              </div>
              {(params.get("after") || resource.data?.next) && (
                <div className="work-pager">
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    disabled={!params.get("after")}
                    onClick={() => {
                      page("");
                    }}
                  >
                    {t("boosterWorkspace.newestAssignments", {
                      defaultValue: "Newest assignments",
                    })}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    disabled={!resource.data?.next}
                    onClick={() => {
                      page(resource.data?.next ?? "");
                    }}
                  >
                    {t("boosterWorkspace.olderAssignments", {
                      defaultValue: "Older assignments",
                    })}
                  </button>
                </div>
              )}
            </>
          )
        )}
      </section>
    </div>
  );
}
function Assignment({
  work,
  hidden,
  loading,
  reload,
}: {
  work: Work;
  hidden: boolean;
  loading: boolean;
  reload: () => void;
}) {
  const { t, locale } = useI18n("fulfillment");
  const location: Location<unknown> = useLocation();
  const readiness = useWorkReadiness("booster", work);
  const clarity = orderClarity(
    "booster",
    { id: work.order_id, kind: "custom", state: work.state, paid: true },
    work,
    readiness.data,
    t,
    locale,
  );
  const reference = work.order_id.slice(0, 8);
  // R-007: the status note's words and its action come from readiness, so
  // the record waits for its first answer instead of growing under the
  // reader (#567: CLS 0.05 at 390).
  if (readiness.data === null && readiness.error === null)
    return (
      <ListSkeleton
        label={t("boosterWorkspace.loadingAssignment", {
          defaultValue: "Loading assignment…",
        })}
        variant="cards"
      />
    );
  return (
    <>
      <RecordShell
        id={work.order_id}
        title={t("boosterWorkspace.assignment", { defaultValue: "Assignment" })}
        workspace="Booster workspace"
        bare
        pending={hidden}
        kicker={false}
        stickyStatus=""
        status={
          <p className="work-meta">
            <span className="mono">{reference}</span>
            <GameTag game={work.game_slug ?? ""}>{work.game}</GameTag>
            <span className="work-muted">{serviceTitle(work, t)}</span>
            <ListPill tone="closed">
              {work.mode === "account"
                ? t("fulfillment:copy.playOnAccount", {
                    defaultValue: "Play on account",
                  })
                : t("fulfillment:copy.playTogether", {
                    defaultValue: "Play together",
                  })}
            </ListPill>
          </p>
        }
        banner={<WorkStatusNote work={work} clarity={clarity} />}
        sections={sections(t).filter(
          (section) => section.id !== "sessions" || work.mode === "together",
        )}
        keepMounted={["progress", "messages", "sessions"]}
      >
        {(section, visible) => (
          <>
            {section === "overview" && (
              <div className="work-grid">
                <div className="work-col">
                  <WorkFacts work={work} />
                </div>
                <div className="work-col">
                  <StartChecklist work={work} readiness={readiness} />
                  <PayAgreementCard work={work} />
                </div>
              </div>
            )}
            {section === "progress" && (
              <Card>
                <fieldset
                  className="work-progress-form"
                  disabled={loading || hidden}
                  aria-labelledby="work-progress-title"
                >
                  <div className="work-card-head">
                    <h2 id="work-progress-title">
                      {t("boosterWorkspace.progressUpdate", {
                        defaultValue: "Progress update",
                      })}
                    </h2>
                    <WorkLink to="?section=messages" state={location.state}>
                      {t("boosterWorkspace.addProofInMessages", {
                        defaultValue: "Add proof in messages",
                      })}
                    </WorkLink>
                  </div>
                  <WorkSteps work={work} />
                  <p className="work-muted work-small">
                    {t(
                      "boosterWorkspace.theCustomerSeesYourUpdatesFinishedWork",
                      {
                        defaultValue:
                          "The customer sees your updates. Finished work goes to PLAYORA support for approval.",
                      },
                    )}
                  </p>
                  {/* Read-only progress whenever the progress field is not offered. */}
                  <WorkSummary
                    work={work}
                    progress={
                      work.state !== "in_progress" || work.completion_pending
                    }
                  />
                  <AssignmentActions
                    work={work}
                    reload={() => {
                      reload();
                      readiness.reload();
                    }}
                    readiness={readiness}
                  />
                </fieldset>
              </Card>
            )}
            {section === "messages" && (
              <Card>
                <div className="work-card-head">
                  <div>
                    <h2>
                      {t("boosterWorkspace.sharedChat", {
                        defaultValue: "Shared chat",
                      })}
                    </h2>
                    <p>
                      {t(
                        "boosterWorkspace.theCustomerYouAndPLAYORASupportAll",
                        {
                          defaultValue:
                            "The customer, you and PLAYORA support all read this chat. Sign-in details only ever arrive through a private form.",
                        },
                      )}
                    </p>
                  </div>
                </div>
                {work.coordination_id && work.coordination_shared ? (
                  <Thread
                    conversationID={work.coordination_id}
                    booster
                    embedded
                    visible={visible && !hidden}
                  />
                ) : (
                  <p className="work-muted">
                    {["queued", "in_progress", "on_hold"].includes(work.state)
                      ? t(
                          "fulfillment:copy.thereSNoSharedChatForThisJobYetAskPLAYORASupportToOpenIt",
                          {
                            defaultValue:
                              "There's no shared chat for this job yet. Ask PLAYORA support to open it.",
                          },
                        )
                      : t(
                          "fulfillment:copy.sharedMessagesAreClosedForThisJob",
                          {
                            defaultValue:
                              "Shared messages are closed for this job.",
                          },
                        )}
                  </p>
                )}
              </Card>
            )}
            {section === "sessions" && (
              <fieldset className="work-plain" disabled={loading || hidden}>
                <legend className="sr-only">
                  {t("boosterWorkspace.assignmentSessions", {
                    defaultValue: "Assignment sessions",
                  })}
                </legend>
                <Bookings
                  work={work}
                  audience="booster"
                  reload={reload}
                  visible={visible && !hidden}
                  disabled={loading}
                />
              </fieldset>
            )}
          </>
        )}
      </RecordShell>
    </>
  );
}
function BoosterOrderSession() {
  const { t } = useI18n("fulfillment");
  const { id = "" } = useParams();
  const location: Location<unknown> = useLocation();
  const source = sourceSchema.safeParse(location.state);
  const back =
    source.success && source.data.assignmentOrigin
      ? source.data.assignmentOrigin === "calendar"
        ? "/booster/calendar"
        : "/booster"
      : "/booster/orders" +
        (source.success && source.data.assignmentSearch
          ? "?" + new URLSearchParams(source.data.assignmentSearch).toString()
          : "");
  const resource = useResource(
    `/booster/fulfillment/${encodeURIComponent(id)}`,
    workSchema,
  );
  const [interrupted, setInterrupted] = useState(false);
  const [verification, setVerification] = useState<VerificationReason>();
  const recoveryHeading = useRef<HTMLHeadingElement>(null);
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [saved, setSaved] = useState<Work | null>(null);
  const lost = interrupted || denied(resource.error);
  useEffect(() => {
    if (lost) focusValidationTarget(recoveryHeading.current);
  }, [lost, verification]);
  if (lost && saved) setSaved(null);
  else if (!lost && !checkingAccess && resource.data && saved !== resource.data)
    setSaved(resource.data);
  const connectionLost = useConnectionLost();
  const reloadWork = resource.reload;
  // Only a reload someone asked for may lock forms or conceal the record.
  const [manual, setManual] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  if (manual && !resource.loading) {
    setManual(false);
    setRefreshFailed(!!resource.error);
  } else if (refreshFailed && !resource.error) setRefreshFailed(false);
  const reload = useCallback(() => {
    if (lost) setCheckingAccess(true);
    setInterrupted(false);
    setVerification(undefined);
    setManual(true);
    reloadWork();
  }, [lost, reloadWork]);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "booster")) {
        setInterrupted(true);
        setVerification(sessionVerificationReason(event));
      }
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, []);
  useEffect(() => {
    if (lost) return;
    const refresh = () => {
      if (!document.hidden) reloadWork();
    };
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(reconnectedEvent, refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(reconnectedEvent, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [lost, reloadWork]);
  if (checkingAccess && resource.loading)
    return (
      <Loading
        compact
        label={t("boosterWorkspace.checkingCurrentAssignmentAccess", {
          defaultValue: "Checking current assignment access…",
        })}
      />
    );
  if (checkingAccess && !resource.loading) setCheckingAccess(false);
  if (lost) {
    const recovery = verification
      ? Object.assign(
          new APIError(
            t(
              "fulfillment:copy.confirmYourIdentityToContinuePrivateDetailsRemainHiddenUntilAccessIsCheckedAgain",
              {
                defaultValue:
                  "Confirm your identity to continue. Private details remain hidden until access is checked again.",
              },
            ),
          ),
          { code: verification, status: 403 },
        )
      : null;
    return (
      <section
        aria-label={t("boosterWorkspace.assignmentAccessRemoved", {
          defaultValue: "Assignment access removed",
        })}
      >
        <h2 ref={recoveryHeading} tabIndex={-1}>
          {recovery
            ? t("fulfillment:copy.verifyToContinue", {
                defaultValue: "Verify to continue",
              })
            : t("fulfillment:copy.assignmentAccessChanged", {
                defaultValue: "Assignment access changed",
              })}
        </h2>
        <Note
          tone={recovery ? "warning" : "danger"}
          action={
            <span className="work-note-actions">
              {recovery && <VerificationLink error={recovery} />}
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                disabled={resource.loading}
                onClick={reload}
              >
                {t("boosterWorkspace.checkAssignmentAccess", {
                  defaultValue: "Check assignment access",
                })}
              </button>
              <Link className="ui-link work-small" to={back}>
                {t("boosterWorkspace.returnToAssignedWork", {
                  defaultValue: "Return to assigned work",
                })}
              </Link>
            </span>
          }
        >
          {recovery
            ? recovery.message
            : t("boosterWorkspace.accessChangedPrivateDetailsAndDraftsHave", {
                defaultValue:
                  "Access changed. Private details and drafts have been cleared. Check assignment access to continue with your current permissions.",
              })}
        </Note>
      </section>
    );
  }
  const work = resource.data ?? saved;
  // Recovery is for details already shown; with none, the region error alone.
  const suspended = refreshFailed && !!work;
  const failed = !work && !!resource.error;
  const backLabel =
    back === "/booster/calendar"
      ? t("fulfillment:copy.calendarAvailability", {
          defaultValue: "Calendar & availability",
        })
      : back === "/booster"
        ? t("fulfillment:copy.boosterOverview", {
            defaultValue: "Booster overview",
          })
        : t("fulfillment:copy.assignedWork", {
            defaultValue: "Assigned work",
          });
  // One header for the page's whole life: it needs only the URL, so it shows
  // at once and its h1 never unmounts (route focus stays); the record lands
  // under it where the skeleton was (#567).
  const head = (
    <WorkHead
      pending={suspended}
      crumbs={
        !failed && (
          <nav
            className="work-crumbs"
            aria-label={t("proOrder.breadcrumb", {
              defaultValue: "Breadcrumb",
            })}
          >
            <Link to={back}>{backLabel}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">
              {t("proOrder.assignmentRef", {
                defaultValue: "Assignment {{ref}}",
                ref: id.slice(0, 8),
              })}
            </span>
          </nav>
        )
      }
      title={t("proOrder.assignedOrder", { defaultValue: "Assigned order" })}
      actions={
        !failed && (
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={!work || (manual && resource.loading)}
            onClick={reload}
          >
            {t("boosterWorkspace.refreshAssignment", {
              defaultValue: "Refresh assignment",
            })}
          </button>
        )
      }
    />
  );
  return (
    <>
      {suspended && <ErrorNotice error={resource.error} />}
      {failed && (
        // Board ProOrder error state: the page frame stays, with Try again.
        <div className="work-page">
          {head}
          <RegionError
            error={resource.error}
            message={t("fulfillment:boosterWorkspace.refreshFailure", {
              defaultValue: "We couldn't refresh this job just now.",
            })}
            retry={reload}
            busy={resource.loading}
          />
        </div>
      )}
      {!suspended && !!resource.error && !!work && !connectionLost && (
        <p className="order-quiet-retry" role="status">
          {t("fulfillment:boosterWorkspace.refreshFailure", {
            defaultValue: "We couldn't refresh this job just now.",
          })}{" "}
          <Action variant="secondary" onClick={reload}>
            {t("boosterWorkspace.tryAgain", { defaultValue: "Try again" })}
          </Action>
        </p>
      )}
      {suspended && (
        <section
          aria-label={t("boosterWorkspace.assignmentConnectionRecovery", {
            defaultValue: "Assignment connection recovery",
          })}
        >
          <Note
            tone="warning"
            action={
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                disabled={resource.loading}
                onClick={() => {
                  retryConnection();
                  reload();
                }}
              >
                {t("boosterWorkspace.retryAssignment", {
                  defaultValue: "Retry assignment",
                })}
              </button>
            }
          >
            <OwnConnectionNotice>
              {t(
                "boosterWorkspace.assignmentDetailsAreHiddenWhileTheConnection",
                {
                  defaultValue:
                    "Assignment details are hidden while the connection is unavailable. Your unsent ordinary drafts stay in memory.",
                },
              )}
            </OwnConnectionNotice>
          </Note>
        </section>
      )}
      {!failed && (
        <div hidden={suspended} data-assignment-state={work?.state}>
          <div className="work-page pro-order">
            {head}
            {/* The same placeholder Assignment shows until readiness
                answers, so loading never flickers (#567). */}
            {work ? (
              <Assignment
                work={work}
                hidden={suspended}
                loading={manual && resource.loading}
                reload={reload}
              />
            ) : (
              <ListSkeleton
                label={t("boosterWorkspace.loadingAssignment", {
                  defaultValue: "Loading assignment…",
                })}
                variant="cards"
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
export function BoosterOrder() {
  const { id } = useParams();
  return <BoosterOrderSession key={id} />;
}

function queueStateLabel(state: string, t: Translator) {
  return (
    new Map([
      [
        "active",
        t("fulfillment:queueState.active", { defaultValue: "Active" }),
      ],
      [
        "queued",
        t("fulfillment:queueState.queued", { defaultValue: "Queued" }),
      ],
      [
        "in_progress",
        t("fulfillment:queueState.in_progress", {
          defaultValue: "In progress",
        }),
      ],
      [
        "on_hold",
        t("fulfillment:queueState.on_hold", { defaultValue: "On hold" }),
      ],
      [
        "review",
        t("fulfillment:queueState.review", {
          defaultValue: "Awaiting completion review",
        }),
      ],
      [
        "completed",
        t("fulfillment:queueState.completed", { defaultValue: "Completed" }),
      ],
    ]).get(state) ??
    t("fulfillment:queueState.all", { defaultValue: "All statuses" })
  );
}
