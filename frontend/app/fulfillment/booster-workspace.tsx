import { monoFigures } from "../ui/mono-figures";
import { useListRetry } from "../ui/list-retry";
import { RegionError } from "../ui/feedback";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { Loading } from "../ui/loading";
import { ListFilters } from "../ui/list-filters";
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
import {
  routeLine,
  serviceTitle,
  workNextStep,
  workStatus,
  workTone,
} from "./work-presentation";
import { LatestUpdate } from "../orders/latest-update";
import { ListPill } from "../ui/list-rows";
import { listingSchema, workSchema, type Work } from "./model";
import { WorkSummary } from "./work-summary";
import { OrderDetailsCard } from "./order-details-card";
import { usd } from "../wallet/model";
import AssignmentActions, { BeforeWorkChecklist } from "./readiness";
import { OrderSteps } from "../experience/order-progress";
import { fromLastChange } from "../orders/order-activity";
import { orderClarity } from "../orders/order-clarity";
import { OrderStatusBanner } from "../orders/order-status-banner";
import { useWorkReadiness } from "../orders/order-work";

import Bookings from "./bookings";
import { sessionTime } from "./agenda";
import "../orders/order-workspace.css";
import "./booster.css";
const sourceSchema = z.object({
  assignmentSearch: z.string().max(2048).optional(),
  assignmentOrigin: z.enum(["calendar", "overview"]).optional(),
});
const sections = [
  { id: "overview", label: "Overview" },
  { id: "progress", label: "Progress" },
  { id: "messages", label: "Messages & proof" },
  { id: "sessions", label: "Sessions" },
];
const assignmentStates = [
  ["", "All statuses"],
  ["active", "Active"],
  ["queued", "Queued"],
  ["in_progress", "In progress"],
  ["on_hold", "On hold"],
  ["review", "Awaiting completion review"],
  ["completed", "Completed"],
] as const;

export function BoosterQueue() {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams({
    after: params.get("after") ?? "",
    search: params.get("search") ?? "",
    state: params.get("state") ?? "",
  });
  const resource = useResource(
    `/booster/fulfillment?${query.toString()}`,
    listingSchema,
  );
  const { region, retry } = useListRetry(query.toString(), resource);
  useRefreshOnReturn(resource.reload);
  return (
    <section aria-label="Assignment queue" ref={region}>
      <p>
        Only your assigned work appears here. Each assignment keeps its
        instructions, progress, messages and sessions together.
      </p>
      {/* One filter pattern for every list (DESIGN §6.9 ListFilters):
          search stays visible, status is a draft until Apply, applied
          values are removable chips, and applying resets pagination. */}
      <ListFilters
        title="Filter assignments"
        values={{
          search: params.get("search") ?? "",
          state: params.get("state") ?? "",
        }}
        search={{ key: "search", label: "Search game or full order ID" }}
        fields={[
          {
            key: "state",
            label: "Assignment status",
            options: assignmentStates,
          },
        ]}
        apply={(next) => {
          setParams(next);
        }}
      />
      <div className="catalog-actions compact-list-utilities">
        <Link to="/booster/calendar">My availability</Link>
      </div>
      {!!resource.error && (
        <RegionError
          error={resource.error}
          message="Your assignments couldn’t load."
          retry={retry}
          busy={resource.loading}
        />
      )}
      {resource.loading && <p role="status">Loading assigned work…</p>}
      {resource.data && !resource.error && (
        <>
          {!resource.data.items.length && (
            <p data-list-result tabIndex={-1}>
              {params.get("state") || params.get("search")
                ? "No assignments match these filters."
                : "No assigned work yet. Keep your availability current."}
            </p>
          )}
          <ul className="booster-queue">
            {resource.data.items.map((work) => (
              // R-093: one whole-card link; the title is the service's
              // public name, never the raw key; pay is plain champagne
              // text, not a link.
              <li key={work.order_id} className="booster-work-card">
                <p className="booster-work-head">
                  <Link
                    className="booster-work-link"
                    data-list-result
                    to={`/booster/orders/${work.order_id}`}
                    state={{ assignmentSearch: params.toString() }}
                    aria-label={`View assignment ${work.order_id.slice(0, 8)} · ${serviceTitle(work)} · ${work.game}`}
                  >
                    {serviceTitle(work)}
                  </Link>
                  <ListPill tone={workTone(work)}>{workStatus(work)}</ListPill>
                </p>
                {/* H3: the climb, from the backend's route only. */}
                {work.rank_route && (
                  <p className="booster-work-route">
                    {routeLine(work.rank_route)}
                  </p>
                )}
                <p className="booster-work-meta">
                  {work.game} ·{" "}
                  {work.mode === "account"
                    ? "Play on account"
                    : "Play together"}{" "}
                  · <span className="mono">{work.order_id.slice(0, 8)}</span>
                </p>
                <p className="booster-work-next">{workNextStep(work)}</p>
                <span className="record-progress">
                  <progress
                    value={work.progress}
                    max={100}
                    aria-label={`Reported progress, ${String(work.progress)}%`}
                  />
                  <span className="record-progress-value">
                    {work.progress}%
                  </span>
                </span>
                {work.next_session && (
                  <p className="booster-work-meta">
                    Next session{" "}
                    {sessionTime(
                      work.next_session.starts_at,
                      work.next_session.timezone,
                    )}
                  </p>
                )}
                {work.earnings_id && (
                  <p className="booster-work-pay">
                    {work.pay_net_minor !== undefined ? (
                      <span className="booster-work-money">
                        {/* uxpro N-5: figures in mono, the subset font. */}
                        {monoFigures(usd(work.pay_net_minor))}
                      </span>
                    ) : (
                      "Pay unavailable"
                    )}{" "}
                    <span className="booster-work-pay-state">
                      {work.pay_agreement_state === "accepted"
                        ? "agreed"
                        : work.pay_agreement_state === "declined"
                          ? "declined"
                          : "proposed · review it in Earnings"}
                    </span>
                  </p>
                )}
              </li>
            ))}
          </ul>
          <div className="catalog-actions">
            {params.get("after") && (
              <Link
                to={`?${new URLSearchParams({ ...Object.fromEntries(query), after: "" }).toString()}`}
              >
                Newest assignments
              </Link>
            )}
            {resource.data.next && (
              <Link
                to={`?${new URLSearchParams({ ...Object.fromEntries(query), after: resource.data.next }).toString()}`}
              >
                Older assignments
              </Link>
            )}
          </div>
        </>
      )}
    </section>
  );
}
function Assignment({
  work,
  hidden,
  loading,
  back,
  reload,
}: {
  work: Work;
  hidden: boolean;
  loading: boolean;
  back: string;
  reload: () => void;
}) {
  const location: Location<unknown> = useLocation();
  const readiness = useWorkReadiness("booster", work);
  const clarity = orderClarity(
    "booster",
    { id: work.order_id, kind: "custom", state: work.state, paid: true },
    work,
    readiness.data,
  );
  return (
    <RecordShell
      id={work.order_id}
      title="Assignment"
      workspace="Booster workspace"
      compactReference
      pending={hidden}
      // R-092: no kicker; sticky tabs without a repeated status line; the
      // turn card is a compact action strip, and the latest update and the
      // step track are in Progress.
      kicker={false}
      stickyStatus=""
      banner={
        <OrderStatusBanner
          clarity={clarity}
          viewer="booster"
          orderID={work.order_id}
          update={null}
          compact
        />
      }
      status={
        <>
          <span className="status">{workStatus(work)}</span>
          <strong>
            {serviceTitle(work)} · {work.game}
          </strong>
          {work.rank_route && (
            <span className="record-route">{routeLine(work.rank_route)}</span>
          )}
          {/* One progress figure: a 120 px bar and its percentage. */}
          <span className="record-progress">
            <progress
              value={work.progress}
              max={100}
              aria-label="Reported progress"
            />
            <span className="record-progress-value">{work.progress}%</span>
          </span>
          <Action variant="secondary" disabled={loading} onClick={reload}>
            Refresh assignment
          </Action>
        </>
      }
      back={{
        to: back,
        label:
          back === "/booster/calendar"
            ? "Calendar & availability"
            : back === "/booster"
              ? "Booster overview"
              : "Assigned work",
      }}
      sections={sections
        .filter(
          (section) => section.id !== "sessions" || work.mode === "together",
        )
        .filter(
          (section) => section.id !== "access" || work.mode === "account",
        )}
      keepMounted={["progress", "messages", "sessions"]}
    >
      {(section, visible) => (
        <>
          {section === "overview" && (
            <>
              <OrderDetailsCard shared={work.shared} />
              <BeforeWorkChecklist
                audience="booster"
                work={work}
                readiness={readiness}
                minimum={2}
              />
              {work.earnings_id ? (
                <section className="catalog-section">
                  <h3>Your pay agreement</h3>
                  <p>
                    {work.pay_net_minor !== undefined ? (
                      <>
                        <span className="money">{usd(work.pay_net_minor)}</span>
                        {work.pay_agreement_state === "accepted"
                          ? " agreed net"
                          : " proposed net"}
                      </>
                    ) : (
                      "Net amount unavailable"
                    )}{" "}
                    for this assignment share
                  </p>
                  <Link to={`/booster/earnings/${work.earnings_id}`}>
                    {work.pay_agreement_state === "accepted"
                      ? "View accepted terms and earnings"
                      : work.pay_agreement_state === "declined"
                        ? "See the offer you declined"
                        : "Review and respond to pay agreement"}
                  </Link>
                  <p>
                    Completion approval does not release funds automatically.
                  </p>
                </section>
              ) : (
                work.legacy_pay && (
                  <p>
                    This older work has no new pay agreement. No earnings amount
                    has been inferred.
                  </p>
                )
              )}
            </>
          )}
          {section === "progress" && (
            <fieldset
              className="order-task-controls"
              disabled={loading || hidden}
            >
              <legend className="sr-only">Progress update</legend>
              {work.state !== "cancelled" && (
                <OrderSteps current={work.state === "completed" ? 3 : 2} />
              )}
              {work.last_change && (
                <LatestUpdate
                  update={fromLastChange(work.last_change)}
                  viewer="booster"
                  orderID={work.order_id}
                  progress={work.progress}
                />
              )}
              <WorkSummary work={work} />
              <p>
                The customer sees your updates. Finished work goes to PLAYORA
                support for approval.
              </p>
              <AssignmentActions
                work={work}
                reload={() => {
                  reload();
                  readiness.reload();
                }}
                readiness={readiness}
              />
              <Link to="?section=messages" state={location.state}>
                Add proof in messages
              </Link>
            </fieldset>
          )}
          {section === "messages" && (
            <>
              <h3>Shared chat</h3>
              <p>
                The customer, you and PLAYORA support all read this chat.
                Sign-in details only ever arrive through a private form.
              </p>
              {work.coordination_id && work.coordination_shared ? (
                <Thread
                  conversationID={work.coordination_id}
                  booster
                  embedded
                  visible={visible && !hidden}
                />
              ) : (
                <p>
                  {["queued", "in_progress", "on_hold"].includes(work.state)
                    ? "There's no shared chat for this job yet. Ask PLAYORA support to open it."
                    : "Shared messages are closed for this job."}
                </p>
              )}
            </>
          )}
          {section === "sessions" && (
            <fieldset disabled={loading || hidden}>
              <legend>Assignment sessions</legend>
              <Bookings
                work={work}
                audience="booster"
                reload={reload}
                visible={visible && !hidden}
                disabled={loading}
              />
            </fieldset>
          )}
          {section === "access" && visible && !hidden && !loading && (
            <p>
              <Link to="?section=messages" preventScrollReset>
                View protected access in messages
              </Link>
            </p>
          )}
        </>
      )}
    </RecordShell>
  );
}
function BoosterOrderSession() {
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
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [lost, reloadWork]);
  if (checkingAccess && resource.loading)
    return <Loading compact label="Checking current assignment access…" />;
  if (checkingAccess && !resource.loading) setCheckingAccess(false);
  if (lost) {
    const recovery = verification
      ? Object.assign(
          new APIError(
            "Confirm your identity to continue. Private details remain hidden until access is checked again.",
          ),
          { code: verification, status: 403 },
        )
      : null;
    return (
      <section aria-label="Assignment access removed">
        <h2 ref={recoveryHeading} tabIndex={-1}>
          {recovery ? "Verify to continue" : "Assignment access changed"}
        </h2>
        {recovery ? (
          <p role="alert">{recovery.message}</p>
        ) : (
          <p role="alert">
            Access changed. Private details and drafts have been cleared. Check
            assignment access to continue with your current permissions.
          </p>
        )}
        <div className="catalog-actions">
          {recovery && <VerificationLink error={recovery} />}
          <Link to={back}>Return to assigned work</Link>
          <Action disabled={resource.loading} onClick={reload}>
            Check assignment access
          </Action>
        </div>
      </section>
    );
  }
  const work = resource.data ?? saved;
  const suspended = refreshFailed;
  return (
    <>
      {(suspended || !work) && <ErrorNotice error={resource.error} />}
      {!suspended && !!resource.error && !!work && (
        <p className="order-quiet-retry" role="status">
          We couldn't refresh this job just now.{" "}
          <Action variant="secondary" onClick={reload}>
            Try again
          </Action>
        </p>
      )}
      {suspended && (
        <section aria-label="Assignment connection recovery">
          <p>
            Assignment details are hidden while the connection is unavailable.
            Your unsent ordinary drafts stay in memory.
          </p>
          <Action disabled={resource.loading} onClick={reload}>
            Retry assignment
          </Action>
        </section>
      )}
      {!work && !resource.error && <p role="status">Loading assignment…</p>}
      {work && (
        <div hidden={suspended} data-assignment-state={work.state}>
          <Assignment
            work={work}
            hidden={suspended}
            loading={manual && resource.loading}
            back={back}
            reload={reload}
          />
        </div>
      )}
    </>
  );
}
export function BoosterOrder() {
  const { id } = useParams();
  return <BoosterOrderSession key={id} />;
}
