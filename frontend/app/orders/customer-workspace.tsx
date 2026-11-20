import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { LocalTime } from "../ui/local-time";
import {
  agreedDeliveryClock,
  requestedDelivery,
} from "../catalog/delivery-hours";
import type { Location } from "../portal-router";
import RequestConfirmation from "./request-confirmation";
import { Link, useLocation } from "../portal-router";
import { useState } from "react";
import { z } from "../validation";
import type { Session } from "../identity/api";
import { Action, ErrorNotice } from "../catalog/controls";
import {
  detailSchema,
  quotesSchema,
  orderStatusName,
  type Detail,
} from "./model";
import { useResource } from "./resource";
import { Agreement, Decisions, QuoteHistory, RequestDetails } from "./parts";
import { orderKind } from "./presentation";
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
import { readSection, sectionLocation } from "../ui/record-section";
import { Disclosure } from "../ui/primitives/disclosure";
import { FollowingDisclosure } from "./following-disclosure";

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
                <td>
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
                <td>{formatMoney(current.amount_minor, current.currency)}</td>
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
}: {
  detail: Detail;
  session: Session;
  refreshing: boolean;
  reload: () => void;
  suspended?: boolean;
}) {
  const { t, i18n, locale, formatMoney, formatNumber } = useI18n("orders");
  const detail = detailSchema.parse(input);
  const location: Location<unknown> = useLocation();
  const source = z
    .object({ orderListSearch: z.string().max(2048) })
    .safeParse(location.state);
  const back =
    "/orders" +
    (source.success
      ? "?" + new URLSearchParams(source.data.orderListSearch).toString()
      : "");
  const [copied, setCopied] = useState("");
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
  // An open help request decides the banner's turn, as on the Help tab.
  const caseState = useActiveCaseState(
    detail.order.id,
    paid && !suspended,
    detail.order.version,
  );
  const clarity = orderClarity(
    "customer",
    {
      ...clarityOrder(
        detail,
        explanation(work?.state ?? state, activity.events, { t, locale }),
      ),
      case_state: caseState,
    },
    work,
    null,
    t,
    locale,
  );
  // Until the first read returns, "no booster yet" would be a guess.
  const settling = paid && !account && !shop && !workState.checked;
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
    {
      id: "overview",
      label: t("customerWorkspace.overview", { defaultValue: "Overview" }),
    },
    {
      id: "messages",
      label: t("customerWorkspace.messages", { defaultValue: "Messages" }),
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
      setCopied(
        t("customerWorkspace.referenceCopied", {
          defaultValue: "Reference copied.",
        }),
      );
    } catch {
      setCopied(
        t("customerWorkspace.copyUnavailableSelectTheReferenceAbove", {
          defaultValue: "Copy unavailable. Select the reference above.",
        }),
      );
    }
  }
  return (
    <div className="customer-order-workspace">
      <RecordShell
        id={detail.order.id}
        title={t("customerWorkspace.order", { defaultValue: "Order" })}
        headingLevel={2}
        compactReference
        workspace="My account"
        status={
          <>
            <h3 className="order-game-title">{detail.order.game_name}</h3>
            <span className="status">{orderStatusName(detail.order, t)}</span>
            <span>{orderKind(detail.order.kind, t)}</span>
            <Disclosure
              className="order-full-reference"
              summary={t("customerWorkspace.fullOrderReference", {
                defaultValue: "Full order reference",
              })}
            >
              <code>{detail.order.id}</code>
            </Disclosure>
          </>
        }
        back={{
          to: back,
          label: t("customerWorkspace.orderList", {
            defaultValue: "Order list",
          }),
        }}
        banner={
          // Focus lands here once a payment made on the Payment tab is recorded.
          <div id="order-banner" className="order-banner-focus" tabIndex={-1}>
            {settling ? (
              <p className="order-status-pending" role="status">
                {t("customerWorkspace.checkingThisOrder", {
                  defaultValue: "Checking this order…",
                })}
              </p>
            ) : (
              <OrderStatusBanner
                clarity={bannerClarity}
                viewer="customer"
                orderID={detail.order.id}
                update={latestUpdate(work?.last_change, activity.events, {
                  t,
                  locale,
                })}
                progress={work?.progress}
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
        keepMounted={["overview", "messages", "progress", "delivery", "help"]}
      >
        {(section, visible) => (
          <>
            <fieldset className="order-current-data" disabled={refreshing}>
              <legend className="sr-only">
                {t("customerWorkspace.sectionLabel", {
                  defaultValue: "Order workspace · {{section}}",
                  section:
                    sections.find((item) => item.id === section)?.label ?? "",
                })}
              </legend>
              {section === "overview" && (
                <>
                  <div className="order-toolbar">
                    <p>
                      <Trans
                        i18n={i18n}
                        t={t}
                        i18nKey="customerWorkspace.updated"
                        defaults="Updated <time/>"
                        components={{
                          time: <LocalTime value={detail.order.updated_at} />,
                        }}
                      />
                    </p>
                    <Action disabled={refreshing} onClick={reload}>
                      {refreshing
                        ? t("customerWorkspace.refreshingOrder", {
                            defaultValue: "Refreshing order…",
                          })
                        : t("customerWorkspace.refreshOrder", {
                            defaultValue: "Refresh order",
                          })}
                    </Action>
                    <Action onClick={() => void copyReference()}>
                      {t("customerWorkspace.copyOrderReference", {
                        defaultValue: "Copy order reference",
                      })}
                    </Action>
                    <span role="status">{copied}</span>
                  </div>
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
                  {detail.quote && !contract && (
                    <section
                      id="order-quote"
                      tabIndex={-1}
                      aria-label={t("customerWorkspace.currentQuote", {
                        defaultValue: "Current quote",
                      })}
                      className="catalog-section order-quote"
                    >
                      <h2>
                        {t("customerWorkspace.quoteRevision", {
                          defaultValue: "Current quote · revision {{revision}}",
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
                  )}
                  {!contract && !detail.quote && (
                    <p className="order-estimate">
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
                        defaultValue: "Final pricing follows staff review.",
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
                                  detail.estimate.discount_lock.percent / 100,
                                  {
                                    style: "percent",
                                    maximumFractionDigits: 2,
                                  },
                                ),
                              }}
                              components={{
                                time: (
                                  <LocalTime
                                    value={detail.estimate.discount_lock.until}
                                    style="date"
                                  />
                                ),
                              }}
                            />
                          </>
                        )}
                    </p>
                  )}
                  {contract && (
                    <section
                      className="catalog-section"
                      aria-label={t("customerWorkspace.acceptedPrice", {
                        defaultValue: "Accepted price",
                      })}
                    >
                      <h2>
                        {t("customerWorkspace.acceptedTotal", {
                          defaultValue: "Accepted total",
                        })}
                      </h2>
                      <strong>
                        {formatMoney(
                          contract.data.amount_minor,
                          contract.data.currency,
                        )}
                      </strong>
                      <p>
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
                      {paid && (
                        <div className="order-primary-actions">
                          {localLink(
                            "payment",
                            t("customerWorkspace.viewPayment", {
                              defaultValue: "View payment",
                            }),
                          )}
                          {localLink(
                            account || shop ? "delivery" : "progress",
                            shop
                              ? t("customerWorkspace.reviewShopDelivery", {
                                  defaultValue: "Review shop delivery",
                                })
                              : account
                                ? t("customerWorkspace.reviewAccountDelivery", {
                                    defaultValue: "Review account delivery",
                                  })
                                : t("customerWorkspace.viewProgressSessions", {
                                    defaultValue: "View progress & sessions",
                                  }),
                          )}
                        </div>
                      )}
                      <Disclosure
                        data-order-section="Accepted agreement"
                        summary={t("customerWorkspace.acceptedAgreement", {
                          defaultValue: "Accepted agreement",
                        })}
                      >
                        <section
                          aria-label={t("customerWorkspace.acceptedAgreement", {
                            defaultValue: "Accepted agreement",
                          })}
                        >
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
                      summary={t("customerWorkspace.selectionsReorder", {
                        defaultValue: "Selections & reorder",
                      })}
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
                    summary={t("customerWorkspace.orderActivity", {
                      defaultValue: "Order activity",
                    })}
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
                  <h2>
                    {t("customerWorkspace.progressSessions", {
                      defaultValue: "Progress & sessions",
                    })}
                  </h2>
                  <p>
                    {t(
                      "customerWorkspace.yourBoosterAndPLAYORAPostUpdatesHere",
                      {
                        defaultValue:
                          "Your booster and PLAYORA post updates here. Progress is their estimate, not a live reading from the game.",
                      },
                    )}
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
                      {t("customerWorkspace.progressAfterPayment", {
                        defaultValue:
                          "Progress and scheduling become available after your payment is verified.",
                      })}{" "}
                      {localLink(
                        "payment",
                        t("customerWorkspace.viewPaymentStatus", {
                          defaultValue: "View payment status",
                        }),
                      )}
                    </p>
                  )}
                  {state === "completed" && (
                    <PurchaseReview orderID={detail.order.id} completed />
                  )}
                </>
              )}
              {section === "delivery" && (
                <>
                  {shop && (
                    <h2>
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
                  {state === "completed" && (
                    <PurchaseReview orderID={detail.order.id} completed />
                  )}
                </>
              )}
              {section === "payment" &&
                !suspended &&
                (contract ? (
                  <Checkout detail={detail} admin={false} changed={reload} />
                ) : (
                  <section className="catalog-section">
                    <h2>
                      {t("customerWorkspace.noPaymentDue", {
                        defaultValue: "No payment due",
                      })}
                    </h2>
                    <p>
                      {t(
                        "customerWorkspace.thisRequestNeedsAnAcceptedFinalQuote",
                        {
                          defaultValue:
                            "This request needs an accepted final quote before checkout. Submitting it does not charge you.",
                        },
                      )}
                    </p>
                    {localLink(
                      "overview",
                      t("customerWorkspace.reviewYourRequest", {
                        defaultValue: "Review your request",
                      }),
                    )}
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
                      messagesLink={localLink(
                        "messages",
                        t("customerWorkspace.openMessages", {
                          defaultValue: "Open messages",
                        }),
                      )}
                      notifyUpdates={session.user?.notify_updates ?? false}
                    />
                  ) : (
                    <section className="catalog-section">
                      <h2>
                        {t("customerWorkspace.help", { defaultValue: "Help" })}
                      </h2>
                      <p>
                        {t("customerWorkspace.askAQuestionChatWithUsAbout", {
                          defaultValue:
                            "Ask a question: chat with us about this order.",
                        })}
                      </p>
                      {localLink(
                        "messages",
                        t("customerWorkspace.openMessages", {
                          defaultValue: "Open messages",
                        }),
                      )}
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
  );
}
