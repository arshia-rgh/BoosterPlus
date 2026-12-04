import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { createTranslator, type Translator } from "../i18n/runtime";
import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { Trans } from "react-i18next";
import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";
import { sellerConsentText } from "../resale/owned-terms";
import { networkLabel } from "../payments/routes";
import { joinSeparators } from "../ui/separators";
import { isAmount } from "../ui/money";
import { OwnedPageTitle } from "../ui/page-header";
import { PhoneEditNote } from "../admin/editor-lock";
import { RecordReturn } from "../ui/record-return";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import { Link, useLocation, useParams } from "../portal-router";
import { DiscountedPrice, percentLabel } from "../ui/price";
import { Button, Skeleton, StatusBadge, TableRegion } from "../ui/primitives";
import { CursorPagination } from "../ui/list-navigation";
import {
  dateTime,
  decideSellerDiscount,
  isConflict,
  sellerDiscountSchema,
  sellerQueueSchema,
  shortDate,
  type Figures,
  type SellerDiscount,
} from "./admin-model";
import { invalidateRequestCount } from "./request-count";
import { Disclosure } from "../ui/primitives/disclosure";
import "./discounts.css";

const usd = (value: string, locale: Locale = "en") =>
  /^[0-9]{1,12}$/.test(value)
    ? createFormatters(locale).formatMoney(value, "USD")
    : "—";
const hour = 3_600_000;
function expiresIn(
  value: string | undefined,
  now = Date.now(),
  t: Translator = createTranslator("en", undefined, "discounts"),
  locale: Locale = "en",
) {
  if (!value) return "";
  const left = new Date(value).getTime() - now;
  if (Number.isNaN(left)) return "";
  if (left <= 0)
    return t("sellerRequests.expired", { defaultValue: "Expired" });
  const hours = Math.ceil(left / hour);
  return hours <= 1
    ? t("sellerRequests.expiresHour", {
        defaultValue: "Expires within an hour",
      })
    : t("sellerRequests.expiresHours", {
        count: hours,
        countLabel: createFormatters(locale).formatNumber(hours),
        defaultValue_one: "Expires in {{countLabel}} h",
        defaultValue_other: "Expires in {{countLabel}} h",
      });
}
export function requestView(
  request: SellerDiscount,
  t: Translator = createTranslator("en", undefined, "discounts"),
): {
  label: string;
  tone: "neutral" | "positive" | "warning" | "danger" | "info";
} {
  switch (request.view) {
    case "pending":
      return {
        label: t("sellerRequests.waitingForReview", {
          defaultValue: "Waiting for review",
        }),
        tone: "warning",
      };
    case "on_hold":
      return {
        label: t("sellerRequests.onHold", { defaultValue: "On hold" }),
        tone: "info",
      };
    case "approved":
    case "live":
      return {
        label: t("sellerRequests.approvedState", { defaultValue: "Approved" }),
        tone: "positive",
      };
    case "rejected":
      return {
        label: t("sellerRequests.notApproved", {
          defaultValue: "Not approved",
        }),
        tone: "danger",
      };
    case "withdrawn":
      return {
        label: t("sellerRequests.withdrawn", { defaultValue: "Withdrawn" }),
        tone: "neutral",
      };
    case "removed":
      return {
        label: t("sellerRequests.removedByTheSeller", {
          defaultValue: "Removed by the seller",
        }),
        tone: "neutral",
      };
    case "ended":
      return {
        label: t("sellerRequests.ended", { defaultValue: "Ended" }),
        tone: "neutral",
      };
    case "expired":
      return {
        label: t("sellerRequests.expired", { defaultValue: "Expired" }),
        tone: "neutral",
      };
    default:
      return {
        label: t("sellerRequests.closed", { defaultValue: "Closed" }),
        tone: "neutral",
      };
  }
}
function Change({ now, next }: { now: string; next: string }) {
  const { t, locale } = useI18n("discounts");
  return (
    <>
      <span className="ui-visually-hidden">
        {t("sellerRequests.current", { defaultValue: "Current" })}
      </span>{" "}
      <span className="account-money">{usd(now, locale)}</span>
      <span aria-hidden="true"> → </span>
      <span className="ui-visually-hidden">
        {" "}
        {t("sellerRequests.proposed", { defaultValue: "Proposed" })}
      </span>{" "}
      <span className="account-money">{usd(next, locale)}</span>
    </>
  );
}

/** Seller requests tab: oldest first, each row with a named Review link. */
export function SellerRequestQueue({ after }: { after: string }) {
  const { t, locale } = useI18n("discounts");
  const location = useLocation();
  const resource = useResource(
    `/admin/seller-discounts?state=pending${after ? `&after=${encodeURIComponent(after)}` : ""}`,
    sellerQueueSchema,
  );
  if (resource.error)
    return (
      <div className="discount-callout" data-tone="danger" role="alert">
        <strong>
          {t("sellerRequests.sellerRequestsDidnTLoad", {
            defaultValue: "Seller requests didn't load.",
          })}
        </strong>
        {errorMessage(resource.error, t, locale)}{" "}
        <Button variant="text" onClick={resource.reload}>
          {t("sellerRequests.tryAgain", { defaultValue: "Try again" })}
        </Button>
      </div>
    );
  if (!resource.data)
    return (
      <Skeleton
        label={t("sellerRequests.loadingSellerRequests", {
          defaultValue: "Loading seller requests…",
        })}
        lines={3}
      />
    );
  if (!resource.data.items.length)
    return (
      <div className="discount-empty">
        <h2>
          {t("sellerRequests.noSellerRequestsWaiting", {
            defaultValue: "No seller requests waiting",
          })}
        </h2>
        <p>
          {t("sellerRequests.sellersWithPublishedAccountsCanAskFor", {
            defaultValue:
              "Sellers with published accounts can ask for a discount. Their requests appear here for review.",
          })}
        </p>
      </div>
    );
  return (
    <>
      <TableRegion
        label={t("sellerRequests.sellerDiscountRequests", {
          defaultValue: "Seller discount requests",
        })}
        className="discount-table-region"
      >
        <table className="discount-table discount-requests">
          <thead>
            <tr>
              <th scope="col">
                {t("sellerRequests.listing", { defaultValue: "Listing" })}
              </th>
              <th scope="col">
                {t("sellerRequests.requested", { defaultValue: "Requested" })}
              </th>
              <th scope="col">
                {t("sellerRequests.buyerPrice", {
                  defaultValue: "Buyer price",
                })}
              </th>
              <th scope="col">
                {t("sellerRequests.sellerPayout", {
                  defaultValue: "Seller payout",
                })}
              </th>
              <th scope="col">
                {t("sellerRequests.reviewDeadline", {
                  defaultValue: "Review deadline",
                })}
              </th>
              <th scope="col">
                <span className="ui-visually-hidden">
                  {t("sellerRequests.review", { defaultValue: "Review" })}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {resource.data.items.map((request) => (
              <tr key={request.id}>
                <td
                  data-label={t("table.listing", { defaultValue: "Listing" })}
                >
                  <strong>
                    {request.title ||
                      t("sellerRequests.sellerAccount", {
                        defaultValue: "Seller account",
                      })}
                  </strong>
                  <small>
                    {[
                      request.game,
                      t("sellerRequests.sellerConsignment", {
                        defaultValue: "Seller consignment",
                      }),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </td>
                <td
                  data-label={t("table.requested", {
                    defaultValue: "Requested",
                  })}
                  className="discount-percent"
                >
                  {percentLabel(request.percent, locale)}
                </td>
                <td
                  data-label={t("table.buyerPrice", {
                    defaultValue: "Buyer price",
                  })}
                >
                  <Change
                    now={
                      (request.figures.current ?? request.figures.now)
                        .buyer_total_minor
                    }
                    next={request.figures.if_approved.buyer_total_minor}
                  />
                </td>
                <td
                  data-label={t("table.sellerPayout", {
                    defaultValue: "Seller payout",
                  })}
                >
                  <Change
                    now={
                      (request.figures.current ?? request.figures.now).net_minor
                    }
                    next={request.figures.if_approved.net_minor}
                  />
                </td>
                <td
                  data-label={t("table.reviewDeadline", {
                    defaultValue: "Review deadline",
                  })}
                >
                  {request.view === "on_hold" ||
                  request.reservation_state === "reserved" ? (
                    <small>
                      <StatusBadge tone="info">
                        {t("sellerRequests.onHoldBuyerReservation", {
                          defaultValue: "On hold · buyer reservation",
                        })}
                      </StatusBadge>
                    </small>
                  ) : (
                    <small>
                      {expiresIn(request.expires_at, undefined, t, locale)}
                    </small>
                  )}
                </td>
                <td className="discount-open">
                  <Link
                    to={`/admin/discounts/requests/${encodeURIComponent(request.id)}`}
                    state={{ discountSearch: location.search.slice(1) }}
                    aria-label={t("sellerRequests.reviewNamed", {
                      defaultValue: "Review {{title}} request",
                      title:
                        request.title ||
                        t("sellerRequests.sellerAccount", {
                          defaultValue: "Seller account",
                        }),
                    })}
                  >
                    {t("sellerRequests.review", { defaultValue: "Review" })}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
      <CursorPagination
        next={resource.data.next}
        label={t("sellerRequests.sellerRequestsPages", {
          defaultValue: "Seller requests pages",
        })}
        nextLabel={t("sellerRequests.moreRequests", {
          defaultValue: "More requests",
        })}
      />
    </>
  );
}

function rows(
  now: Figures,
  next: Figures,
  current: Figures | undefined,
  t: Translator,
) {
  const list: [string, string, string, string, string | undefined][] = [
    [
      t("sellerRequests.buyerPays", { defaultValue: "Buyer pays" }),
      t("sellerRequests.listingPrice5BuyerCommission", {
        defaultValue: "Listing price + 5% buyer commission",
      }),
      now.buyer_total_minor,
      next.buyer_total_minor,
      current?.buyer_total_minor,
    ],
    [
      t("sellerRequests.listingPrice", { defaultValue: "Listing price" }),
      "",
      now.base_minor,
      next.base_minor,
      current?.base_minor,
    ],
    [
      t("sellerRequests.sellerCommission", {
        defaultValue: "Seller commission",
      }),
      t("sellerRequests.10OfListingPrice", {
        defaultValue: "10% of listing price",
      }),
      now.seller_fee_minor,
      next.seller_fee_minor,
      current?.seller_fee_minor,
    ],
    [
      t("sellerRequests.sellerPayout", { defaultValue: "Seller payout" }),
      t("sellerRequests.after10SellerCommission", {
        defaultValue: "After 10% seller commission",
      }),
      now.net_minor,
      next.net_minor,
      current?.net_minor,
    ],
  ];
  if (now.commission_minor && next.commission_minor)
    list.push([
      t("sellerRequests.pLAYORACommission", {
        defaultValue: "PLAYORA commission",
      }),
      t("sellerRequests.10Seller5Buyer", {
        defaultValue: "10% seller + 5% buyer",
      }),
      now.commission_minor,
      next.commission_minor,
      current?.commission_minor,
    ]);
  return list;
}
function difference(now: string, next: string, t: Translator, locale: Locale) {
  if (!/^[0-9]{1,12}$/.test(now) || !/^[0-9]{1,12}$/.test(next)) return "";
  const delta = BigInt(next) - BigInt(now);
  if (delta === 0n)
    return t("sellerRequests.noChange", { defaultValue: "No change" });
  const size = createFormatters(locale).formatMoney(
    (delta < 0n ? -delta : delta).toString(),
    "USD",
  );
  return delta < 0n ? `−${size}` : `+${size}`;
}

export function SellerRequestReview() {
  const { t, i18n, locale, formatDecimal } = useI18n("discounts");
  const { id = "" } = useParams();
  const resource = useResource(
    `/admin/seller-discounts/${encodeURIComponent(id)}`,
    sellerDiscountSchema,
  );
  const [request, setRequest] = useState<SellerDiscount | null>(null);
  const [source, setSource] = useState<SellerDiscount | null>(null);
  const [message, setMessage] = useState<LocalizedText>("");
  if (resource.data && source !== resource.data) {
    setSource(resource.data);
    setRequest(resource.data);
  }
  const location = useLocation();
  const state: unknown = location.state;
  const back = `/admin/discounts?${
    typeof state === "object" &&
    state !== null &&
    "discountSearch" in state &&
    typeof state.discountSearch === "string" &&
    state.discountSearch.includes("tab=requests")
      ? new URLSearchParams(state.discountSearch).toString()
      : "tab=requests"
  }`;
  if (!request) {
    if (resource.error)
      return (
        <section className="discount-panel" role="alert">
          <h2>
            {t("sellerRequests.thisRequestDidnTLoad", {
              defaultValue: "This request didn’t load.",
            })}
          </h2>
          <p>{errorMessage(resource.error, t, locale)}</p>
          <div className="discount-action-row">
            <Button onClick={resource.reload}>
              {t("sellerRequests.tryAgain", { defaultValue: "Try again" })}
            </Button>
            <RecordReturn
              className="ui-button"
              data-variant="secondary"
              to={back}
            >
              {t("sellerRequests.backToSellerRequests", {
                defaultValue: "Back to seller requests",
              })}
            </RecordReturn>
          </div>
        </section>
      );
    return (
      <Skeleton
        label={t("sellerRequests.loadingSellerRequest", {
          defaultValue: "Loading seller request…",
        })}
        lines={5}
      />
    );
  }
  const view = requestView(request, t);
  const consent = sellerConsentText(request.figures, t, locale);
  const { now, if_approved: next } = request.figures;
  const current = request.figures.current;
  const showCurrent =
    !!current &&
    (current.buyer_total_minor !== now.buyer_total_minor ||
      current.net_minor !== now.net_minor);
  const open = request.view === "pending" || request.view === "on_hold";
  const saving =
    /^[0-9]{1,12}$/.test(now.buyer_total_minor) &&
    /^[0-9]{1,12}$/.test(next.buyer_total_minor)
      ? BigInt(now.buyer_total_minor) - BigInt(next.buyer_total_minor)
      : 0n;
  return (
    <section
      className="record-shell discount-record seller-review"
      aria-label={t("sellerRequests.namedRequest", {
        defaultValue: "Seller discount request {{title}}",
        title: request.title ?? "",
      })}
    >
      <header className="record-heading discount-record-heading">
        <RecordReturn className="context-back" to={back}>
          <Icon name="arrow-left" directional />{" "}
          {t("sellerRequests.sellerRequests", {
            defaultValue: "Seller requests",
          })}
        </RecordReturn>
        <p className="eyebrow">
          {t("sellerRequests.sellerDiscountRequest", {
            defaultValue: "Seller discount request",
          })}
        </p>
        <OwnedPageTitle className="discount-record-title">
          {request.title ||
            t("sellerRequests.sellerAccount", {
              defaultValue: "Seller account",
            })}
        </OwnedPageTitle>
        <div className="discount-badges">
          <StatusBadge tone={view.tone}>{view.label}</StatusBadge>
          <span>
            {[
              request.game,
              t("sellerRequests.sentAt", {
                defaultValue: "Sent {{date}}",
                date: dateTime(request.created_at, locale),
              }),
              open &&
              request.expires_at &&
              request.view !== "on_hold" &&
              request.reservation_state !== "reserved"
                ? t("sellerRequests.expiresAt", {
                    defaultValue: "Expires {{date}}",
                    date: dateTime(request.expires_at, locale),
                  })
                : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        <Link
          className="ui-button"
          data-variant="secondary"
          to={`/admin/accounts/${encodeURIComponent(request.listing_id)}?section=details`}
        >
          {t("sellerRequests.openListing", { defaultValue: "Open listing" })}
        </Link>
      </header>
      <div className="seller-review-grid">
        <section className="discount-panel" aria-labelledby="seller-changes">
          <h2 id="seller-changes">
            {t("sellerRequests.priceChange", { defaultValue: "Price change" })}
          </h2>
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey={
                request.ends_at
                  ? "sellerRequests.proposalUntil"
                  : "sellerRequests.proposalSold"
              }
              defaults={
                request.ends_at
                  ? "The seller asked for <offer>{{percent}} off</offer> their original price, until {{date}}."
                  : "The seller asked for <offer>{{percent}} off</offer> their original price, until it sells."
              }
              values={{
                percent: percentLabel(request.percent, locale),
                date: request.ends_at ? shortDate(request.ends_at, locale) : "",
              }}
              components={{ offer: <strong className="discount-percent" /> }}
            />
          </p>
          <TableRegion
            label={t("sellerRequests.originalAgreementAndProposedAmounts", {
              defaultValue: "Original agreement and proposed amounts",
            })}
            className="discount-table-region"
          >
            <table
              className="discount-table seller-figures"
              data-current={showCurrent || undefined}
            >
              <thead>
                <tr>
                  <th scope="col">
                    {t("sellerRequests.amount", { defaultValue: "Amount" })}
                  </th>
                  <th scope="col">
                    {t("sellerRequests.originalAgreement", {
                      defaultValue: "Original agreement",
                    })}
                  </th>
                  {showCurrent && (
                    <th scope="col">
                      {t("sellerRequests.current", { defaultValue: "Current" })}
                    </th>
                  )}
                  <th scope="col">
                    {t("sellerRequests.ifApproved", {
                      defaultValue: "If approved",
                    })}
                  </th>
                  {!showCurrent && (
                    <th scope="col" className="seller-change">
                      {t("sellerRequests.changeFromOriginal", {
                        defaultValue: "Change from original",
                      })}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows(now, next, current, t).map(
                  ([label, detail, before, after, live], index) => (
                    <tr key={index}>
                      <th scope="row">
                        {label}
                        {detail && <small>{detail}</small>}
                      </th>
                      <td
                        data-label={t("table.originalAgreement", {
                          defaultValue: "Original agreement",
                        })}
                      >
                        <span className="account-money">
                          {usd(before, locale)}
                        </span>
                      </td>
                      {showCurrent && (
                        <td
                          data-label={t("table.current", {
                            defaultValue: "Current",
                          })}
                        >
                          <span className="account-money">
                            {live ? usd(live, locale) : "—"}
                          </span>
                        </td>
                      )}
                      <td
                        data-label={t("table.ifApproved", {
                          defaultValue: "If approved",
                        })}
                      >
                        <strong className="account-money">
                          {usd(after, locale)}
                        </strong>
                      </td>
                      {!showCurrent && (
                        <td
                          data-label={t("table.changeFromOriginal", {
                            defaultValue: "Change from original",
                          })}
                          className="seller-change"
                        >
                          <span className="account-money">
                            {difference(before, after, t, locale)}
                          </span>
                        </td>
                      )}
                    </tr>
                  ),
                )}
                <tr>
                  <th scope="row">
                    {t("sellerRequests.payoutAmount", {
                      defaultValue: "Payout amount",
                    })}
                    <small>
                      {t("sellerRequests.agreementRate", {
                        defaultValue: "{{asset}} · agreement rate",
                        asset:
                          request.figures.asset_label ??
                          request.figures.currency.toUpperCase(),
                      })}
                    </small>
                  </th>
                  <td
                    data-label={t("table.originalAgreement", {
                      defaultValue: "Original agreement",
                    })}
                  >
                    <span
                      className={
                        isAmount(now.net_amount) ? "account-money" : undefined
                      }
                    >
                      {isAmount(now.net_amount)
                        ? formatDecimal(now.net_amount)
                        : now.net_amount}
                    </span>
                  </td>
                  {showCurrent && (
                    <td
                      data-label={t("table.current", {
                        defaultValue: "Current",
                      })}
                    >
                      <span
                        className={
                          isAmount(current.net_amount)
                            ? "account-money"
                            : undefined
                        }
                      >
                        {isAmount(current.net_amount)
                          ? formatDecimal(current.net_amount)
                          : current.net_amount}
                      </span>
                    </td>
                  )}
                  <td
                    data-label={t("table.ifApproved", {
                      defaultValue: "If approved",
                    })}
                  >
                    <strong
                      className={
                        isAmount(next.net_amount) ? "account-money" : undefined
                      }
                    >
                      {isAmount(next.net_amount)
                        ? formatDecimal(next.net_amount)
                        : next.net_amount}
                    </strong>
                  </td>
                  {!showCurrent && <td className="seller-change" />}
                </tr>
              </tbody>
            </table>
          </TableRegion>
          <p className="discount-hint">
            {t("sellerRequests.agreedAt", {
              defaultValue:
                "Seller agreed to these figures on {{date}}. The original agreement remains on record.",
              date: dateTime(request.consented_at, locale),
            })}
          </p>
          <Disclosure
            className="discount-disclosure"
            summary={t("sellerRequests.sellerConsent", {
              defaultValue: "Seller consent",
            })}
          >
            <div className="discount-disclosure-body">
              {consent !== request.figures.consent_text && <p>{consent}</p>}
              <p dir="auto">
                {consent !== request.figures.consent_text && (
                  <>
                    <span>
                      {t("seller-buyer-terms:original", {
                        defaultValue: "Original wording",
                      })}
                    </span>
                    <br />
                  </>
                )}
                <bdi dir="auto">{request.figures.consent_text}</bdi>
              </p>
              <p className="discount-hint">
                {joinSeparators(
                  t("sellerRequests.acceptedAt", {
                    defaultValue:
                      "Accepted {{date}}. Payout asset: {{asset}} · network {{network}}.",
                    date: dateTime(request.consented_at, locale),
                    asset:
                      request.figures.asset_label ??
                      request.figures.currency.toUpperCase(),
                    network: networkLabel(request.figures.network),
                  }),
                )}
              </p>
            </div>
          </Disclosure>
        </section>
        <aside className="discount-panel" aria-labelledby="seller-customers">
          <h2 id="seller-customers">
            {t("sellerRequests.buyerPreview", {
              defaultValue: "Buyer preview",
            })}
          </h2>
          <div className="seller-customer-card">
            <strong>
              {request.title ||
                t("sellerRequests.sellerAccount", {
                  defaultValue: "Seller account",
                })}
            </strong>
            <span className="discount-hint">
              {t("sellerRequests.totalPrice", { defaultValue: "Total price" })}
            </span>
            <DiscountedPrice
              size="card"
              tone="champagne"
              price={{
                currency: "USD",
                amount_minor: next.buyer_total_minor,
                ...(saving > 0n
                  ? {
                      original_minor: now.buyer_total_minor,
                      discount: {
                        percent_off: request.figures.percent_off,
                        amount_off_minor: saving.toString(),
                        token: "",
                      },
                    }
                  : {}),
              }}
            />
            <span className="discount-hint">
              {t("sellerRequests.includes5BuyerCommission", {
                defaultValue: "Includes 5% buyer commission",
              })}
            </span>
          </div>
          <dl className="seller-facts">
            <div>
              <dt>
                {t("sellerRequests.listingStatus", {
                  defaultValue: "Listing status",
                })}
              </dt>
              <dd>
                {request.reservation_state === "reserved"
                  ? t("sellerRequests.reservedByABuyer", {
                      defaultValue: "Reserved by a buyer",
                    })
                  : request.reservation_state === "sold"
                    ? t("sellerRequests.sold", { defaultValue: "Sold" })
                    : t("sellerRequests.publishedNotReserved", {
                        defaultValue: "Published · not reserved",
                      })}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
      {open ? (
        <Decision
          request={request}
          decided={(next, text) => {
            setRequest(next);
            setMessage(text);
          }}
          reload={resource.reload}
        />
      ) : (
        <section className="discount-panel" aria-labelledby="seller-closed">
          <h2 id="seller-closed">
            {t("sellerRequests.decision", { defaultValue: "Decision" })}
          </h2>
          <p>
            {request.view === "rejected"
              ? t(
                  request.decided_at
                    ? "sellerRequests.rejectedAt"
                    : "sellerRequests.rejected",
                  {
                    defaultValue: request.decided_at
                      ? "Not approved on {{date}}."
                      : "Not approved.",
                    date: request.decided_at
                      ? dateTime(request.decided_at, locale)
                      : "",
                  },
                )
              : request.view === "approved" || request.view === "live"
                ? t(
                    request.decided_at
                      ? "sellerRequests.approvedAt"
                      : "sellerRequests.approved",
                    {
                      defaultValue: request.decided_at
                        ? "Approved on {{date}}. The seller payout follows the discounted sale when it settles."
                        : "Approved. The seller payout follows the discounted sale when it settles.",
                      date: request.decided_at
                        ? dateTime(request.decided_at, locale)
                        : "",
                    },
                  )
                : t("sellerRequests.thisRequestIsClosedNoActionIsNeeded", {
                    defaultValue:
                      "This request is closed. No action is needed.",
                  })}
          </p>
          {request.decision_note && (
            <p>
              {t("sellerRequests.sellerReason", {
                defaultValue: "Reason for the seller: “{{reason}}”",
                reason: request.decision_note,
              })}
            </p>
          )}
        </section>
      )}
      <p
        role="status"
        className="discount-message"
        data-empty={!message || undefined}
      >
        {resolveLocalizedText(message, t, locale)}
      </p>
    </section>
  );
}

function Decision({
  request,
  decided,
  reload,
}: {
  request: SellerDiscount;
  decided: (request: SellerDiscount, message: LocalizedText) => void;
  reload: () => void;
}) {
  const { t, locale } = useI18n("discounts");
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<LocalizedText>("");
  const [busy, setBusy] = useState<"" | "approve" | "reject">("");
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const reserved =
    request.view === "on_hold" || request.reservation_state === "reserved";
  useEffect(() => {
    if (rejecting) field.current?.focus();
  }, [rejecting]);
  async function decide(action: "approve" | "reject") {
    if (lock.current) return;
    const trimmed = note.trim();
    if (action === "reject" && (trimmed.length < 10 || trimmed.length > 300)) {
      setNoteError(
        trimmed.length > 300
          ? localizedText("discounts:sellerRequests.use300CharactersOrFewer", {
              defaultValue: "Use 300 characters or fewer.",
            })
          : localizedText("discounts:sellerRequests.addAReasonForTheSeller", {
              defaultValue: "Add a reason for the seller.",
            }),
      );
      field.current?.focus();
      return;
    }
    lock.current = true;
    setBusy(action);
    setError(null);
    try {
      const next = await decideSellerDiscount(request.id, action, {
        version: request.version,
        note: action === "reject" ? trimmed : "",
      });
      invalidateRequestCount();
      decided(
        next,
        action === "approve"
          ? localizedText(
              "discounts:sellerRequests.discountApprovedTheListingPriceIsUpdated",
              {
                defaultValue:
                  "Discount approved. The listing price is updated.",
              },
            )
          : localizedText(
              "discounts:sellerRequests.requestRejectedTheSellerSeesYourReason",
              {
                defaultValue: "Request rejected. The seller sees your reason.",
              },
            ),
      );
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy("");
    }
  }
  return (
    <section className="discount-panel" aria-labelledby="seller-decision">
      <h2 id="seller-decision">
        {t("sellerRequests.decision", { defaultValue: "Decision" })}
      </h2>
      <PhoneEditNote />
      <div className="discount-action-row" data-edit-entry>
        <Button
          disabled={reserved || !!busy}
          busy={busy === "approve"}
          busyLabel={t("sellerRequests.approving", {
            defaultValue: "Approving…",
          })}
          aria-describedby={reserved ? "seller-reserved" : undefined}
          onClick={() => {
            void decide("approve");
          }}
        >
          {t("sellerRequests.approveDiscount", {
            defaultValue: "Approve discount",
          })}
        </Button>
        <Button
          variant="secondary"
          aria-expanded={rejecting}
          disabled={!!busy}
          onClick={() => {
            setRejecting((value) => !value);
          }}
        >
          {t("sellerRequests.reject", { defaultValue: "Reject" })}
        </Button>
      </div>
      {reserved && (
        <p
          id="seller-reserved"
          className="discount-callout"
          data-tone="warning"
        >
          {t("sellerRequests.aBuyerHasReservedThisAccountApproval", {
            defaultValue:
              "A buyer has reserved this account. Approval is available when the reservation ends; its review time is paused.",
          })}
        </p>
      )}
      {rejecting && (
        <div className="seller-reject" data-edit-entry>
          <div className="ui-field">
            <label htmlFor="seller-reason">
              {t("sellerRequests.reasonForTheSeller", {
                defaultValue: "Reason for the seller",
              })}
            </label>
            <textarea
              ref={field}
              dir="auto"
              id="seller-reason"
              value={note}
              maxLength={300}
              rows={4}
              aria-invalid={noteError ? true : undefined}
              aria-describedby={`seller-reason-help${noteError ? " seller-reason-error" : ""}`}
              onChange={(event) => {
                setNote(event.target.value);
                setNoteError("");
              }}
            />
            {noteError && (
              <p className="field-error" id="seller-reason-error">
                {resolveLocalizedText(noteError, t, locale)}
              </p>
            )}
            <p className="ui-field-help" id="seller-reason-help">
              {t("sellerRequests.shownToTheSeller10300Characters", {
                defaultValue: "Shown to the seller. 10–300 characters.",
              })}
            </p>
          </div>
          <Button
            variant="destructive"
            busy={busy === "reject"}
            busyLabel={t("sellerRequests.rejecting", {
              defaultValue: "Rejecting…",
            })}
            disabled={!!busy && busy !== "reject"}
            onClick={() => {
              void decide("reject");
            }}
          >
            {t("sellerRequests.rejectRequest", {
              defaultValue: "Reject request",
            })}
          </Button>
        </div>
      )}
      <p className="discount-hint">
        {t("sellerRequests.approvalUpdatesTheListingPriceIfIt", {
          defaultValue:
            "Approval updates the listing price. If it sells at this price, the seller’s payout uses the approved figures.",
        })}
      </p>
      {!!error && (
        <div role="alert" className="discount-inline-error">
          <p>
            {isConflict(error)
              ? t("sellerRequests.thisRequestChangedSinceYouOpenedItIt", {
                  defaultValue:
                    "This request changed since you opened it. It may have been reserved, sold or withdrawn.",
                })
              : errorMessage(error, t, locale)}
          </p>
          {isConflict(error) && (
            <Button variant="secondary" onClick={reload}>
              {t("sellerRequests.reloadRequest", {
                defaultValue: "Reload request",
              })}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
