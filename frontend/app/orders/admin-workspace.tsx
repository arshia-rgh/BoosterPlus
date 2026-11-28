import { Icon } from "../ui/icon";
import { Loading } from "../ui/loading";
import { mediaReturn } from "../admin/directory-filters";
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useParams, type Location } from "../portal-router";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { minorDisplay } from "../catalog/dynamic-form";
import { AuthorizedIdentity } from "../identity/frame";
import {
  sessionEventMatches,
  sessionVerificationReason,
  type VerificationReason,
} from "../identity/portal";
import { APIError } from "../identity/api";
import { safeReturnPath, VerificationLink } from "../account/return-path";
import { focusValidationTarget } from "../ui/form-validation";
import { denied } from "../support/chat-state";
import { RecordDraftBoundary } from "../ui/record-drafts";
import { RecordShell } from "../ui/record-shell";
import OrderMessages from "../support/order-messages";
import FulfillmentPanel from "../fulfillment/panel";
import { financeReturn } from "../payments/finance-context";
import Checkout from "../payments/checkout";
import Cases from "../payments/cases";
import ShopDeliveryPanel from "../shop/delivery";
import AccountDelivery from "../resale/delivery";
import {
  detailSchema,
  orderStatusName,
  paymentStateName,
  type Detail,
} from "./model";
import { InitialReadScope, useResource } from "./resource";
import { Agreement, Decisions, QuoteHistory, RequestDetails } from "./parts";
import QuoteEditor from "./quote-editor";
import { OrderSteps, orderStep } from "../experience/order-progress";
import { OrderDetailsCard } from "../fulfillment/order-details-card";
import { BeforeWorkChecklist } from "../fulfillment/readiness";
import { useOrderActivity, useOrderWork, useWorkReadiness } from "./order-work";
import { explanation, latestUpdate } from "./order-activity";
import { clarityOrder, orderClarity } from "./order-clarity";
import { LatestUpdate } from "./latest-update";
import { OrderStatusBanner } from "./order-status-banner";
import { OrderTimeline } from "./order-timeline";
import { orderKind } from "./presentation";
import { Disclosure } from "../ui/primitives/disclosure";
import "./order-workspace.css";
import "./admin-workspace.css";
import { productName } from "./product-names";
import { ListSkeleton } from "../ui/list-rows";
import { PhoneEditNote } from "../admin/editor-lock";
const sections = [
  { id: "overview", label: "Overview" },
  { id: "request", label: "Request & decisions" },
  { id: "quote", label: "Quote & agreement" },
  { id: "fulfillment", label: "Work" },
  { id: "messages", label: "Messages & proof" },
  { id: "payment", label: "Payment & cases" },
  { id: "history", label: "Activity" },
];
function CustomerEstimate({ detail }: { detail: Detail }) {
  if (detail.order.kind !== "custom") return null;
  const estimate = detail.estimate;
  return (
    <section
      className="admin-customer-estimate"
      aria-label="Customer’s original estimate"
    >
      <p className="eyebrow">Customer’s original estimate</p>
      {estimate.outcome === "estimated" ? (
        <>
          <p className="admin-estimate-amount">
            {estimate.currency} {minorDisplay(estimate.amount_minor)}
          </p>
          <p>
            Saved with the customer’s request. This was a provisional estimate;
            review the requested scope before deciding the final quote.
          </p>
          {estimate.lines.length > 0 && (
            <Disclosure summary="View original price breakdown">
              <dl>
                {estimate.lines.map((line) => (
                  <div key={line.key}>
                    <dt>{line.label}</dt>
                    <dd className="money">
                      {estimate.currency} {minorDisplay(line.amount_minor)}
                    </dd>
                  </div>
                ))}
              </dl>
            </Disclosure>
          )}
        </>
      ) : (
        <p>
          No numeric estimate was provided. The customer requested a manual
          price review.
        </p>
      )}
    </section>
  );
}
function Workspace({
  detail,
  back,
  owner,
  loading,
  suspended,
  reload,
}: {
  detail: Detail;
  back: string;
  owner: boolean;
  loading: boolean;
  suspended: boolean;
  reload: () => void;
}) {
  const base = `/admin/orders/${detail.order.id}`;
  const location: Location<unknown> = useLocation();
  const agreement = detail.contract?.data ?? detail.quote?.data;
  const paid = detail.contract?.payment_state === "settled";
  const canQuote =
    detail.order.kind === "custom" &&
    !detail.contract &&
    ["submitted", "quoted"].includes(detail.order.state);
  const boost =
    detail.order.kind === "custom" || detail.order.kind === "package";
  const activity = useOrderActivity(base, detail.order.version);
  const workState = useOrderWork({
    audience: "admin",
    orderID: detail.order.id,
    enabled: paid && boost,
    revision: detail.order.version,
  });
  const work = workState.work;
  const readiness = useWorkReadiness("admin", work);
  // K3 (round 11): the record's visible heading is the product where the
  // admin read has a title; its reference moves to the status line. (The
  // page h1 is visually hidden on record pages, so it isn't swapped.)
  const productHeading = detail.order.title?.trim()
    ? productName(detail.order, undefined)
    : undefined;
  const step = orderStep(detail);
  const clarity = orderClarity(
    "admin",
    clarityOrder(
      detail,
      explanation(work?.state ?? detail.order.state, activity.events),
    ),
    work,
    readiness.data,
  );
  const [opened, setOpened] = useState(false);
  const reads = useRef(0);
  const [readRevision, recheck] = useReducer((n: number) => n + 1, 0);
  const trackFirstRead = useCallback(() => {
    reads.current++;
    return () => {
      if (--reads.current === 0) recheck();
    };
  }, []);
  const needsActivity =
    new URLSearchParams(location.search).get("section") === "history" ||
    ["cancelled", "rejected", "on_hold", "needs_information"].includes(
      detail.order.state,
    );
  const waitingForBanner =
    (paid && boost && !workState.checked) ||
    (!!work && !readiness.data && !readiness.error);
  // Descendants register in layout effects, including reads mounted by a
  // previous response. Once open, drafts stay on screen through later reads.
  useLayoutEffect(() => {
    if (
      !opened &&
      !waitingForBanner &&
      (!needsActivity || !activity.loading) &&
      reads.current === 0
    )
      setOpened(true);
  }, [opened, waitingForBanner, needsActivity, activity.loading, readRevision]);
  const settling = !opened;
  const service = detail.offer.configuration.services.find(
    (candidate) => candidate.key === detail.order.service,
  );
  const local = (section: string, label: string) => (
    <Link
      className="button compact secondary"
      to={`?section=${section}`}
      state={location.state}
      preventScrollReset
    >
      {label}
    </Link>
  );
  return (
    <div className="admin-order-workspace">
      <InitialReadScope.Provider value={opened ? null : trackFirstRead}>
        {settling && <ListSkeleton label="Loading order…" variant="cards" />}
        <div hidden={settling}>
          <RecordShell
            id={detail.order.id}
            title="Order"
            workspace="Admin workspace"
            // R-092: the breadcrumb and h1 lead; no kicker, no "← Orders" (the
            // breadcrumb's Orders link keeps the list's filters), and the
            // sticky tabs carry no repeated status line.
            kicker={false}
            stickyStatus=""
            compactReference
            heading={productHeading}
            pending={settling}
            back={
              back.startsWith("/admin/orders")
                ? undefined
                : {
                    to: back,
                    label: back.startsWith("/admin/media")
                      ? "Media"
                      : back.startsWith("/admin/shop")
                        ? "Shop deliveries"
                        : "Finance",
                  }
            }
            banner={
              settling ? (
                <p className="order-status-pending" role="status">
                  Checking this order…
                </p>
              ) : (
                // R-092: the turn card is a compact action strip; the latest
                // update and the step track move into Activity.
                <OrderStatusBanner
                  clarity={clarity}
                  viewer="admin"
                  orderID={detail.order.id}
                  update={null}
                  compact
                />
              )
            }
            sections={sections}
            keepMounted={[
              "request",
              "quote",
              "fulfillment",
              "messages",
              "payment",
            ]}
            status={
              <>
                <span className="status">{orderStatusName(detail.order)}</span>
                <span>{detail.order.game_name}</span>
                {productHeading && (
                  <span className="mono" title={detail.order.id}>
                    {detail.order.id.slice(0, 8)}
                  </span>
                )}
                <Action variant="secondary" disabled={loading} onClick={reload}>
                  Refresh order
                </Action>
              </>
            }
          >
            {(section, visible) => (
              <fieldset
                className="admin-record-content"
                disabled={loading || suspended}
              >
                <legend className="sr-only">
                  {sections.find((item) => item.id === section)?.label}
                </legend>
                {section === "overview" && (
                  <>
                    <dl className="order-fact-grid">
                      <div>
                        <dt>Reference</dt>
                        <dd>{detail.order.id}</dd>
                      </div>
                      <div>
                        <dt>Service</dt>
                        {/* Round 13 (M5): the product the customer bought
                            ("Mythic to Honor · …"), not the catalog service
                            a fixed package belongs to ("Custom rank boost"). */}
                        <dd>
                          {detail.order.title ??
                            service?.name ??
                            orderKind(detail.order.kind)}
                        </dd>
                      </div>
                      <div>
                        <dt>Type</dt>
                        <dd>{orderKind(detail.order.kind)}</dd>
                      </div>
                      <div>
                        <dt>Payment</dt>
                        <dd>
                          {paymentStateName(detail.contract?.payment_state)}
                        </dd>
                      </div>
                    </dl>
                    {work && (
                      <BeforeWorkChecklist
                        audience="admin"
                        work={work}
                        readiness={readiness}
                        minimum={2}
                      />
                    )}
                    {work && (
                      <OrderDetailsCard
                        shared={work.shared}
                        caption={`${work.alias} can see these details.`}
                      />
                    )}
                    <CustomerEstimate detail={detail} />
                    <div className="catalog-actions">
                      {local("messages", "Contact customer")}
                    </div>
                  </>
                )}
                {section === "request" && (
                  <>
                    <h3>Customer request & decisions</h3>
                    {detail.order.kind === "shop" ? (
                      <p>
                        The accepted item, compatibility, quantity and delivery
                        terms are retained in this order.{" "}
                        {local(
                          "fulfillment",
                          "Review shop purchase and delivery",
                        )}
                        . Recipient identifiers stay protected there.
                      </p>
                    ) : (
                      <RequestDetails detail={detail} admin done={reload} />
                    )}
                    <Decisions
                      detail={detail}
                      admin
                      done={reload}
                      reason={
                        explanation(detail.order.state, activity.events)
                          ?.message
                      }
                    />
                  </>
                )}
                {section === "quote" && (
                  <>
                    <h3>Quote & agreement</h3>
                    <CustomerEstimate detail={detail} />
                    {agreement ? (
                      <section
                        aria-label={
                          detail.contract
                            ? "Accepted agreement"
                            : "Current quote"
                        }
                      >
                        <h4>
                          {detail.contract
                            ? "Accepted agreement"
                            : `Current quote · revision ${String(agreement.revision)}`}
                        </h4>
                        <Agreement
                          data={agreement}
                          accepted={!!detail.contract}
                          staff
                        />
                      </section>
                    ) : (
                      <p>No final quote has been issued.</p>
                    )}
                    {canQuote && (
                      <>
                        {/* Round 14 (S2): a price is never issued from a
                            phone (R-088); the quote above stays readable. */}
                        <div data-edit-entry>
                          <QuoteEditor detail={detail} done={reload} />
                        </div>
                        <div data-phone-only>
                          <PhoneEditNote />
                        </div>
                      </>
                    )}
                  </>
                )}
                {section === "fulfillment" && (
                  <>
                    {!boost && <h3>Delivery</h3>}
                    {!paid ? (
                      <p>
                        Verified payment is required before choosing a booster
                        or delivering this order.
                      </p>
                    ) : detail.order.kind === "shop" ? (
                      <ShopDeliveryPanel
                        id={detail.order.id}
                        admin
                        visible={visible && !suspended && !loading}
                        changed={reload}
                      />
                    ) : detail.order.kind === "account" ? (
                      <AccountDelivery
                        visible={visible && !suspended && !loading}
                        id={detail.order.id}
                        admin
                        owner={owner}
                        paid={["queued", "in_progress", "completed"].includes(
                          detail.order.state,
                        )}
                        changed={reload}
                      />
                    ) : (
                      <>
                        {work?.earnings_id &&
                          !work.pay_released &&
                          ["cancelled", "rejected", "expired"].includes(
                            detail.order.state,
                          ) && (
                            <p className="final-pay-callout" role="status">
                              This order ended. Decide the booster's final pay.{" "}
                              <Link
                                className="button"
                                to={`/admin/finance/booster-earnings/${work.earnings_id}`}
                              >
                                Set final pay
                              </Link>
                            </p>
                          )}
                        <FulfillmentPanel
                          detail={detail}
                          admin
                          reload={reload}
                          visible={visible && !suspended}
                          disabled={loading}
                          localCoordination
                          state={workState}
                          readiness={readiness}
                        />
                      </>
                    )}
                  </>
                )}
                {section === "messages" && (
                  <OrderMessages
                    detail={detail}
                    admin
                    visible={visible && !suspended}
                  />
                )}
                {section === "payment" && (
                  <>
                    {detail.contract ? (
                      <Cases
                        detail={detail}
                        admin
                        owner={owner}
                        changed={reload}
                        visible={visible && !suspended}
                        disabled={loading}
                        payment={
                          <Checkout detail={detail} admin changed={reload} />
                        }
                      />
                    ) : (
                      <>
                        <h2>Payment & cases</h2>
                        <p>
                          No accepted agreement yet.{" "}
                          {local("quote", "Review the quote")}
                        </p>
                      </>
                    )}
                  </>
                )}
                {section === "history" && (
                  <>
                    {/* R-092: what the header no longer repeats. */}
                    {step !== null && (
                      <OrderSteps
                        current={step}
                        custom={detail.order.kind === "custom"}
                      />
                    )}
                    {(() => {
                      const update = latestUpdate(
                        work?.last_change,
                        activity.events,
                      );
                      return update ? (
                        <LatestUpdate
                          update={update}
                          viewer="admin"
                          orderID={detail.order.id}
                          progress={work?.progress}
                        />
                      ) : null;
                    })()}
                    <p className="quiet">Revision {detail.order.version}</p>
                    <OrderTimeline activity={activity} viewer="admin" />
                    {boost && (
                      <QuoteHistory
                        base={base}
                        revision={detail.order.version}
                      />
                    )}
                  </>
                )}
              </fieldset>
            )}
          </RecordShell>
        </div>
      </InitialReadScope.Provider>
    </div>
  );
}
function AdminOrderSession() {
  const { id = "" } = useParams();
  const location: Location<unknown> = useLocation();
  const identity = useContext(AuthorizedIdentity);
  const source = z
    .object({ orderListSearch: z.string().max(2048) })
    .safeParse(location.state);
  const shopSource = z
    .object({ shopQueueSearch: z.string().max(2048) })
    .safeParse(location.state);
  const back = shopSource.success
    ? "/admin/shop/orders?" +
      new URLSearchParams(shopSource.data.shopQueueSearch).toString()
    : (mediaReturn(location.state) ??
      financeReturn(location.state) ??
      "/admin/orders" +
        (source.success
          ? "?" + new URLSearchParams(source.data.orderListSearch).toString()
          : ""));
  const resource = useResource(
    `/admin/orders/${encodeURIComponent(id)}`,
    detailSchema,
  );
  const [saved, setSaved] = useState<Detail | null>(null);
  const [interrupted, setInterrupted] = useState(false);
  const [verification, setVerification] = useState<VerificationReason>();
  const recoveryHeading = useRef<HTMLHeadingElement>(null);
  const [checking, setChecking] = useState(false);
  const wrongPortal =
    !!identity &&
    (identity.session.portal !== "admin" ||
      !identity.session.user ||
      identity.session.mfa_required ||
      !identity.session.capabilities.includes("admin"));
  const lost = interrupted || wrongPortal || denied(resource.error);
  useEffect(() => {
    if (lost) focusValidationTarget(recoveryHeading.current);
  }, [lost, verification]);
  if (lost && saved) setSaved(null);
  else if (!lost && !checking && resource.data && saved !== resource.data)
    setSaved(resource.data);
  const reloadOrder = resource.reload;
  // Only a reload someone asked for may lock forms or conceal the record.
  // The 30-second poll stays out of the way, and a failed poll just says so.
  const [manual, setManual] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  if (manual && !resource.loading) {
    setManual(false);
    setRefreshFailed(!!resource.error);
  } else if (refreshFailed && !resource.error) setRefreshFailed(false);
  const reload = useCallback(() => {
    if (lost) setChecking(true);
    setInterrupted(false);
    setVerification(undefined);
    setManual(true);
    reloadOrder();
  }, [lost, reloadOrder]);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "admin")) {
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
      if (!document.hidden) reloadOrder();
    };
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [lost, reloadOrder]);
  if (checking && resource.loading)
    return <Loading compact label="Checking current admin order access…" />;
  if (checking && !resource.loading) setChecking(false);
  if (lost) {
    const recovery = verification
      ? Object.assign(
          new APIError(
            "Confirm your identity to continue. Private details and unsent drafts have been cleared; check order access after verification to continue.",
          ),
          { code: verification, status: 403 },
        )
      : null;
    const returnTo =
      safeReturnPath(location.pathname + location.search, "admin") ??
      "/admin/orders";
    return (
      <section aria-label="Admin order access removed">
        <h2 ref={recoveryHeading} tabIndex={-1}>
          {recovery ? "Verify to continue" : "Order access changed"}
        </h2>
        <p role="alert">
          {recovery
            ? recovery.message
            : "Access changed. Private details and unsent drafts have been cleared. Check order access again or sign in to your admin account."}
        </p>
        <div className="catalog-actions">
          {recovery ? (
            <VerificationLink error={recovery} />
          ) : (
            // §6.2: actions read as buttons; navigation stays a link.
            <Link
              className="btn"
              data-variant="primary"
              to={"/admin/login?returnTo=" + encodeURIComponent(returnTo)}
            >
              Admin sign-in
            </Link>
          )}
          <Action
            variant="secondary"
            disabled={resource.loading}
            onClick={reload}
          >
            Check admin order access
          </Action>
          <Link className="btn" data-variant="quiet" to={back}>
            <Icon name="arrow-left" />
            {back.startsWith("/admin/media")
              ? "Back to Media"
              : "Return to source list"}
          </Link>
        </div>
      </section>
    );
  }
  const detail = resource.data ?? saved;
  const suspended = refreshFailed;
  return (
    <>
      {suspended && <ErrorNotice error={resource.error} />}
      {!suspended && !!resource.error && !detail && (
        <ErrorNotice error={resource.error} />
      )}
      {!suspended && !!resource.error && !!detail && (
        <p className="order-quiet-retry" role="status">
          We couldn't refresh this order just now.{" "}
          <Action variant="secondary" onClick={reload}>
            Try again
          </Action>
        </p>
      )}
      {suspended && (
        <section aria-label="Admin order connection recovery">
          <p>
            Order details are hidden while the connection is unavailable.
            Ordinary unsent drafts stay in memory.
          </p>
          <Action disabled={resource.loading} onClick={reload}>
            Retry admin order
          </Action>
        </section>
      )}
      {!detail && !resource.error && <p role="status">Loading admin order…</p>}
      {detail && (
        <div hidden={suspended}>
          <RecordDraftBoundary>
            <Workspace
              detail={detail}
              back={back}
              owner={identity?.session.user?.role === "owner"}
              loading={manual && resource.loading}
              suspended={suspended}
              reload={reload}
            />
          </RecordDraftBoundary>
        </div>
      )}
    </>
  );
}
export default function AdminOrderWorkspace() {
  const { id } = useParams();
  return <AdminOrderSession key={id} />;
}
