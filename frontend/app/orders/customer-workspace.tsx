import { LocalTime } from "../ui/local-time";
import {
  agreedDeliveryClock,
  requestedDelivery,
} from "../catalog/delivery-hours";
import type { Location } from "../portal-router";
import RequestConfirmation from "./request-confirmation";
import { Link, useLocation } from "../portal-router";
import { useState } from "react";
import type { Session } from "../identity/api";
import { Action, ErrorNotice } from "../catalog/controls";
import { minorDisplay } from "../catalog/dynamic-form";
import {
  detailSchema,
  quotesSchema,
  orderStatusName,
  type Detail,
} from "./model";
import { useResource } from "./resource";
import { Agreement, Decisions, QuoteHistory, RequestDetails } from "./parts";
import { orderKind } from "./presentation";
import { productName } from "./product-names";
import { usePageHeaderAfter, usePageTitle } from "../ui/page-header";
import { createPortal } from "react-dom";
import { ListPill } from "../ui/list-rows";
import { orderTone } from "./presentation";
import { RecordShell } from "../ui/record-shell";
import OrderMessages from "../support/order-messages";
import { OrderSteps, orderStep } from "../experience/order-progress";
import FulfillmentPanel from "../fulfillment/panel";
import { OrderDetailsCard } from "../fulfillment/order-details-card";
import { useOrderActivity, useOrderWork } from "./order-work";
import { explanation, latestUpdate } from "./order-activity";
import { clarityOrder, orderClarity } from "./order-clarity";
import { OrderStatusBanner } from "./order-status-banner";
import { OrderTimeline } from "./order-timeline";
import ShopOutcome from "./shop-outcome";
import Checkout from "../payments/checkout";
import Cases from "../payments/cases";
import { useActiveCaseState } from "../payments/case-state";
import ShopDeliveryPanel from "../shop/delivery";
import AccountDelivery from "../resale/delivery";
import PurchaseReview from "../reviews/form";
import { useOrderReviewed } from "../reviews/use-reviewed";
import { readSection, sectionLocation } from "../ui/record-section";
import { Disclosure } from "../ui/primitives/disclosure";
import { ListSkeleton } from "../ui/list-rows";
import { FollowingDisclosure } from "./following-disclosure";
import { summarizeReceipts, useOrderMoment } from "./moment-slot";
import { ClimbLadder } from "../catalog/package-ladder";
import { RankUp } from "./rank-up";
import type { PaymentHistoryState } from "../payments/checkout";

function QuoteComparison({ detail }: { detail: Detail }) {
  const resource = useResource(
    `/orders/${detail.order.id}/quotes?before=0&revision=${String(detail.order.version)}`,
    quotesSchema,
  );
  const previous = resource.data?.quotes.find(
    (quote) => quote.id !== detail.quote?.id,
  );
  const current = detail.quote?.data;
  const requested = requestedDelivery(
    detail.offer.configuration.services.find(
      (service) => service.key === detail.order.service,
    ),
    detail.answers,
  );
  if (!current) return null;
  return (
    <Disclosure
      className="quote-comparison"
      summary="What changed from the previous price?"
    >
      <ErrorNotice error={resource.error} />
      {resource.loading ? (
        <p role="status">Loading quote comparison…</p>
      ) : resource.error ? (
        <Action onClick={resource.reload}>Retry quote comparison</Action>
      ) : (
        <div className="comparison-scroll">
          <table>
            <caption>
              {previous
                ? "Previous quote compared with the current offer"
                : "Original estimate compared with the reviewed quote"}
            </caption>
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">
                  {previous ? "Previous quote" : "Original request"}
                </th>
                <th scope="col">Current quote</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Price</th>
                {/* AB3 (D1): amounts are money; "Manual review required" is not. */}
                <td
                  className={
                    previous || detail.estimate.outcome === "estimated"
                      ? "money"
                      : undefined
                  }
                >
                  {previous
                    ? `${previous.data.currency} ${minorDisplay(previous.data.amount_minor)}`
                    : detail.estimate.outcome === "estimated"
                      ? `${detail.estimate.currency} ${minorDisplay(detail.estimate.amount_minor)}`
                      : "Manual review required"}
                </td>
                <td className="money">
                  {current.currency} {minorDisplay(current.amount_minor)}
                </td>
              </tr>
              <tr>
                <th scope="row">Scope</th>
                <td>{previous?.data.scope ?? "Your original selections"}</td>
                <td>{current.scope}</td>
              </tr>
              <tr>
                <th scope="row">Delivery timing</th>
                <td>
                  {previous
                    ? `${String(previous.data.delivery_min_hours)}–${String(previous.data.delivery_max_hours)} hours`
                    : (requested ?? "Not specified in the original request")}
                </td>
                <td>
                  {current.delivery_min_hours}–{current.delivery_max_hours}{" "}
                  hours
                </td>
              </tr>
              <tr>
                <th scope="row">Delivery clock starts</th>
                <td>
                  {previous
                    ? previous.data.delivery_basis === "payment_and_access_v1"
                      ? agreedDeliveryClock
                      : "After work can start (original quote wording)."
                    : requested
                      ? `${agreedDeliveryClock} Requested only; not yet an agreement.`
                      : "Not specified in the original request"}
                </td>
                <td>
                  {current.delivery_basis === "payment_and_access_v1"
                    ? agreedDeliveryClock
                    : "After work can start (original quote wording)."}
                </td>
              </tr>
              <tr>
                <th scope="row">Terms version</th>
                <td>
                  {previous?.data.terms_version ?? "See original request"}
                </td>
                <td>{current.terms_version}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </Disclosure>
  );
}
export default function CustomerWorkspace({
  detail: input,
  session,
  refreshing,
  reload,
  suspended = false,
}: {
  detail: Detail;
  session: Session;
  refreshing: boolean;
  reload: () => void;
  suspended?: boolean;
}) {
  const detail = detailSchema.parse(input);
  const location: Location<unknown> = useLocation();
  const [copied, setCopied] = useState("");
  // R-077: the page's h1 names the product, from the order's own catalog.
  usePageTitle(productName(detail.order, detail.offer));
  const headerAfter = usePageHeaderAfter();
  // Keep continuation through a temporary access refresh or section remount.
  // It lives only in this authorized record; loss of access clears the workspace.
  const state = detail.order.state,
    contract = detail.contract,
    paid = contract?.payment_state === "settled",
    account = detail.order.kind === "account",
    shop = detail.order.kind === "shop";
  const termsValid =
    !detail.quote || session.terms_version === detail.quote.data.terms_version;
  const base = `/orders/${detail.order.id}`;
  const activity = useOrderActivity(base, detail.order.version);
  const workState = useOrderWork({
    audience: "customer",
    orderID: detail.order.id,
    enabled: paid && !account && !shop && !suspended,
    revision: detail.order.version,
  });
  const work = workState.work;
  const step = orderStep(detail);
  // The order moment (interface I-5; R-078, R-079): decided on
  // server-confirmed state only. The storefront root provides the played
  // flag; other builds get no moment. It lives in the status card, never in
  // a region of its own.
  const [paymentHistory, setPaymentHistory] =
    useState<PaymentHistoryState | null>(null);
  const {
    kind: momentKind,
    play: momentPlay,
    pending: momentPending,
    ref: momentRef,
    completedClear,
    completedChecking,
  } = useOrderMoment(
    detail,
    // H-BT08-3: undefined while the activity loads (a completed moment is
    // then held), null when the read failed.
    activity.loading ? undefined : activity.error ? null : activity.events,
    summarizeReceipts(paymentHistory),
  );
  // A boost's climb, read-only, in the status card (R-077's rank recap).
  // It fills once only for the completed moment.
  const climbService =
    detail.order.kind === "custom" || detail.order.kind === "package"
      ? detail.offer.configuration.services.find(
          (item) => item.key === detail.order.service,
        )
      : undefined;
  const climbAnswers =
    detail.order.kind === "package"
      ? {
          ...detail.answers,
          ...detail.offer.configuration.packages
            .find((item) => item.key === detail.order.package)
            ?.variants.find((item) => item.key === detail.order.variant)
            ?.preset_answers,
        }
      : detail.answers;
  // An open help request decides the banner's turn, as on the Help tab.
  const caseState = useActiveCaseState(
    detail.order.id,
    paid && !suspended,
    detail.order.version,
  );
  const caseRequired =
    paid &&
    (state === "on_hold" ||
      work?.state === "on_hold" ||
      work?.next?.code === "complete_access_form" ||
      work?.next?.code === "await_access_form");
  const casePending = caseRequired && caseState === undefined;
  // J7: a finished order's review, read once, so the card never asks for a
  // review that exists (and waits for it, so the action doesn't jump).
  const review = useOrderReviewed(detail.order.id, state === "completed");
  const clarity = orderClarity(
    "customer",
    {
      ...clarityOrder(
        detail,
        explanation(work?.state ?? state, activity.events),
      ),
      case_state: caseState ?? undefined,
      case_check: casePending
        ? "pending"
        : caseRequired && caseState === null
          ? "failed"
          : undefined,
      // J1: a failed first work read (not a 404) is unknown, not "no work".
      work_unavailable: !work && !workState.missing && !!workState.error,
      reviewed: review.reviewed,
    },
    work,
    null,
  );
  // The record waits once, behind one skeleton, so nothing below is pushed
  // down (R-007):
  // - every order, for its first activity read, which fills the banner's
  //   latest update (round 11, J5: an unpaid order inserted it about 130 ms
  //   after first paint, CLS up to 0.05);
  // - a paid boost, also for its first work read ("no booster yet" would be
  //   a guess);
  // - a paused order or credential step, for its case read (X5);
  // - a finished order, for its review (J7).
  // Later re-reads never hide it again.
  const boost = paid && !account && !shop;
  const firstReady =
    !casePending &&
    review.settled &&
    (!activity.loading || !!activity.error) &&
    (!boost || workState.checked);
  const [revealed, setRevealed] = useState(false);
  if (firstReady && !revealed) setRevealed(true);
  const settling = !revealed;
  // On the Payment tab the pay button below is the one action, so the
  // banner's "Pay now" (which only leads there) steps aside. The same holds
  // for a help request's button on the Help tab.
  const shown = readSection(location.pathname, location.search);
  const bannerClarity =
    (shown === "payment" ||
      shown === "help" ||
      (account && shown === "delivery")) &&
    clarity.action?.section === shown &&
    !clarity.action.focus
      ? { ...clarity, action: undefined }
      : clarity;
  const sections = [
    { id: "overview", label: "Overview" },
    { id: "messages", label: "Messages" },
    {
      id: account || shop ? "delivery" : "progress",
      label: account || shop ? "Delivery" : "Progress & sessions",
    },
    { id: "payment", label: "Payment" },
    { id: "help", label: "Help" },
  ];
  const destination = (section: string) =>
    sectionLocation(location.pathname, location.search, section);
  // The banner holds the page's one primary action; these are its neighbours.
  const localLink = (section: string, label: string) => (
    <Link
      className="button secondary"
      preventScrollReset
      state={location.state}
      to={destination(section)}
    >
      {label}
    </Link>
  );
  async function copyReference() {
    try {
      await navigator.clipboard.writeText(detail.order.id);
      setCopied("Reference copied.");
    } catch {
      setCopied(`Couldn’t copy. The full reference is ${detail.order.id}.`);
    }
  }
  return (
    <div className="customer-order-workspace">
      {/* Round 8 (F3, F4): one status pill, coloured by whose move it is,
          with the kind, game and reference in mono, directly under the h1
          inside the page header. */}
      {headerAfter &&
        createPortal(
          <div className="order-record-meta">
            <ListPill tone={orderTone(detail.order)}>
              {orderStatusName(detail.order)}
            </ListPill>
            <span className="order-record-facts">
              {orderKind(detail.order.kind)} · {detail.order.game_name} ·{" "}
              <span className="mono order-record-ref" title={detail.order.id}>
                {detail.order.id.slice(0, 8)}
              </span>
            </span>
            <button
              type="button"
              className="order-record-copy"
              aria-label="Copy order reference"
              onClick={() => void copyReference()}
            >
              Copy
            </button>
            <span className="order-record-copied" role="status">
              {copied}
            </span>
          </div>,
          headerAfter,
        )}
      {/* R-007: a paid boost waits for its first work read, so the banner
          never grows and pushes the record down; the record renders hidden
          meanwhile so its reads start at once. */}
      {settling && <ListSkeleton label="Loading order…" variant="cards" />}
      <div hidden={settling}>
        <RecordShell
          id={detail.order.id}
          title="Order"
          headingLevel={2}
          compactReference
          bare
          workspace="My account"
          status={null}
          back={undefined}
          banner={
            // Focus lands here once a payment made on the Payment tab is recorded.
            <div id="order-banner" className="order-banner-focus" tabIndex={-1}>
              {settling ? (
                <p className="order-status-pending" role="status">
                  Checking this order…
                </p>
              ) : (
                <OrderStatusBanner
                  clarity={bannerClarity}
                  viewer="customer"
                  orderID={detail.order.id}
                  update={latestUpdate(work?.last_change, activity.events)}
                  progress={work?.progress}
                  moment={{
                    kind: momentKind,
                    play: momentPlay,
                    pending: momentPending,
                    ref: momentRef,
                  }}
                  rankUp={
                    (momentKind === "completed" ||
                      completedClear ||
                      completedChecking) &&
                    climbService
                      ? (text) => (
                          <RankUp
                            release={detail.offer}
                            service={climbService}
                            answers={climbAnswers}
                            coin={momentKind === "completed" && momentPlay}
                            // AG4: held (rank hidden) until the reads answer,
                            // revealed in the same render as the decision.
                            held={
                              completedChecking &&
                              !completedClear &&
                              momentKind !== "completed"
                            }
                          >
                            {text}
                          </RankUp>
                        )
                      : undefined
                  }
                  ladder={
                    climbService && (
                      <ClimbLadder
                        className="order-status-ladder"
                        release={detail.offer}
                        service={climbService}
                        answers={climbAnswers}
                        // H-BT08-4: always "still"; A's moment CSS drives
                        // the fill from the card's state (held while pending
                        // or not yet seen, filled from data-moment-seen).
                        firstFill={false}
                      />
                    )
                  }
                  steps={
                    step === null ? null : (
                      <OrderSteps
                        current={step}
                        custom={detail.order.kind === "custom"}
                      />
                    )
                  }
                />
              )}
            </div>
          }
          sections={sections}
          // Round 38: a link to the other kind's work section (an old review
          // link, #purchase-review) shows this order's.
          aliases={
            account || shop
              ? { progress: "delivery" }
              : { delivery: "progress" }
          }
          keepMounted={["overview", "messages", "progress", "delivery", "help"]}
        >
          {(section, visible) => (
            <>
              <fieldset className="order-current-data" disabled={refreshing}>
                <legend className="sr-only">
                  Order workspace ·{" "}
                  {sections.find((item) => item.id === section)?.label}
                </legend>
                {section === "overview" && (
                  <>
                    <RequestConfirmation detail={detail} />
                    <div id="order-shop-outcome" tabIndex={-1}>
                      <ShopOutcome order={detail.order} />
                    </div>
                    {work && (
                      <OrderDetailsCard
                        shared={work.shared}
                        caption="Your booster sees these details."
                      />
                    )}
                    {detail.quote && !contract && (
                      <section
                        id="order-quote"
                        tabIndex={-1}
                        aria-label="Current quote"
                        className="catalog-section order-quote"
                      >
                        <h2>
                          Current quote · revision {detail.quote.data.revision}
                        </h2>
                        <Agreement data={detail.quote.data} />
                        <QuoteComparison detail={detail} />
                        {!termsValid && (
                          <p role="alert">
                            Terms changed. Request an updated quote before
                            accepting.
                          </p>
                        )}
                      </section>
                    )}
                    {!contract && !detail.quote && (
                      <p className="order-estimate">
                        {detail.estimate.outcome === "estimated"
                          ? `Original estimate: ${detail.estimate.currency} ${minorDisplay(detail.estimate.amount_minor)}. `
                          : ""}
                        Our team confirms the final price.
                        {detail.estimate.discount_lock &&
                          new Date(detail.estimate.discount_lock.until) >
                            new Date() && (
                            <>
                              {` Your ${String(detail.estimate.discount_lock.percent)}% discount is kept on any quote we send by `}
                              <LocalTime
                                value={detail.estimate.discount_lock.until}
                                style="date"
                              />
                              .
                            </>
                          )}
                      </p>
                    )}
                    {contract && (
                      <section
                        className="catalog-section"
                        aria-label="Accepted price"
                        data-money-card
                      >
                        <h2>Accepted total</h2>
                        {/* Round 12 (L7): a money value, so champagne. */}
                        <strong className="money" data-money-slot>
                          {contract.data.currency}{" "}
                          {minorDisplay(contract.data.amount_minor)}
                        </strong>
                        <p>
                          {paid
                            ? "Paid."
                            : contract.payment_state === "retired"
                              ? "This price was replaced."
                              : "Not paid yet."}
                        </p>
                        {paid && (
                          <div className="order-primary-actions">
                            {localLink("payment", "View payment")}
                            {localLink(
                              account || shop ? "delivery" : "progress",
                              shop
                                ? "Review shop delivery"
                                : account
                                  ? "Review account delivery"
                                  : "View progress & sessions",
                            )}
                          </div>
                        )}
                        <Disclosure
                          data-order-section="Accepted agreement"
                          summary="Accepted agreement"
                        >
                          {/* Rerun38g: the disclosure's panel is already the
                              region named by its trigger; a second
                              "Accepted agreement" landmark broke
                              landmark-unique. */}
                          <section>
                            <h2>Accepted agreement</h2>
                            <Agreement data={contract.data} accepted />
                          </section>
                        </Disclosure>
                      </section>
                    )}
                    <Decisions
                      detail={detail}
                      admin={false}
                      termsValid={termsValid}
                      done={reload}
                    />
                    {!account && !shop && (
                      <FollowingDisclosure
                        className="order-section"
                        data-order-section="Selections & reorder"
                        summary="Selections & reorder"
                        open={state === "needs_information"}
                      >
                        <RequestDetails
                          detail={detail}
                          admin={false}
                          done={reload}
                        />
                      </FollowingDisclosure>
                    )}
                    <Disclosure
                      className="order-section"
                      data-order-section="Order activity"
                      summary="Order activity"
                      defaultOpen
                    >
                      <OrderTimeline activity={activity} viewer="customer" />
                      {!account && !shop && (
                        <QuoteHistory
                          base={base}
                          revision={detail.order.version}
                        />
                      )}
                    </Disclosure>
                  </>
                )}
                {section === "messages" && (
                  <OrderMessages
                    detail={detail}
                    visible={visible && !suspended}
                  />
                )}
                {section === "progress" && (
                  <>
                    <h2 id="order-progress-title">Progress & sessions</h2>
                    <p>
                      Your booster and PLAYORA post updates here. Progress is
                      their estimate, not a live reading from the game.
                    </p>
                    {paid ? (
                      <FulfillmentPanel
                        detail={detail}
                        admin={false}
                        reload={reload}
                        visible={visible && !suspended}
                        disabled={refreshing}
                        localCoordination
                        state={workState}
                      />
                    ) : (
                      <p>
                        Progress and scheduling become available after your
                        payment is verified.{" "}
                        {localLink("payment", "View payment status")}
                      </p>
                    )}
                    {state === "completed" && (
                      <PurchaseReview orderID={detail.order.id} completed />
                    )}
                  </>
                )}
                {section === "delivery" && (
                  <>
                    {shop && <h2 id="order-delivery-title">Item delivery</h2>}
                    {shop ? (
                      <ShopDeliveryPanel
                        id={detail.order.id}
                        visible={visible && !suspended && !refreshing}
                        changed={reload}
                      />
                    ) : (
                      <AccountDelivery
                        visible={visible && !suspended && !refreshing}
                        id={detail.order.id}
                        admin={false}
                        owner={false}
                        paid={
                          paid &&
                          ["queued", "in_progress", "completed"].includes(state)
                        }
                        changed={reload}
                      />
                    )}
                    {state === "completed" && (
                      <PurchaseReview orderID={detail.order.id} completed />
                    )}
                  </>
                )}
                {section === "payment" &&
                  !suspended &&
                  (contract ? (
                    <Checkout
                      detail={detail}
                      admin={false}
                      changed={reload}
                      onHistory={setPaymentHistory}
                    />
                  ) : (
                    <section className="catalog-section">
                      <h2>No payment due</h2>
                      <p>
                        You pay only after you accept a final quote. Sending
                        this request doesn’t charge you.
                      </p>
                      {localLink("overview", "Review your request")}
                    </section>
                  ))}
                {section === "help" && (
                  <>
                    {contract ? (
                      <Cases
                        detail={detail}
                        admin={false}
                        owner={false}
                        changed={reload}
                        visible={visible && !suspended && !refreshing}
                        messagesLink={localLink("messages", "Open messages")}
                        notifyUpdates={session.user?.notify_updates ?? false}
                      />
                    ) : (
                      <section className="catalog-section">
                        <h2>Help</h2>
                        <p>Questions about this order? Chat with us.</p>
                        {localLink("messages", "Open messages")}
                      </section>
                    )}
                    {contract && state !== "completed" && (
                      <PurchaseReview
                        orderID={detail.order.id}
                        completed={false}
                      />
                    )}
                  </>
                )}
              </fieldset>
            </>
          )}
        </RecordShell>
      </div>
    </div>
  );
}
