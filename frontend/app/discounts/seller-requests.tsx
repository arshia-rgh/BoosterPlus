import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { createTranslator, type Translator } from "../i18n/runtime";
import { createFormatters } from "../i18n/format";
import { signedUSD } from "../wallet/signed";
import type { Locale } from "../i18n/locale";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { sellerConsentText } from "../resale/owned-terms";
import { networkLabel, paymentRoutes } from "../payments/routes";
import { joinSeparators } from "../ui/separators";
import { isAmount } from "../ui/money";
import { OwnedHeaderNote, OwnedPageTitle } from "../ui/page-header";
import { PhoneEditNote } from "../ui/editor-lock";
import { RecordReturn } from "../ui/record-return";
import { useRef, useState } from "react";
import { errorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import { Link, useLocation, useParams } from "../portal-router";
import { DiscountedPrice, percentLabel } from "../ui/price";
import { Button, Skeleton } from "../ui/primitives";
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
import { RegionError } from "../ui/feedback";
import { CardHead, Pill, StaffEmpty } from "../admin/staff-page";
import { Note } from "../ui/note";
import { pillTone } from "../admin/badge-tone";
import type { ListTone } from "../ui/list-rows";
import "./discounts.css";
import "../admin/catalog-pages.css";

const usd = (value: string, locale: Locale = "en") =>
  /^[0-9]{1,12}$/.test(value)
    ? createFormatters(locale).formatMoney(value, "USD")
    : "—";
const hour = 3_600_000;
// Column widths (%) from the AdmDiscounts board (seller requests), 1280 and up.
const requestWidths = [24, 14, 15, 15, 20, 12];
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
      <s className="seller-change-was">{usd(now, locale)}</s>{" "}
      {/* The arrow stays with the proposed price when the cell wraps. */}
      <span className="seller-change-next">
        {/* Mirrored in RTL so it still points from current to proposed. */}
        <span aria-hidden="true" className="seller-change-arrow">
          →
        </span>{" "}
        <span className="ui-visually-hidden">
          {t("sellerRequests.proposed", { defaultValue: "Proposed" })}{" "}
        </span>
        <span className="staff-money">{usd(next, locale)}</span>
      </span>
    </>
  );
}

export function SellerRequestQueue({ after }: { after: string }) {
  const { t, locale } = useI18n("discounts");
  const location = useLocation();
  const resource = useResource(
    `/admin/seller-discounts?state=pending${after ? `&after=${encodeURIComponent(after)}` : ""}`,
    sellerQueueSchema,
  );
  const intro = t("sellerRequests.sellersWithPublishedAccountsCanAskFor", {
    defaultValue:
      "Sellers with published accounts can ask for a discount. Their requests appear here for review.",
  });
  if (resource.error)
    return (
      <RegionError
        error={resource.error}
        message={t("sellerRequests.sellerRequestsDidnTLoadError", {
          defaultValue: "Seller requests didn't load. {{error}}",
          error: errorMessage(resource.error, t, locale),
        })}
        retry={resource.reload}
        busy={resource.loading}
      />
    );
  if (!resource.data)
    return (
      <p className="staff-panel-line" role="status">
        {t("sellerRequests.loadingSellerRequests", {
          defaultValue: "Loading seller requests…",
        })}
      </p>
    );
  const pager = (
    <CursorPagination
      next={resource.data.next}
      label={t("sellerRequests.sellerRequestsPages", {
        defaultValue: "Seller requests pages",
      })}
      nextLabel={t("sellerRequests.moreRequests", {
        defaultValue: "More requests",
      })}
    />
  );
  if (!resource.data.items.length)
    return (
      <>
        <StaffEmpty
          icon="tag"
          level={2}
          title={t("sellerRequests.noSellerRequestsWaiting", {
            defaultValue: "No seller requests waiting",
          })}
        >
          {intro}
        </StaffEmpty>
        {/* A later page that came back empty still offers the way back. */}
        {pager}
      </>
    );
  const heads = [
    t("sellerRequests.listing", { defaultValue: "Listing" }),
    t("sellerRequests.requested", { defaultValue: "Requested" }),
    t("sellerRequests.buyerPrice", { defaultValue: "Buyer price" }),
    t("sellerRequests.sellerPayout", { defaultValue: "Seller payout" }),
    t("sellerRequests.reviewDeadline", { defaultValue: "Review deadline" }),
  ];
  return (
    <>
      <p className="staff-small staff-muted">{intro}</p>
      <div className="staff-table-wrap">
        <table className="staff-t">
          <caption>
            {t("sellerRequests.sellerDiscountRequests", {
              defaultValue: "Seller discount requests",
            })}
          </caption>
          <thead>
            <tr>
              {heads.map((head, index) => (
                <th
                  key={head}
                  scope="col"
                  data-w={requestWidths.at(index)}
                  data-end={index === 2 || index === 3 ? true : undefined}
                >
                  {head}
                </th>
              ))}
              <th scope="col" data-end data-w={requestWidths.at(-1)}>
                {t("sellerRequests.review", { defaultValue: "Review" })}
              </th>
            </tr>
          </thead>
          <tbody>
            {resource.data.items.map((request) => {
              const title =
                request.title ||
                t("sellerRequests.sellerAccount", {
                  defaultValue: "Seller account",
                });
              const to = `/admin/discounts/requests/${encodeURIComponent(request.id)}`;
              const state = { discountSearch: location.search.slice(1) };
              return (
                <tr key={request.id}>
                  <td data-label={heads[0]}>
                    <span className="staff-cell">
                      <Link to={to} state={state}>
                        {title}
                      </Link>
                      <span className="staff-small staff-subtle">
                        {request.game
                          ? t("sellerRequests.gameSellerConsignment", {
                              defaultValue: "{{game}} · Seller consignment",
                              game: request.game,
                            })
                          : t("sellerRequests.sellerConsignment", {
                              defaultValue: "Seller consignment",
                            })}
                      </span>
                    </span>
                  </td>
                  <td data-label={heads[1]} className="staff-num">
                    {t("sellerRequests.percentOff", {
                      defaultValue: "{{percent}} off",
                      percent: percentLabel(request.percent, locale),
                    })}
                  </td>
                  <td data-label={heads[2]} data-end>
                    <Change
                      now={
                        (request.figures.current ?? request.figures.now)
                          .buyer_total_minor
                      }
                      next={request.figures.if_approved.buyer_total_minor}
                    />
                  </td>
                  <td data-label={heads[3]} data-end>
                    <Change
                      now={
                        (request.figures.current ?? request.figures.now)
                          .net_minor
                      }
                      next={request.figures.if_approved.net_minor}
                    />
                  </td>
                  <td data-label={heads[4]}>
                    {request.view === "on_hold" ||
                    request.reservation_state === "reserved" ? (
                      <Pill tone="working">
                        {t("sellerRequests.onHoldBuyerReservation", {
                          defaultValue: "On hold · buyer reservation",
                        })}
                      </Pill>
                    ) : (
                      expiresIn(request.expires_at, undefined, t, locale) && (
                        <Pill tone="action">
                          {expiresIn(request.expires_at, undefined, t, locale)}
                        </Pill>
                      )
                    )}
                  </td>
                  <td data-label="" data-end>
                    <div className="staff-row-buttons">
                      <Link
                        className="btn"
                        data-variant="secondary"
                        data-size="sm"
                        to={to}
                        state={state}
                        aria-label={t("sellerRequests.reviewNamed", {
                          defaultValue: "Review {{title}} request",
                          title,
                        })}
                      >
                        <span className="staff-btn-text">
                          {t("sellerRequests.review", {
                            defaultValue: "Review",
                          })}
                        </span>
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pager}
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
/** A request's subtitle as one message; game and expiry are optional parts. */
function requestSummary(
  t: Translator,
  title: string,
  game: string | undefined,
  sent: string,
  expires: string,
) {
  const values = { title, game, sent, expires };
  if (game && expires)
    return t("sellerRequests.requestSummaryExpires", {
      defaultValue:
        "{{title}} · {{game}} · Sent {{sent}} · Expires {{expires}}",
      ...values,
    });
  if (game)
    return t("sellerRequests.requestSummary", {
      defaultValue: "{{title}} · {{game}} · Sent {{sent}}",
      ...values,
    });
  if (expires)
    return t("sellerRequests.requestSummaryNoGameExpires", {
      defaultValue: "{{title}} · Sent {{sent}} · Expires {{expires}}",
      ...values,
    });
  return t("sellerRequests.requestSummaryNoGame", {
    defaultValue: "{{title}} · Sent {{sent}}",
    ...values,
  });
}
export function difference(
  now: string,
  next: string,
  t: Translator,
  locale: Locale,
) {
  if (!/^[0-9]{1,12}$/.test(now) || !/^[0-9]{1,12}$/.test(next)) return "";
  const delta = BigInt(next) - BigInt(now);
  if (delta === 0n)
    return t("sellerRequests.noChange", { defaultValue: "No change" });
  // Signed like the finance pages: "USD -15.75" right to left (#570, #1050).
  return signedUSD(delta.toString(), locale);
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
      // DESIGN §8.5: the page keeps its title; a danger note with Try again.
      return (
        // staff-page: the notice's buttons and text take the staff sizes, as
        // on the other failed loads (#654).
        <div className="staff-page">
          <section className="record-shell discount-record">
            <header className="record-heading discount-record-heading">
              <OwnedPageTitle className="discount-record-title">
                {t("sellerRequests.sellerDiscountRequest", {
                  defaultValue: "Seller discount request",
                })}
              </OwnedPageTitle>
            </header>
            <OwnedHeaderNote />
            <RegionError
              error={resource.error}
              message={t("sellerRequests.thisRequestDidnTLoad", {
                defaultValue: "This request didn’t load.",
              })}
              retry={resource.reload}
              busy={resource.loading}
            />
            <RecordReturn
              className="ui-button"
              data-variant="secondary"
              to={back}
            >
              {t("sellerRequests.backToSellerRequests", {
                defaultValue: "Back to seller requests",
              })}
            </RecordReturn>
          </section>
        </div>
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
  const heads = [
    t("sellerRequests.amount", { defaultValue: "Amount" }),
    t("sellerRequests.originalAgreement", {
      defaultValue: "Original agreement",
    }),
    ...(showCurrent
      ? [t("sellerRequests.current", { defaultValue: "Current" })]
      : []),
    t("sellerRequests.ifApproved", { defaultValue: "If approved" }),
    ...(!showCurrent
      ? [
          t("sellerRequests.changeFromOriginal", {
            defaultValue: "Change from original",
          }),
        ]
      : []),
  ];
  const [, originalHead, ...restHeads] = heads;
  const currentHead = showCurrent ? restHeads[0] : "";
  const approvedHead = showCurrent ? restHeads[1] : restHeads[0];
  const changeHead = showCurrent ? "" : restHeads[1];
  const payout = ({
    net_amount: value,
    net_minor: minor,
  }: {
    net_amount?: string;
    net_minor: string;
  }) =>
    // A wallet payout is USD: draw it like the USD rows above.
    request.figures.currency === "usd" &&
    request.figures.network === "wallet" ? (
      <span className="staff-money">{usd(minor, locale)}</span>
    ) : value && isAmount(value) ? (
      <span className="staff-money">
        {t("sellerRequests.payoutValue", {
          defaultValue: "{{amount}} {{asset}}",
          amount: formatDecimal(value),
          // The short symbol ("USDT"): the full label sits in the row header.
          asset:
            paymentRoutes.find(
              (route) => route.code === request.figures.currency,
            )?.symbol ?? request.figures.currency.toUpperCase(),
        })}
      </span>
    ) : (
      value || "—"
    );
  const listing: [ListTone, string] =
    request.reservation_state === "reserved"
      ? [
          "action",
          t("sellerRequests.reservedByABuyer", {
            defaultValue: "Reserved by a buyer",
          }),
        ]
      : request.reservation_state === "sold"
        ? ["closed", t("sellerRequests.sold", { defaultValue: "Sold" })]
        : [
            "done",
            t("sellerRequests.publishedNotReserved", {
              defaultValue: "Published · not reserved",
            }),
          ];
  return (
    <section
      className="record-shell discount-record seller-review"
      aria-label={t("sellerRequests.namedRequest", {
        defaultValue: "Seller discount request {{title}}",
        title: request.title ?? "",
      })}
    >
      <header className="record-heading discount-record-heading">
        <div>
          <OwnedPageTitle className="discount-record-title">
            {t("sellerRequests.sellerDiscountRequest", {
              defaultValue: "Seller discount request",
            })}
          </OwnedPageTitle>
          <p className="staff-muted">
            {requestSummary(
              t,
              request.title ||
                t("sellerRequests.sellerAccount", {
                  defaultValue: "Seller account",
                }),
              request.game,
              dateTime(request.created_at, locale),
              open &&
                request.expires_at &&
                request.view !== "on_hold" &&
                request.reservation_state !== "reserved"
                ? dateTime(request.expires_at, locale)
                : "",
            )}
          </p>
        </div>
        <Link
          className="btn"
          data-variant="secondary"
          to={`/admin/accounts/${encodeURIComponent(request.listing_id)}?section=details`}
        >
          {t("sellerRequests.openListing", { defaultValue: "Open listing" })}
        </Link>
      </header>
      <OwnedHeaderNote />
      <p className="staff-lead">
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
          components={{ offer: <strong /> }}
        />
      </p>
      <div className="discount-layout seller-review-layout">
        <div className="staff-section">
          <section className="ui-card" aria-labelledby="seller-changes">
            <CardHead
              id="seller-changes"
              title={t("sellerRequests.priceChange", {
                defaultValue: "Price change",
              })}
              note={t("sellerRequests.originalAgreementAndProposedAmounts", {
                defaultValue: "Original agreement and proposed amounts",
              })}
            />
            <div className="staff-table-wrap">
              <table className="staff-t" data-cards="xl">
                <thead>
                  <tr>
                    {heads.map((head, index) => (
                      <th
                        key={head}
                        scope="col"
                        data-w={index ? "22" : "34"}
                        data-end={index ? "" : undefined}
                      >
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows(now, next, current, t).map(
                    ([label, detail, before, after, live], index) => (
                      <tr key={index}>
                        <td role="rowheader">
                          <span className="staff-cell">
                            <span>{label}</span>
                            {detail && (
                              <span className="staff-small staff-subtle">
                                {detail}
                              </span>
                            )}
                          </span>
                        </td>
                        <td data-label={originalHead} data-end="">
                          <span className="staff-money">
                            {usd(before, locale)}
                          </span>
                        </td>
                        {showCurrent && (
                          <td data-label={currentHead} data-end="">
                            <span className="staff-money">
                              {live ? usd(live, locale) : "—"}
                            </span>
                          </td>
                        )}
                        <td data-label={approvedHead} data-end="">
                          <strong className="staff-money">
                            {usd(after, locale)}
                          </strong>
                        </td>
                        {!showCurrent && (
                          <td data-label={changeHead} data-end="">
                            <span className="staff-num">
                              {difference(before, after, t, locale)}
                            </span>
                          </td>
                        )}
                      </tr>
                    ),
                  )}
                  <tr>
                    <td role="rowheader">
                      <span className="staff-cell">
                        <span>
                          {t("sellerRequests.payoutAmount", {
                            defaultValue: "Payout amount",
                          })}
                        </span>
                        <span className="staff-small staff-subtle">
                          {t("sellerRequests.agreementRate", {
                            defaultValue: "{{asset}} · agreement rate",
                            asset:
                              request.figures.asset_label ??
                              request.figures.currency.toUpperCase(),
                          })}
                        </span>
                      </span>
                    </td>
                    <td data-label={originalHead} data-end="">
                      {payout(now)}
                    </td>
                    {showCurrent && (
                      <td data-label={currentHead} data-end="">
                        {payout(current)}
                      </td>
                    )}
                    <td data-label={approvedHead} data-end="">
                      <strong>{payout(next)}</strong>
                    </td>
                    {!showCurrent && <td data-label="" />}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <section className="ui-card" aria-labelledby="seller-consent">
            <CardHead
              id="seller-consent"
              title={t("sellerRequests.sellerConsent", {
                defaultValue: "Seller consent",
              })}
            />
            <p className="staff-small">
              {t("sellerRequests.agreedAt", {
                defaultValue:
                  "Seller agreed to these figures on {{date}}. The original agreement remains on record.",
                date: dateTime(request.consented_at, locale),
              })}
            </p>
            {consent !== request.figures.consent_text && (
              <p className="staff-small staff-muted">{consent}</p>
            )}
            <p className="staff-small staff-muted" dir="auto">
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
            <p className="staff-small staff-subtle">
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
          </section>
        </div>
        <div className="staff-section">
          <section className="ui-card" aria-labelledby="seller-customers">
            <CardHead
              id="seller-customers"
              title={t("sellerRequests.buyerPreview", {
                defaultValue: "Buyer preview",
              })}
            />
            <dl className="seller-buyer-preview">
              <div>
                <dt className="staff-small staff-subtle">
                  {t("sellerRequests.totalPrice", {
                    defaultValue: "Total price",
                  })}
                </dt>
                <dd>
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
                </dd>
              </div>
            </dl>
            <p className="staff-small staff-subtle">
              {t("sellerRequests.includes5BuyerCommission", {
                defaultValue: "Includes 5% buyer commission",
              })}
            </p>
          </section>
          <section className="ui-card" aria-labelledby="seller-listing">
            <CardHead
              id="seller-listing"
              title={t("sellerRequests.listingStatus", {
                defaultValue: "Listing status",
              })}
            />
            <div>
              <Pill tone={listing[0]}>{listing[1]}</Pill>
            </div>
          </section>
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
            <section className="ui-card" aria-labelledby="seller-closed">
              <CardHead
                id="seller-closed"
                title={t("sellerRequests.decision", {
                  defaultValue: "Decision",
                })}
              >
                <RequestPill request={request} />
              </CardHead>
              <Note>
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
              </Note>
              {request.decision_note && (
                <p className="staff-small">
                  {t("sellerRequests.sellerReason", {
                    defaultValue: "Reason for the seller: “{{reason}}”",
                    reason: `\u2068${request.decision_note}\u2069`,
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
        </div>
      </div>
    </section>
  );
}

function RequestPill({ request }: { request: SellerDiscount }) {
  const { t } = useI18n("discounts");
  const view = requestView(request, t);
  return <Pill tone={pillTone(view.tone)}>{view.label}</Pill>;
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
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<LocalizedText>("");
  const [busy, setBusy] = useState<"" | "approve" | "reject">("");
  const [error, setError] = useState<unknown>(null);
  // A reload that brings the request again clears the old conflict, even at
  // the same version (a 409 for a reserved or ended listing keeps it); a
  // failed reload keeps the alert on screen.
  const [seen, setSeen] = useState(request);
  if (seen !== request) {
    setSeen(request);
    setError(null);
  }
  const lock = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const reserved =
    request.view === "on_hold" || request.reservation_state === "reserved";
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
    <section
      className="ui-card seller-decision"
      aria-labelledby="seller-decision"
    >
      <CardHead
        id="seller-decision"
        title={t("sellerRequests.decision", { defaultValue: "Decision" })}
      >
        <RequestPill request={request} />
      </CardHead>
      <PhoneEditNote />
      {reserved && (
        <Note tone="info">
          <span id="seller-reserved">
            {t("sellerRequests.aBuyerHasReservedThisAccountApproval", {
              defaultValue:
                "A buyer has reserved this account. Approval is available when the reservation ends; its review time is paused.",
            })}
          </span>
        </Note>
      )}
      <p className="staff-small staff-muted">
        {t("sellerRequests.approvalUpdatesTheListingPriceIfIt", {
          defaultValue:
            "Approval updates the listing price. If it sells at this price, the seller’s payout uses the approved figures.",
        })}
      </p>
      <div className="discount-action-row" data-edit-entry>
        <Button
          disabled={reserved || (!!busy && busy !== "approve")}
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
      </div>
      <hr className="seller-rule" />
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
      {!!error &&
        (isConflict(error) ? (
          // Assertive, as main's alert was; a warning Note alone is polite.
          <div role="alert">
            <Note
              tone="warning"
              action={
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  onClick={reload}
                >
                  {t("sellerRequests.reloadRequest", {
                    defaultValue: "Reload request",
                  })}
                </button>
              }
            >
              {t("sellerRequests.thisRequestChangedSinceYouOpenedItIt", {
                defaultValue:
                  "This request changed since you opened it. It may have been reserved, sold or withdrawn.",
              })}
            </Note>
          </div>
        ) : (
          <Note tone="danger">{errorMessage(error, t, locale)}</Note>
        ))}
    </section>
  );
}
