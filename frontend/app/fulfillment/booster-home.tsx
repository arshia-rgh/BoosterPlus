import { type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { ListPill, ListSkeleton } from "../ui/list-rows";
import { Anchor, Link } from "../portal-router";
import { PanelState, RegionError } from "../ui/feedback";
import { Skeleton } from "../ui/primitives";
import { Card, GameTag } from "../ui/primitives/surfaces";
import { Note } from "../ui/note";
import { Icon } from "../ui/icon";
import { useTimeZone } from "../ui/format";
import { useResource } from "../orders/resource";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { z } from "../validation";
import { listingSchema, type Work } from "./model";
import {
  serviceTitle,
  workNextStep,
  workStatus,
  workTone,
} from "./work-presentation";
import { sessionTime } from "./agenda";
import { WorkHead } from "./work-head";
import { useWalletBalance } from "../wallet/balance";
import "./pro-work.css";

const nextSessionSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      order_id: z.string(),
      starts_at: z.string(),
      timezone: z.string(),
    }),
  ),
});

/** Work that waits on the booster: opening it is the next step. */
const needsBooster = (item: Work) =>
  !item.completion_pending && ["queued", "on_hold"].includes(item.state);

/** The short line under a "Needs you" row: an unanswered pay offer first. */
function needsLine(item: Work, t: Translator) {
  return item.earnings_id &&
    !["accepted", "declined"].includes(item.pay_agreement_state ?? "")
    ? t("earnings:copy.waitingForYouToAcceptThePay", {
        defaultValue: "Waiting for you to accept the pay.",
      })
    : workNextStep(item, t);
}

/** "Calendar & availability →": a jade text link with its arrow. */
export function WorkLink({
  to,
  state,
  children,
}: {
  to: string;
  state?: unknown;
  children: string;
}) {
  return (
    <Link className="work-link" to={to} state={state}>
      {children}
      <Icon name="arrow-right" directional />
    </Link>
  );
}

function useNextSessions() {
  const sessions = useResource(
    "/booster/calendar/sessions?state=confirmed",
    nextSessionSchema,
  );
  useRefreshOnReturn(sessions.reload);
  return sessions;
}

function NextSession({
  sessions,
}: {
  sessions: ReturnType<typeof useNextSessions>;
}) {
  const { t, locale } = useI18n("fulfillment");
  const viewerZone = useTimeZone();
  const next = sessions.data?.items[0];
  return (
    <Card>
      <div className="work-card-head">
        <div>
          <h2>
            {t("fulfillment:boosterHome.nextSessionAndPay", {
              defaultValue: "Next session and pay",
            })}
          </h2>
        </div>
      </div>
      {sessions.error && !sessions.data ? (
        <RegionError
          error={sessions.error}
          message={t("fulfillment:agenda.loadError", {
            defaultValue: "We couldn’t load your sessions.",
          })}
          retry={sessions.reload}
          busy={sessions.loading}
        />
      ) : !sessions.data ? (
        <Skeleton
          label={t("fulfillment:copy.loadingSessions", {
            defaultValue: "Loading sessions…",
          })}
          lines={2}
        />
      ) : next ? (
        <>
          <dl className="work-facts">
            <div>
              <dt>
                {t("fulfillment:copy.yourNextSession", {
                  defaultValue: "Next session",
                })}
              </dt>
              <dd>
                <time className="tabular" dateTime={next.starts_at}>
                  {sessionTime(
                    next.starts_at,
                    next.timezone,
                    locale,
                    viewerZone,
                  )}
                </time>
              </dd>
            </div>
            <div>
              <dt>
                {t("fulfillment:boosterHome.assignment", {
                  defaultValue: "Assignment",
                })}
              </dt>
              <dd>
                <Link
                  className="work-ref"
                  to={`/booster/orders/${next.order_id}?section=sessions`}
                  state={{ assignmentOrigin: "overview" }}
                  aria-label={t("fulfillment:agenda.viewAssignmentRef", {
                    defaultValue: "View assignment {{ref}}",
                    ref: next.order_id.slice(0, 8),
                  })}
                >
                  {next.order_id.slice(0, 8)}
                </Link>
              </dd>
            </div>
          </dl>
          <ListPill tone="closed">
            {t("fulfillment:agenda.playTogether", {
              defaultValue: "Play together",
            })}
          </ListPill>
        </>
      ) : (
        <p className="work-muted">
          {t("fulfillment:copy.noUpcomingConfirmedSession", {
            defaultValue: "No upcoming confirmed session.",
          })}
        </p>
      )}
      <WorkLink to="/booster/calendar">
        {t("fulfillment:agenda.calendarAvailability", {
          defaultValue: "Calendar & availability",
        })}
      </WorkLink>
    </Card>
  );
}

function Pay({ wallet }: { wallet: ReturnType<typeof useWalletBalance> }) {
  const { t, formatMoney } = useI18n("fulfillment");
  return (
    <Card>
      <div className="work-card-head">
        <div>
          <h2>{t("boosterHome.pay", { defaultValue: "Pay" })}</h2>
        </div>
      </div>
      {/* Agreed pay awaiting release: the API has no monthly figure. */}
      {wallet.data ? (
        <div className="work-figure">
          <span className="work-subtle">
            {t("boosterHome.earnings", { defaultValue: "Earnings" })}
          </span>
          <span className="money">
            {formatMoney(wallet.data.pending_earnings_minor)}
          </span>
          <span className="work-muted">
            {t("fulfillment:boosterHome.awaitingRelease", {
              defaultValue: "agreed, awaiting release",
            })}
          </span>
        </div>
      ) : wallet.error && !wallet.loading ? (
        <RegionError
          error={wallet.error}
          message={t("fulfillment:boosterHome.loadPay", {
            defaultValue: "We couldn’t load your pay.",
          })}
          retry={wallet.reload}
        />
      ) : (
        <Skeleton
          label={t("boosterHome.loadingPay", {
            defaultValue: "Loading pay…",
          })}
          lines={2}
        />
      )}
      <WorkLink to="/booster/earnings">
        {t("fulfillment:boosterHome.openEarnings", {
          defaultValue: "Open earnings",
        })}
      </WorkLink>
    </Card>
  );
}

export function AvailabilityButton({
  small = false,
  icon = false,
}: {
  small?: boolean;
  icon?: boolean;
}) {
  const { t } = useI18n("fulfillment");
  return (
    <Link
      className="btn"
      data-variant="secondary"
      data-size={small ? "sm" : undefined}
      to="/booster/calendar"
    >
      {icon && <Icon name="calendar-dots" />}
      {t("boosterWorkspace.myAvailability", {
        defaultValue: "My availability",
      })}
    </Link>
  );
}

/**
 * Pro Today (canvas board ProToday): "Needs you" and the assigned orders
 * beside the next session and pay, then "Your work, in focus.". With no
 * active work the page is one empty block.
 */
export default function BoosterHome() {
  const { t } = useI18n("fulfillment");
  const work = useResource("/booster/fulfillment?state=active", listingSchema);
  useRefreshOnReturn(work.reload);
  const sessions = useNextSessions(),
    wallet = useWalletBalance(true);
  const items = work.data?.items ?? [];
  const needs = items.filter(needsBooster);
  // "Needs you" rows are not repeated in the assigned list (#567 review).
  const assigned = items.filter((item) => !needsBooster(item)).slice(0, 5);
  const empty = !!work.data && !items.length && !work.error;
  // R-007: one placeholder until the list and both side cards have answered,
  // so no card grows under the reader (#567: CLS 0.0014 at 1440).
  const answered = (read: { data: unknown; error: unknown }) =>
    !!read.data || !!read.error;
  const loading =
    (!work.data && work.loading) || !answered(sessions) || !answered(wallet);
  return (
    <div className="work-page">
      <WorkHead title={t("boosterHome.today", { defaultValue: "Today" })} />
      {loading ? (
        <ListSkeleton
          label={t("fulfillment:boosterHome.loadingToday", {
            defaultValue: "Loading Today…",
          })}
          variant="cards"
        />
      ) : empty ? (
        <PanelState
          kind="empty"
          icon="package"
          title={t("fulfillment:boosterHome.noneActive", {
            defaultValue: "No active assignments.",
          })}
          description={t("fulfillment:boosterHome.emptyHint", {
            defaultValue:
              "Keep your availability current so staff can assign you work.",
          })}
        >
          <AvailabilityButton />
        </PanelState>
      ) : (
        <div className="work-grid">
          <div className="work-col">
            {!!needs.length && (
              <Card>
                <div className="work-card-head">
                  <div>
                    <h2>
                      {t("boosterHome.needsYou", { defaultValue: "Needs you" })}
                    </h2>
                  </div>
                </div>
                <ul className="work-rows">
                  {needs.map((item) => (
                    <li key={item.order_id} className="work-row">
                      <div className="work-row-text">
                        <span className="work-row-line">
                          <span className="mono">
                            {item.order_id.slice(0, 8)}
                          </span>
                          <GameTag game={item.game_slug ?? ""}>
                            {item.game}
                          </GameTag>
                        </span>
                        <span className="work-muted">{needsLine(item, t)}</span>
                      </div>
                      <div className="work-row-end">
                        <Link
                          className="btn"
                          data-variant="secondary"
                          data-size="sm"
                          to={`/booster/orders/${item.order_id}`}
                          state={{ assignmentOrigin: "overview" }}
                          aria-label={t(
                            "fulfillment:boosterHome.openOrderRef",
                            {
                              defaultValue: "Open order {{ref}}",
                              ref: item.order_id.slice(0, 8),
                            },
                          )}
                        >
                          {t("fulfillment:copy.openOrder", {
                            defaultValue: "Open order",
                          })}
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <Card>
              <div className="work-card-head">
                <div>
                  <h2>
                    {t("boosterHome.assignedOrders", {
                      defaultValue: "Assigned orders",
                    })}
                  </h2>
                </div>
                <Link className="work-link" to="/booster/orders">
                  {t("boosterHome.allOrders", { defaultValue: "All orders" })}
                </Link>
              </div>
              {!!work.error && (
                <RegionError
                  error={work.error}
                  message={
                    work.data
                      ? t("fulfillment:boosterHome.refreshOrders", {
                          defaultValue:
                            "We couldn’t refresh your assigned orders.",
                        })
                      : t("fulfillment:boosterHome.loadOrders", {
                          defaultValue:
                            "We couldn’t load your assigned orders.",
                        })
                  }
                  retry={work.reload}
                  busy={work.loading}
                />
              )}
              {!!assigned.length && (
                <ul className="work-rows">
                  {assigned.map((item) => (
                    <li key={item.order_id} className="work-row">
                      <div className="work-row-text">
                        <Link
                          className="work-row-title"
                          to={`/booster/orders/${item.order_id}`}
                          state={{ assignmentOrigin: "overview" }}
                        >
                          {t("fulfillment:sentences.viewAssignment", {
                            defaultValue:
                              "View assignment {{order_id}} · {{game}}",
                            order_id: item.order_id.slice(0, 8),
                            game: item.game,
                          })}
                        </Link>
                        <span className="work-subtle">
                          {serviceTitle(item, t)}
                        </span>
                      </div>
                      <div className="work-row-end">
                        <ListPill tone={workTone(item)}>
                          {workStatus(item, t)}
                        </ListPill>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
          <div className="work-col">
            <NextSession sessions={sessions} />
            <Pay wallet={wallet} />
            <Note tone="info" action={<AvailabilityButton small />}>
              {t("boosterHome.keepYourAvailabilityCurrent", {
                defaultValue: "Keep your availability current",
              })}
            </Note>
          </div>
        </div>
      )}
      {/* Shown with the cards, never under the skeleton they replace
          (#567: it was pushed down, CLS 0.03). */}
      {!loading && (
        <section className="work-focus" aria-labelledby="work-focus-heading">
          <h2 id="work-focus-heading">
            {t("fulfillment:boosterHome.inFocus", {
              defaultValue: "Your work, in focus.",
            })}
          </h2>
          <div className="work-focus-tiles">
            <Link className="work-tile" to="/booster/orders">
              <span className="work-subtle">
                {t("fulfillment:boosterHome.focusWorkLabel", {
                  defaultValue: "01 · Assigned work",
                })}
              </span>
              <strong>
                {t("fulfillment:boosterHome.focusWork", {
                  defaultValue: "Pick up where you left off",
                })}{" "}
                <span aria-hidden="true" data-directional="true">
                  ↗
                </span>
              </strong>
            </Link>
            <Link className="work-tile" to="/booster/calendar">
              <span className="work-subtle">
                {t("fulfillment:boosterHome.focusScheduleLabel", {
                  defaultValue: "02 · Your schedule",
                })}
              </span>
              <strong>
                {t("fulfillment:boosterHome.focusSchedule", {
                  defaultValue: "Make room for good work",
                })}{" "}
                <span aria-hidden="true" data-directional="true">
                  ↗
                </span>
              </strong>
            </Link>
            <Anchor className="work-tile" href="/">
              <span className="work-subtle">PLAYORA</span>
              <strong>
                {t("fulfillment:boosterHome.focusSite", {
                  defaultValue: "Visit the PLAYORA website",
                })}{" "}
                <span aria-hidden="true" data-directional="true">
                  ↗
                </span>
              </strong>
            </Anchor>
          </div>
        </section>
      )}
    </div>
  );
}
