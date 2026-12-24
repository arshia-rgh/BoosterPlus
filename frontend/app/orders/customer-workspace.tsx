import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { LocalTime } from "../ui/local-time";
import {
  agreedDeliveryClock,
  requestedDelivery,
} from "../catalog/delivery-hours";
import type { Location } from "../portal-router";
import RequestConfirmation from "./request-confirmation";
import { Link, useLocation, useNavigate } from "../portal-router";
import {
  lazy,
  Suspense,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import type { Session } from "../identity/api";
import { Action, ErrorNotice } from "../catalog/controls";
import { detailSchema, quotesSchema, type Detail } from "./model";
import { useResource } from "./resource";
import { Agreement, Decisions, QuoteHistory, RequestDetails } from "./parts";
import { productName } from "./product-names";
import { RecordShell } from "../ui/record-shell";
import { orderStep } from "../experience/order-progress";
import { OrderDetailsCard } from "../fulfillment/order-details-card";
import { useOrderActivity, useOrderWork } from "./order-work";
import { activitySentence, eventUpdate, explanation } from "./order-activity";
// The customer rules only: order-clarity.ts also holds the staff wording (#344).
import { customerClarity } from "./order-clarity-customer";
import { clarityOrder } from "./order-clarity-shared";
import { ClarityLink } from "./clarity-link";
import { OrderTimeline } from "./order-timeline";
import ShopOutcome from "./shop-outcome";
import { useActiveCaseState } from "../payments/case-state";
import { useOrderReviewed } from "../reviews/use-reviewed";
import { readSection, sectionLocation } from "../ui/record-section";
import { Disclosure } from "../ui/primitives/disclosure";
import { ListSkeleton } from "../ui/list-rows";
import { Note } from "../ui/note";
import { CountBadge } from "../ui/primitives/surfaces";
import { fixedClimb } from "../catalog/package-climb";
import { OfferArt, useNavGames } from "../account/offer-art";
import { OrderHead, OrderTrack } from "./order-head";
import "./order-workspace.css";

// #344: the sections besides Overview load when first opened, so the order
// page's first load stays within its budget (check-customer-bundle.mjs).
// Each waits in its own Suspense, so the rest of its section stays shown.
function onDemand<P extends object>(
  load: () => Promise<{ default: ComponentType<P> }>,
) {
  const Component = lazy(load);
  return function OnDemand(props: P) {
    return (
      <Suspense fallback={null}>
        <Component {...props} />
      </Suspense>
    );
  };
}
const OrderMessages = onDemand(() => import("../support/order-messages"));
const FulfillmentPanel = onDemand(() => import("../fulfillment/panel"));
const Checkout = onDemand(() => import("../payments/checkout"));
const Cases = onDemand(() => import("../payments/cases"));
const ShopDeliveryPanel = onDemand(() => import("../shop/delivery"));
const AccountDelivery = onDemand(() => import("../resale/delivery"));
const OrderReviewCard = onDemand(() => import("../reviews/order-card"));

function QuoteComparison({ detail }: { detail: Detail }) {
  const { t, formatMoney, formatNumber } = useI18n("orders");
  const { t: catalogT } = useI18n("catalog");
  const clock = t("customerWorkspace.agreedClock", {
    defaultValue: agreedDeliveryClock,
  });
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
    catalogT,
  );
  if (!current) return null;
  return (
    <Disclosure
      className="quote-comparison"
      summary={t("customerWorkspace.whatChangedFromThePreviousPrice", {
        defaultValue: "What changed from the previous price?",
      })}
    >
      <ErrorNotice error={resource.error} />
      {resource.loading ? (
        <p role="status">
          {t("customerWorkspace.loadingQuoteComparison", {
            defaultValue: "Loading quote comparison…",
          })}
        </p>
      ) : resource.error ? (
        <Action onClick={resource.reload}>
          {t("customerWorkspace.retryQuoteComparison", {
            defaultValue: "Retry quote comparison",
          })}
        </Action>
      ) : (
        <div className="comparison-scroll">
          <table>
            <caption>
              {previous
                ? t(
                    "customerWorkspace.previousQuoteComparedWithTheCurrentOffer",
                    {
                      defaultValue:
                        "Previous quote compared with the current offer",
                    },
                  )
                : t(
                    "customerWorkspace.originalEstimateComparedWithTheReviewedQuote",
                    {
                      defaultValue:
                        "Original estimate compared with the reviewed quote",
                    },
                  )}
            </caption>
            <thead>
              <tr>
                <th scope="col">
                  {t("customerWorkspace.item", { defaultValue: "Item" })}
                </th>
                <th scope="col">
                  {previous
                    ? t("customerWorkspace.previousQuote", {
                        defaultValue: "Previous quote",
                      })
                    : t("customerWorkspace.originalRequest", {
                        defaultValue: "Original request",
                      })}
                </th>
                <th scope="col">
                  {t("customerWorkspace.currentQuote", {
                    defaultValue: "Current quote",
                  })}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  {t("customerWorkspace.price", { defaultValue: "Price" })}
                </th>
                {/* AB3 (D1): amounts are money; "Manual review required" is not. */}
                <td
                  className={
                    previous || detail.estimate.outcome === "estimated"
                      ? "money"
                      : undefined
                  }
                >
                  {previous
                    ? formatMoney(
                        previous.data.amount_minor,
                        previous.data.currency,
                      )
                    : detail.estimate.outcome === "estimated"
                      ? formatMoney(
                          detail.estimate.amount_minor,
                          detail.estimate.currency,
                        )
                      : t("customerWorkspace.manualReviewRequired", {
                          defaultValue: "Manual review required",
                        })}
                </td>
                <td className="money">
                  {formatMoney(current.amount_minor, current.currency)}
                </td>
              </tr>
              <tr>
                <th scope="row">
                  {t("customerWorkspace.scope", { defaultValue: "Scope" })}
                </th>
                <td>
                  {previous?.data.scope ??
                    t("customerWorkspace.yourOriginalSelections", {
                      defaultValue: "Your original selections",
                    })}
                </td>
                <td>{current.scope}</td>
              </tr>
              <tr>
                <th scope="row">
                  {t("customerWorkspace.deliveryTiming", {
                    defaultValue: "Delivery timing",
                  })}
                </th>
                <td>
                  {previous
                    ? t("customerWorkspace.deliveryHours", {
                        defaultValue: "{{minimum}}–{{maximum}} hours",
                        minimum: formatNumber(previous.data.delivery_min_hours),
                        maximum: formatNumber(previous.data.delivery_max_hours),
                      })
                    : (requested ??
                      t("customerWorkspace.notSpecifiedInTheOriginalRequest", {
                        defaultValue: "Not specified in the original request",
                      }))}
                </td>
                <td>
                  {t("customerWorkspace.deliveryHours", {
                    defaultValue: "{{minimum}}–{{maximum}} hours",
                    minimum: formatNumber(current.delivery_min_hours),
                    maximum: formatNumber(current.delivery_max_hours),
                  })}
                </td>
              </tr>
              <tr>
                <th scope="row">
                  {t("customerWorkspace.deliveryClockStarts", {
                    defaultValue: "Delivery clock starts",
                  })}
                </th>
                <td>
                  {previous
                    ? previous.data.delivery_basis === "payment_and_access_v1"
                      ? clock
                      : t(
                          "customerWorkspace.afterWorkCanStartOriginalQuoteWording",
                          {
                            defaultValue:
                              "After work can start (original quote wording).",
                          },
                        )
                    : requested
                      ? t("customerWorkspace.requestedClock", {
                          defaultValue:
                            "Elapsed calendar hours after payment is verified and the required delivery information and access are ready. Requested only; not yet an agreement.",
                        })
                      : t(
                          "customerWorkspace.notSpecifiedInTheOriginalRequest",
                          {
                            defaultValue:
                              "Not specified in the original request",
                          },
                        )}
                </td>
                <td>
                  {current.delivery_basis === "payment_and_access_v1"
                    ? clock
                    : t(
                        "customerWorkspace.afterWorkCanStartOriginalQuoteWording",
                        {
                          defaultValue:
                            "After work can start (original quote wording).",
                        },
                      )}
                </td>
              </tr>
              <tr>
                <th scope="row">
                  {t("customerWorkspace.termsVersion", {
                    defaultValue: "Terms version",
                  })}
                </th>
                <td>
                  {previous?.data.terms_version ??
                    t("customerWorkspace.seeOriginalRequest", {
                      defaultValue: "See original request",
                    })}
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
  notice,
}: {
  detail: Detail;
  session: Session;
  refreshing: boolean;
  reload: () => void;
  suspended?: boolean;
  notice?: ReactNode;
}) {
  const { t, i18n, locale, formatMoney, formatNumber } = useI18n("orders");
  const detail = detailSchema.parse(input);
  const location: Location<unknown> = useLocation();
  const games = useNavGames();
  // R-077: the page's h1 names the product, from the order's own catalog.
  const product = productName(detail.order, detail.offer, t);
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
  // A boost's climb (from and goal rank): the header's emblem and the
  // Progress card's two ends.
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
  const climb = fixedClimb(detail.offer, climbService, {
    preset_answers: climbAnswers,
  });
  // An open help request decides the status note's turn, as on the Help tab.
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
  // J7: a finished order's review, read once, so the note never asks for a
  // review that exists (and waits for it, so the action doesn't jump).
  const review = useOrderReviewed(detail.order.id, state === "completed");
  const clarity = customerClarity(
    {
      ...clarityOrder(
        detail,
        explanation(work?.state ?? state, activity.events, { t, locale }),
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
      reviewable: review.reviewable,
    },
    work,
    t,
    locale,
  );
  // The record waits once, behind one skeleton, so nothing below is pushed
  // down (R-007):
  // - every order, for its first activity read;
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
  // Card #572: the review is on Help; a notification or an old bookmark names
  // it on whichever section it was.
  const navigate = useNavigate();
  const { pathname, search, hash } = location;
  useEffect(() => {
    if (hash === "#purchase-review" && readSection(pathname, search) !== "help")
      void navigate(
        { ...sectionLocation(pathname, search, "help"), hash },
        { replace: true, preventScrollReset: true },
      );
  }, [pathname, search, hash, navigate]);
  // On the section the note's action leads to, that section's own control
  // is the one action, so the note's way in steps aside.
  const shown = readSection(location.pathname, location.search);
  const noteAction =
    clarity.action &&
    !clarity.action.focus &&
    !clarity.action.href &&
    // An action that switches channel or opens a form still has work to do.
    !clarity.action.params &&
    (clarity.action.section ?? "overview") === (shown ?? "overview")
      ? undefined
      : clarity.action;
  // The count is hidden on Messages and the record's poll refreshes it; a
  // manual reload here would lock the next tab's forms (engineer round 5).
  const unread = detail.order.unread_count ?? 0;
  // The read that was current while Messages was open carries an old count;
  // the next read of the order has the real one.
  const [seenFor, setSeenFor] = useState<Detail | null>(null);
  if (shown === "messages" && seenFor !== input) setSeenFor(input);
  const sections = [
    {
      id: "overview",
      label: t("customerWorkspace.overview", { defaultValue: "Overview" }),
    },
    {
      id: "messages",
      label: t("customerWorkspace.messages", { defaultValue: "Messages" }),
      // On its own tab the chat marks messages read, so no stale count.
      badge: unread > 0 && shown !== "messages" && seenFor !== input && (
        <CountBadge
          count={formatNumber(unread)}
          label={t("customerWorkspace.unreadMessages", {
            count: unread,
            countLabel: formatNumber(unread),
            defaultValue_one: "{{countLabel}} unread message",
            defaultValue_other: "{{countLabel}} unread messages",
          })}
        />
      ),
    },
    {
      id: account || shop ? "delivery" : "progress",
      label:
        account || shop
          ? t("customerWorkspace.delivery", { defaultValue: "Delivery" })
          : t("customerWorkspace.progressSessions", {
              defaultValue: "Progress & sessions",
            }),
    },
    {
      id: "payment",
      label: t("customerWorkspace.payment", { defaultValue: "Payment" }),
    },
    {
      id: "help",
      label: t("customerWorkspace.help", { defaultValue: "Help" }),
    },
  ];
  const destination = (section: string) =>
    sectionLocation(location.pathname, location.search, section);
  const localLink = (section: string, label: string) => (
    <Link
      className="button secondary"
      data-size="sm"
      preventScrollReset
      state={location.state}
      to={destination(section)}
    >
      {label}
    </Link>
  );
  // When the price was accepted, from the order's own activity.
  const acceptedAt = activity.events.findLast(
    (event) => event.action === "accept",
  )?.created_at;
  const updates = activity.events
    .filter((event) => event.action === "progress")
    .reverse();
  return (
    <div className="customer-order-workspace op-page op-detail">
      <OrderHead
        detail={detail}
        product={product}
        rank={climb?.[1]?.rank}
        owns={!suspended}
      />
      {notice}
      {/* R-007: a paid boost waits for its first work read, so the note
          never grows and pushes the record down; the record renders hidden
          meanwhile so its reads start at once. */}
      {settling && (
        <ListSkeleton
          label={t("detail.loadingOrder", { defaultValue: "Loading order…" })}
          variant="cards"
        />
      )}
      <div hidden={settling} className="op-page">
        {/* Focus lands here once a payment made on the Payment tab is recorded. */}
        <section
          id="order-banner"
          className="op-status"
          tabIndex={-1}
          aria-label={t("orderStatusBanner.orderStatus", {
            defaultValue: "Order status",
          })}
        >
          {step !== null && (
            <div className="ui-card" data-tight>
              <OrderTrack
                reached={step}
                custom={detail.order.kind === "custom"}
              />
            </div>
          )}
          {/* Card #566: whose move it is and why, in one note under the
              steps card, not inside it (the canvas draws none; owner
              question). */}
          <Note
            tone={
              clarity.blocked || clarity.chip === "Paused"
                ? "warning"
                : clarity.chip === "Closed"
                  ? "neutral"
                  : "info"
            }
            title={clarity.reason ? clarity.headline : undefined}
            action={
              noteAction && (
                <ClarityLink className="button" action={noteAction} />
              )
            }
          >
            <span className="preserve-lines">
              {clarity.reason || clarity.headline}
            </span>
          </Note>
        </section>
        <RecordShell
          id={detail.order.id}
          title={t("customerWorkspace.order", { defaultValue: "Order" })}
          headingLevel={2}
          compactReference
          bare
          workspace="My account"
          status={null}
          back={undefined}
          sections={sections}
          // Round 38: a link to the other kind's work section shows this order's.
          aliases={
            account || shop
              ? { progress: "delivery" }
              : { delivery: "progress" }
          }
          keepMounted={["overview", "messages", "progress", "delivery", "help"]}
        >
          {(section, visible) => (
            <fieldset
              className="order-current-data op-section"
              disabled={refreshing}
            >
              <legend className="sr-only">
                {t("customerWorkspace.sectionLabel", {
                  defaultValue: "Order workspace · {{section}}",
                  section:
                    sections.find((item) => item.id === section)?.label ?? "",
                })}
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
                      caption={t(
                        "customerWorkspace.yourBoosterSeesTheseDetails",
                        { defaultValue: "Your booster sees these details." },
                      )}
                    />
                  )}
                  <div className="op-grid">
                    {detail.quote && !contract ? (
                      <section
                        id="order-quote"
                        tabIndex={-1}
                        aria-label={t("customerWorkspace.currentQuote", {
                          defaultValue: "Current quote",
                        })}
                        className="ui-card order-quote"
                      >
                        <h2 className="op-card-title">
                          {t("customerWorkspace.quoteRevision", {
                            defaultValue:
                              "Current quote · revision {{revision}}",
                            revision: detail.quote.data.revision,
                          })}
                        </h2>
                        <Agreement data={detail.quote.data} />
                        <QuoteComparison detail={detail} />
                        {!termsValid && (
                          <p role="alert">
                            {t(
                              "customerWorkspace.termsChangedRequestAnUpdatedQuoteBefore",
                              {
                                defaultValue:
                                  "Terms changed. Request an updated quote before accepting.",
                              },
                            )}
                          </p>
                        )}
                      </section>
                    ) : contract ? (
                      <section
                        className="ui-card"
                        aria-labelledby="order-contract-title"
                        data-money-card
                      >
                        <h2 id="order-contract-title" className="op-card-title">
                          {/* Card #646: a paid price is no longer a quote. */}
                          {paid
                            ? t("customerWorkspace.acceptedPrice", {
                                defaultValue: "Accepted price",
                              })
                            : contract.payment_state === "retired"
                              ? t("customerWorkspace.closedQuoteRevision", {
                                  defaultValue:
                                    "Closed quote · revision {{revision}}",
                                  revision: formatNumber(
                                    contract.data.revision,
                                  ),
                                })
                              : t("customerWorkspace.quoteRevision", {
                                  defaultValue:
                                    "Current quote · revision {{revision}}",
                                  revision: formatNumber(
                                    contract.data.revision,
                                  ),
                                })}
                        </h2>
                        <p className="op-between">
                          <span className="op-muted">
                            {t("customerWorkspace.acceptedPrice", {
                              defaultValue: "Accepted price",
                            })}
                          </span>
                          {/* Round 12 (L7): a money value, so champagne. */}
                          <strong className="money" data-money-slot>
                            {formatMoney(
                              contract.data.amount_minor,
                              contract.data.currency,
                            )}
                          </strong>
                        </p>
                        <p className="op-small op-subtle">
                          {acceptedAt && (
                            <>
                              <Trans
                                i18n={i18n}
                                t={t}
                                i18nKey="customerWorkspace.acceptedOn"
                                defaults="Accepted <time/>."
                                components={{
                                  time: (
                                    <LocalTime
                                      value={acceptedAt}
                                      style="date"
                                    />
                                  ),
                                }}
                              />{" "}
                            </>
                          )}
                          {/* A replaced price no longer holds its terms. */}
                          {contract.payment_state !== "retired" && (
                            <>
                              {t("customerWorkspace.acceptedKeepsItsTerms", {
                                defaultValue:
                                  "Accepted agreement keeps its own terms.",
                              })}{" "}
                            </>
                          )}
                          {paid
                            ? t("customerWorkspace.paid", {
                                defaultValue: "Paid.",
                              })
                            : contract.payment_state === "retired"
                              ? t("customerWorkspace.thisPriceWasReplaced", {
                                  defaultValue: "This price was replaced.",
                                })
                              : t("customerWorkspace.notPaidYet", {
                                  defaultValue: "Not paid yet.",
                                })}
                        </p>
                        <Disclosure
                          data-order-section="Accepted agreement"
                          summary={t("customerWorkspace.acceptedAgreement", {
                            defaultValue: "Accepted agreement",
                          })}
                        >
                          {/* Rerun38g: the disclosure's panel is already the
                              region named by its trigger; a second
                              "Accepted agreement" landmark broke
                              landmark-unique. */}
                          <section>
                            <h2>
                              {t("customerWorkspace.acceptedAgreement", {
                                defaultValue: "Accepted agreement",
                              })}
                            </h2>
                            <Agreement
                              data={contract.data}
                              accepted
                              fixedShop={
                                detail.estimate.evaluator === "fixed_shop_price"
                              }
                            />
                          </section>
                        </Disclosure>
                      </section>
                    ) : (
                      <section className="ui-card">
                        <h2 className="op-card-title">
                          {t("customerWorkspace.price", {
                            defaultValue: "Price",
                          })}
                        </h2>
                        <p className="order-estimate op-muted">
                          {detail.estimate.outcome === "estimated"
                            ? t("customerWorkspace.originalEstimate", {
                                defaultValue: "Original estimate: {{price}}. ",
                                price: formatMoney(
                                  detail.estimate.amount_minor,
                                  detail.estimate.currency,
                                ),
                              })
                            : ""}
                          {t("customerWorkspace.finalPriceReview", {
                            defaultValue: "Our team confirms the final price.",
                          })}
                          {detail.estimate.discount_lock &&
                            new Date(detail.estimate.discount_lock.until) >
                              new Date() && (
                              <>
                                {" "}
                                <Trans
                                  i18n={i18n}
                                  t={t}
                                  i18nKey="customerWorkspace.lockedDiscount"
                                  defaults="Your {{percent}} discount is kept on any quote we send by <time/>."
                                  values={{
                                    percent: formatNumber(
                                      detail.estimate.discount_lock.percent /
                                        100,
                                      {
                                        style: "percent",
                                        maximumFractionDigits: 2,
                                      },
                                    ),
                                  }}
                                  components={{
                                    time: (
                                      <LocalTime
                                        value={
                                          detail.estimate.discount_lock.until
                                        }
                                        style="date"
                                      />
                                    ),
                                  }}
                                />
                              </>
                            )}
                        </p>
                      </section>
                    )}
                    {!account && !shop && (
                      <section
                        className="ui-card op-flat"
                        data-order-section="Selections & reorder"
                        aria-labelledby="order-selections-title"
                      >
                        <h2
                          id="order-selections-title"
                          className="op-card-title"
                        >
                          {t("customerWorkspace.selectionsReorder", {
                            defaultValue: "Selections & reorder",
                          })}
                        </h2>
                        <RequestDetails
                          detail={detail}
                          admin={false}
                          done={reload}
                        />
                      </section>
                    )}
                  </div>
                  <Decisions
                    detail={detail}
                    admin={false}
                    termsValid={termsValid}
                    done={reload}
                  />
                  <section
                    className="ui-card op-flat"
                    data-order-section="Order activity"
                    aria-labelledby="order-activity-title"
                  >
                    <h2 id="order-activity-title" className="op-card-title">
                      {t("customerWorkspace.orderActivity", {
                        defaultValue: "Order activity",
                      })}
                    </h2>
                    <OrderTimeline activity={activity} viewer="customer" />
                    {!account && !shop && (
                      <QuoteHistory
                        base={base}
                        revision={detail.order.version}
                      />
                    )}
                  </section>
                </>
              )}
              {section === "messages" && (
                <OrderMessages
                  detail={detail}
                  snapshot={input}
                  visible={visible}
                  suspended={suspended}
                />
              )}
              {section === "progress" && (
                <>
                  {!paid && (
                    <Note
                      tone="info"
                      action={localLink(
                        "payment",
                        t("customerWorkspace.viewPaymentStatus", {
                          defaultValue: "View payment status",
                        }),
                      )}
                    >
                      {t("customerWorkspace.progressAfterPayment", {
                        defaultValue:
                          "Progress and scheduling become available after your payment is verified.",
                      })}
                    </Note>
                  )}
                  <section
                    className="ui-card"
                    aria-labelledby="order-progress-title"
                  >
                    <h2 id="order-progress-title" className="op-card-title">
                      {t("customerWorkspace.progress", {
                        defaultValue: "Progress",
                      })}
                    </h2>
                    <p className="op-muted op-small">
                      {t(
                        "customerWorkspace.yourBoosterAndPLAYORAPostUpdatesHere",
                        {
                          defaultValue:
                            "Your booster and PLAYORA post updates here. Progress is their estimate, not a live reading from the game.",
                        },
                      )}
                    </p>
                    {(climb || work) && (
                      <div className="op-climb">
                        {climb?.[0] && (
                          <OfferArt
                            slug={detail.order.slug}
                            approved={games.get(detail.order.slug)?.art}
                            rank={climb[0].rank}
                            size="emblem"
                          />
                        )}
                        <div className="op-climb-bar">
                          <p className="op-climb-labels">
                            <span>{climb?.[0]?.rank}</span>
                            {work && (
                              <span className="op-subtle">
                                {t("customerWorkspace.percentReported", {
                                  defaultValue: "{{percent}} reported",
                                  percent: formatNumber(work.progress / 100, {
                                    style: "percent",
                                    maximumFractionDigits: 2,
                                  }),
                                })}
                              </span>
                            )}
                            <span>{climb?.[1]?.rank}</span>
                          </p>
                          {/* No bar before work exists: an empty bar reads
                              as reported 0%. */}
                          {work && (
                            <progress
                              className="op-bar"
                              value={work.progress}
                              max={100}
                              aria-label={t(
                                "customerWorkspace.reportedProgress",
                                {
                                  defaultValue: "Reported progress",
                                },
                              )}
                            />
                          )}
                        </div>
                        {climb?.[1] && (
                          <OfferArt
                            slug={detail.order.slug}
                            approved={games.get(detail.order.slug)?.art}
                            rank={climb[1].rank}
                            size="emblem"
                          />
                        )}
                      </div>
                    )}
                    {updates.length > 0 && (
                      <ul className="op-lines">
                        {updates.map((event) => {
                          const note = eventUpdate(event, { t, locale }).note;
                          return (
                            <li key={event.id}>
                              <p className="op-between op-small">
                                <strong>
                                  {activitySentence(
                                    event.action,
                                    "customer",
                                    t,
                                  )}
                                </strong>
                                <LocalTime
                                  value={event.created_at}
                                  style="date"
                                />
                              </p>
                              {note && (
                                <p className="op-small op-muted preserve-lines">
                                  <bdi>{note}</bdi>
                                </p>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                  {paid && (
                    <FulfillmentPanel
                      detail={detail}
                      admin={false}
                      reload={reload}
                      visible={visible && !suspended}
                      disabled={refreshing}
                      localCoordination
                      state={workState}
                      progress={false}
                    />
                  )}
                </>
              )}
              {section === "delivery" && (
                <>
                  {shop && (
                    <h2 id="order-delivery-title" className="sr-only">
                      {t("customerWorkspace.itemDelivery", {
                        defaultValue: "Item delivery",
                      })}
                    </h2>
                  )}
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
                </>
              )}
              {section === "payment" &&
                !suspended &&
                (contract ? (
                  <Checkout detail={detail} admin={false} changed={reload} />
                ) : (
                  <section className="ui-card">
                    <h2 className="op-card-title">
                      {t("customerWorkspace.noPaymentDue", {
                        defaultValue: "No payment due",
                      })}
                    </h2>
                    <p className="op-muted">
                      {t(
                        "customerWorkspace.thisRequestNeedsAnAcceptedFinalQuote",
                        {
                          defaultValue:
                            "You pay only after you accept a final quote. Sending this request doesn’t charge you.",
                        },
                      )}
                    </p>
                    <p>
                      {localLink(
                        "overview",
                        t("customerWorkspace.reviewYourRequest", {
                          defaultValue: "Review your request",
                        }),
                      )}
                    </p>
                  </section>
                ))}
              {section === "help" && (
                <div className="op-grid">
                  {contract ? (
                    <Cases
                      detail={detail}
                      admin={false}
                      owner={false}
                      changed={reload}
                      visible={visible && !suspended && !refreshing}
                      messagesLink={localLink(
                        "messages",
                        t("customerWorkspace.openMessages", {
                          defaultValue: "Open messages",
                        }),
                      )}
                      notifyUpdates={session.user?.notify_updates ?? false}
                    />
                  ) : (
                    <section className="ui-card">
                      <h2 className="op-card-title">
                        {t("customerWorkspace.help", {
                          defaultValue: "Help",
                        })}
                      </h2>
                      <p className="op-muted">
                        {t("customerWorkspace.askAQuestionChatWithUsAbout", {
                          defaultValue:
                            "Questions about this order? Chat with us.",
                        })}
                      </p>
                      <p>
                        {localLink(
                          "messages",
                          t("customerWorkspace.openMessages", {
                            defaultValue: "Open messages",
                          }),
                        )}
                      </p>
                    </section>
                  )}
                  {contract && (
                    <OrderReviewCard
                      orderID={detail.order.id}
                      state={state}
                      anchored={!settling}
                    />
                  )}
                </div>
              )}
            </fieldset>
          )}
        </RecordShell>
      </div>
    </div>
  );
}
