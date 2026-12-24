import type { Locale } from "../i18n/locale";
import type { Translator } from "../i18n/runtime";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { Anchor, useLocation } from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { APIError, errorMessage, post } from "../identity/api";
import type { Detail } from "../orders/model";
import { useResource } from "../orders/resource";
import { ClarityLink } from "../orders/clarity-link";
import { shortDateTime } from "../orders/order-clarity-shared";
import { consentIssue } from "../orders/consent-issue";
import { ActionFields } from "../ui/action-fields";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { Icon } from "../ui/icon";
import { DiscountedPrice, type PriceView } from "../ui/price";
import { priceLineLabels } from "../ui/price-line-label";
import { PriceLineText } from "../ui/price-line-text";
import { Skeleton } from "../ui/primitives";
import { useRecoverFocus } from "../ui/recover-focus";
import { Note } from "../ui/note";
import {
  balanceSchema,
  refreshWallet,
  usd,
  walletFundingSchema,
} from "../wallet/model";
import {
  attemptSchema,
  historySchema,
  getRemedyLabels,
  remedyText,
  type Policy,
} from "./model";
import type { z } from "../validation";
import { transfersSchema } from "./cases-model";
import { useOnScreenKeyboard } from "../experience/on-screen-keyboard";
import { CustomerRefunds } from "./refund-rows";
import { receiptPaid } from "./receipt-state";
import "./workspace.css";
import "./checkout.css";

type Attempt = z.infer<typeof attemptSchema>;
type Receipt = z.infer<typeof historySchema>["receipts"][number];

/** The complete payment policy text: lead, policy and its remedies. */
function PaymentTermsText({
  policy,
  lead,
}: {
  policy: Policy;
  lead?: string | undefined;
}) {
  const { t } = useI18n("payments");
  return (
    <>
      {lead && <p>{lead}</p>}
      <p>
        <strong>{policy.label}</strong>
      </p>
      <p className="payment-policy">{policy.text}</p>
      {policy.remedies && (
        <>
          <dl>
            {getRemedyLabels(t).map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{policy.remedies && remedyText(policy.remedies, key)}</dd>
              </div>
            ))}
          </dl>
          <p>
            {t("checkout.disputeWindowHoursAppealWindowHoursMaximum", {
              defaultValue:
                "Dispute window: {{disputeHours, number}} hours. Appeal window: {{appealHours, number}} hours. Maximum appeals: {{maxAppeals, number}}.",
              disputeHours: policy.remedies.dispute_hours,
              appealHours: policy.remedies.appeal_hours,
              maxAppeals: policy.remedies.max_appeals,
            })}
          </p>
        </>
      )}
    </>
  );
}

/**
 * Payment terms shown for reading or as a record, not being accepted here, in
 * one closed disclosure (§6.5). Terms being accepted go in the ConsentCheckbox.
 */
function PaymentTerms({ policy, lead }: { policy: Policy; lead?: string }) {
  const { t } = useI18n("payments");
  return (
    <Disclosure
      className="payment-policy-disclosure"
      summary={t("checkout.paymentTerms", { defaultValue: "Payment terms" })}
    >
      <div className="payment-policy-disclosure-body">
        <PaymentTermsText policy={policy} lead={lead} />
      </div>
    </Disclosure>
  );
}

/** "USD 20.00 cash and USD 5.00 credit", dropping a zero credit part. */
export function cashAndCredit(
  cash: string,
  credit: string,
  t?: Translator,
  locale: Locale = "en",
) {
  return BigInt(credit) > 0n
    ? t
      ? t("payments:checkout.cashAndCredit", {
          defaultValue: "{{cash}} cash and {{credit}} credit",
          cash: usd(cash, locale),
          credit: usd(credit, locale),
        })
      : `${usd(cash, locale)} cash and ${usd(credit, locale)} credit`
    : t
      ? t("payments:checkout.cashOnly", {
          defaultValue: "{{cash}} cash",
          cash: usd(cash, locale),
        })
      : `${usd(cash, locale)} cash`;
}

/** The customer's refunds, shown on the Payment tab only when any exist. */
function PaymentRefunds({ detail }: { detail: Detail }) {
  const { t } = useI18n("payments");
  const resource = useResource(
    `/orders/${detail.order.id}/refunds`,
    transfersSchema,
  );
  const reload = resource.reload;
  // The first read happens on mount; a later order change may bring a refund.
  const seen = useRef(detail.order.version);
  useEffect(() => {
    if (seen.current === detail.order.version) return;
    seen.current = detail.order.version;
    reload();
  }, [detail.order.version, reload]);
  if (resource.error && !resource.data)
    return (
      <div className="order-pay-state">
        <ErrorNotice
          error={resource.error}
          message={t("checkout.weCouldnTCheckForRefunds", {
            defaultValue: "We couldn't check for refunds.",
          })}
        />
        <Action variant="secondary" onClick={reload}>
          {t("checkout.tryAgain", { defaultValue: "Try again" })}
        </Action>
      </div>
    );
  return (
    <CustomerRefunds
      records={resource.data?.transfers ?? []}
      orderVersion={detail.order.version}
      reload={reload}
      refreshing={resource.loading}
      visible
    />
  );
}

const refused = "That didn't go through. Check the amounts and try again.";
/** Codes with their own message keep it; anything generic gets one plain line. */
function refusalMessage(error: unknown, t?: Translator): string | undefined {
  if (error instanceof APIError)
    return error.generic
      ? t
        ? t("checkout.refused", {
            defaultValue:
              "That didn't go through. Check the amounts and try again.",
          })
        : refused
      : undefined;
  return errorMessage(error) === "The service is unavailable. Please try again."
    ? t
      ? t("checkout.refused", {
          defaultValue:
            "That didn't go through. Check the amounts and try again.",
        })
      : refused
    : undefined;
}

/** "Total", with the struck price and badge when the agreed price was reduced. */
function PayTotal({ detail }: { detail: Detail }) {
  const { t, locale, formatMoney } = useI18n("payments");
  const data = detail.contract?.data;
  if (!data) return null;
  const adjustment = data.price_adjustment;
  const reduced =
    !!adjustment &&
    BigInt(adjustment.original_minor) > BigInt(data.amount_minor);
  const price: PriceView = {
    currency: data.currency,
    amount_minor: data.amount_minor,
    ...(reduced
      ? {
          original_minor: adjustment.original_minor,
          discount: {
            percent_off: adjustment.percent_off,
            amount_off_minor: (
              BigInt(adjustment.original_minor) - BigInt(data.amount_minor)
            ).toString(),
            token: "",
          },
        }
      : {}),
  };
  // The price parts always show: they are part of what is paid for (§6.9).
  const lines = data.lines;
  const lineLabel = priceLineLabels(data, t, locale, {
    fixedShop:
      detail.order.kind === "shop" &&
      detail.estimate.evaluator === "fixed_shop_price",
  });
  // Card #566: the lines always show under the card's "Price details".
  return (
    <>
      {lines.length > 0 && (
        <dl className="order-pay-lines order-pay-prices">
          {lines.map((line) => (
            <div key={line.key}>
              <dt>
                <PriceLineText value={lineLabel(line)} />
              </dt>
              <dd className="money">
                {formatMoney(line.amount_minor, data.currency)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {/* The money check (OA-1, BT-08): the amount never moves. */}
      <div className="order-pay-total" data-money-slot>
        <span>{t("checkout.amountDue", { defaultValue: "Amount due" })}</span>
        <DiscountedPrice price={price} size="summary" />
      </div>
    </>
  );
}

/**
 * What a customer pays (canvas OrderDetail, Payment): "Price details" with
 * the lines and the amount due, then the raised "Pay from your wallet" card
 * with the one state. The terms sit in its consent box, never in a
 * disclosure (§6.9).
 */
function PayCard({
  detail,
  unpayable = false,
  walletRef,
  children,
}: {
  detail: Detail;
  /** Card #650: the wallet is not how this order gets paid. */
  unpayable?: boolean;
  walletRef: Ref<HTMLElement>;
  children: ReactNode;
}) {
  const { t } = useI18n("payments");
  const id = useId();
  const walletID = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const state: unknown = useLocation().state;
  const focus =
    typeof state === "object" &&
    state !== null &&
    "focusPayment" in state &&
    state.focusPayment === true;
  useEffect(() => {
    // Arriving from the review or an accepted price: paying is the next step.
    if (focus) heading.current?.focus();
  }, [focus]);
  return (
    <div className="order-pay op-pay" data-money-card>
      <section className="ui-card op-pay-price" aria-labelledby={id}>
        <h2 id={id} ref={heading} tabIndex={-1} className="op-card-title">
          {t("checkout.priceDetails", { defaultValue: "Price details" })}
        </h2>
        <PayTotal detail={detail} />
      </section>
      <section
        ref={walletRef}
        className="ui-card op-pay-wallet"
        data-raised
        aria-labelledby={walletID}
      >
        <h2 id={walletID} className="op-card-title">
          {unpayable
            ? t("checkout.payment", { defaultValue: "Payment" })
            : t("checkout.payFromYourWallet", {
                defaultValue: "Pay from your wallet",
              })}
        </h2>
        {children}
      </section>
    </div>
  );
}

/**
 * The step's primary action. Below 1024 it becomes the mobile action bar with
 * the amount due (DESIGN §7.5, 04 §9.2); it steps aside while the on-screen
 * keyboard is open. From 1024 only the action shows, in place.
 */
function PayBar({ amount, children }: { amount: string; children: ReactNode }) {
  const { t } = useI18n("payments");
  const keyboard = useOnScreenKeyboard();
  return (
    <div className="order-pay-bar" data-keyboard-open={keyboard || undefined}>
      {/* The same figure is read above as "Amount due"; this is visual. */}
      <p className="order-pay-bar-amount" aria-hidden="true">
        <span>{t("checkout.amountDue", { defaultValue: "Amount due" })}</span>
        <strong data-money-slot>{amount}</strong>
      </p>
      {children}
    </div>
  );
}

/** What a payment view says now: its error, or else its status. */
function shownNotice(view: HTMLElement | null) {
  return (
    view?.querySelector<HTMLElement>('[role="alert"]') ??
    view?.querySelector<HTMLElement>('[role="status"]')
  );
}

function PayFromWallet({
  detail,
  policy,
  onPaid,
}: {
  detail: Detail;
  policy: { id: string; data: Policy };
  onPaid: (paid: boolean) => void;
}) {
  const { t, locale, i18n } = useI18n("payments");
  const wallet = useResource("/wallet/balance", balanceSchema);
  const funding = useResource(
    "/orders/" +
      detail.order.id +
      "/wallet-funding?contract_id=" +
      encodeURIComponent(detail.contract?.id ?? ""),
    walletFundingSchema,
  );
  const [acceptedToken, setAcceptedToken] = useState("");
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [consentMissing, setConsentMissing] = useState<unknown>(null);
  const lock = useRef(false);
  const card = useId();
  const walletError = wallet.error ?? funding.error;
  const frozen = !!funding.data?.frozen || !!wallet.data?.frozen;
  // A refused payment reads the wallet again, which turns Pay off or replaces
  // the form: focus goes to what the card now says (#753).
  useRecoverFocus(
    `${String(busy)}:${String(!!walletError)}:${String(frozen)}`,
    () => (error && !busy ? shownNotice(document.getElementById(card)) : null),
  );
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  const contract = detail.contract;
  const quote = funding.data;
  const expired = !!quote && new Date(quote.expires_at).getTime() <= now;
  // An expired check clears the tick, so consent is always to a live split.
  if (expired && acceptedToken) setAcceptedToken("");
  if (!contract) return null;
  const total = usd(contract.data.amount_minor, locale);
  const accepted = !!quote && acceptedToken === quote.funding_token;
  const blocked =
    busy ||
    submitted ||
    wallet.loading ||
    !!wallet.error ||
    funding.loading ||
    !!funding.error ||
    !quote ||
    expired ||
    quote.contract_id !== contract.id ||
    quote.policy_id !== policy.id ||
    quote.total_minor !== contract.data.amount_minor ||
    !quote.sufficient ||
    quote.frozen ||
    !wallet.data ||
    wallet.data.frozen ||
    contract.data.currency !== "USD";
  const check = () => {
    setAcceptedToken("");
    wallet.reload();
    funding.reload();
  };
  const pay = async () => {
    if (blocked || lock.current) return;
    // Pay stays pressable; a missing tick is named on the checkbox.
    if (!accepted) {
      setConsentMissing(consentIssue("accept_policy"));
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        "/orders/" + detail.order.id + "/checkout",
        {
          contract_id: contract.id,
          policy_id: policy.id,
          accept_policy: true,
          wallet: true,
          funding_token: quote.funding_token,
        },
        attemptSchema,
      );
      setSubmitted(true);
      refreshWallet();
      onPaid(true);
    } catch (cause) {
      setError(cause);
      setAcceptedToken("");
      wallet.reload();
      funding.reload();
      onPaid(false);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  if (walletError)
    return (
      <div className="order-pay-state" id={card}>
        <ErrorNotice
          error={walletError}
          message={t("checkout.weCouldnTCheckYourWallet", {
            defaultValue: "We couldn't check your wallet.",
          })}
        />
        <Action onClick={check}>
          {t("checkout.tryAgain", { defaultValue: "Try again" })}
        </Action>
      </div>
    );
  if (frozen)
    return (
      <div className="order-pay-state" id={card}>
        <p role="status">
          {t("checkout.yourWalletIsOnHoldMessageSupport", {
            defaultValue:
              "Your wallet is on hold. Message support before paying.",
          })}
        </p>
        <p>
          <ClarityLink
            className="button"
            action={{
              label: t("checkout.messageSupport", {
                defaultValue: "Message support",
              }),
              section: "messages",
              params: { channel: "support" },
            }}
          />
        </p>
      </div>
    );
  if (!wallet.data || !quote)
    return (
      <div className="order-pay-state">
        <p role="status">
          {t("checkout.checkingYourWallet", {
            defaultValue: "Checking your wallet…",
          })}
        </p>
        <Skeleton label="" lines={2} />
        <PayBar amount={total}>
          <Action
            variant="primary"
            size="lg"
            disabled
            onClick={() => undefined}
          >
            {t("checkout.payAmount", {
              defaultValue: "Pay {{amount}}",
              amount: total,
            })}
          </Action>
        </PayBar>
      </div>
    );
  const cash = wallet.data.available_minor;
  const credit = quote.eligible_promo_minor;
  // What the wallet keeps once this payment's server-quoted split is taken.
  const cashAfter = BigInt(cash) - BigInt(quote.cash_minor);
  const creditAfter = BigInt(credit) - BigInt(quote.promo_minor);
  const promo = BigInt(quote.promo_minor) > 0n;
  // Short: Pay stays in place but off, and the note says why (card #566).
  const short = !quote.sufficient;
  return (
    // The card's "Pay from your wallet" region names this; no second legend.
    // Paying locks the controls one by one: Pay itself stays focusable (#681).
    <fieldset className="order-pay-form op-pay-form" id={card}>
      <dl className="order-pay-split op-pay-rows">
        <div>
          <dt>
            {t("checkout.availableCash", { defaultValue: "Available cash" })}
          </dt>
          <dd className="money" data-money-slot>
            {usd(cash, locale)}
          </dd>
        </div>
        <div>
          <dt>
            {t("checkout.spendingCredit", { defaultValue: "Spending credit" })}
          </dt>
          <dd className="money" data-money-slot>
            {usd(credit, locale)}
          </dd>
        </div>
        {!short && promo && (
          <div>
            <dt>
              {t("checkout.creditUsedFirst", {
                defaultValue: "Credit used first",
              })}
            </dt>
            <dd>
              <span className="order-pay-amount" data-money-slot>
                {usd(quote.promo_minor, locale)}
              </span>
            </dd>
          </div>
        )}
        {!short && (
          <div>
            <dt>
              {t("checkout.afterPayment", { defaultValue: "After payment" })}
            </dt>
            <dd>
              {promo ? (
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="checkout.cashCredit"
                  defaults="<detail/> cash · <detail1/> credit"
                  values={{}}
                  components={{
                    detail: (
                      <span className="order-pay-amount" data-money-slot>
                        {usd(
                          (cashAfter >= 0n ? cashAfter : 0n).toString(),
                          locale,
                        )}
                      </span>
                    ),
                    detail1: (
                      <span className="order-pay-amount" data-money-slot>
                        {usd(
                          (creditAfter >= 0n ? creditAfter : 0n).toString(),
                          locale,
                        )}
                      </span>
                    ),
                  }}
                />
              ) : (
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="checkout.cashOnlyRich"
                  defaults="<detail/> cash"
                  values={{}}
                  components={{
                    detail: (
                      <span className="order-pay-amount" data-money-slot>
                        {usd(
                          (cashAfter >= 0n ? cashAfter : 0n).toString(),
                          locale,
                        )}
                      </span>
                    ),
                  }}
                />
              )}
            </dd>
          </div>
        )}
      </dl>
      {short && (
        <Note
          tone="warning"
          action={
            // Opens the top-up dialog prefilled with the shortfall (04 §9.2).
            <Anchor
              className="button secondary"
              data-size="sm"
              href={
                "/account/wallet?" +
                new URLSearchParams({
                  action: "topup",
                  order: detail.order.id,
                  amount: quote.shortfall_minor,
                }).toString()
              }
            >
              {t("checkout.topUp", { defaultValue: "Top up " }) +
                usd(quote.shortfall_minor, locale)}
            </Anchor>
          }
        >
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="checkout.topUpsHaveAMinimumAmount"
            defaults="<amount/> Top-ups have a minimum amount."
            values={{}}
            components={{
              amount: (
                <strong>
                  {t("checkout.youNeedMore", {
                    defaultValue: "You need {{amount}} more.",
                    amount: usd(quote.shortfall_minor, locale),
                  })}
                </strong>
              ),
            }}
          />
        </Note>
      )}
      {expired && (
        <div className="order-pay-expired">
          <p role="status">
            {t("checkout.walletCheckExpired", {
              defaultValue: "This wallet check expired.",
            })}
          </p>
          <Action variant="secondary" disabled={busy} onClick={check}>
            {t("checkout.checkAgain", { defaultValue: "Check again" })}
          </Action>
        </div>
      )}
      <ActionFields error={consentMissing} busy={busy}>
        <ConsentCheckbox
          name="accept_policy"
          checked={accepted}
          onChange={(value) => {
            setAcceptedToken(value ? quote.funding_token : "");
          }}
          label={t("checkout.iAgreeToThePaymentTermsAnd", {
            defaultValue:
              "I agree to the payment terms and to pay {{total}} this way.",
            total: total,
          })}
          display={
            // The amount in champagne (canvas, DESIGN §6.9); `label` stays the name.
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="checkout.iAgreeToPayRich"
              defaults="I agree to the payment terms and to pay <money>{{total}}</money> this way."
              values={{ total }}
              components={{ money: <span className="money" /> }}
            />
          }
          terms={
            <PaymentTermsText
              policy={policy.data}
              lead={t("checkout.creditFirst", {
                defaultValue:
                  "Credit is used first. A refund goes back to the same cash and credit.",
              })}
            />
          }
          termsTitle={
            policy.data.label ||
            t("checkout.paymentTerms", { defaultValue: "Payment terms" })
          }
          binding={JSON.stringify([
            contract.id,
            contract.data.amount_minor,
            policy.id,
            quote.funding_token,
          ])}
          disabled={busy || submitted || expired || funding.loading || short}
        />
      </ActionFields>
      <ErrorNotice error={error} message={refusalMessage(error, t)} />
      {busy && (
        <p role="status" className="op-small">
          {t("checkout.recordingYourPayment", {
            defaultValue: "Recording your payment… Keep this page open.",
          })}
        </p>
      )}
      <PayBar amount={total}>
        <Action
          variant="primary"
          size="lg"
          disabled={blocked && !busy}
          busy={busy}
          busyLabel={t("checkout.paying", { defaultValue: "Paying…" })}
          onClick={() => void pay()}
        >
          {submitted
            ? t("checkout.paymentRecorded", {
                defaultValue: "Payment recorded",
              })
            : t("checkout.payAmount", {
                defaultValue: "Pay {{amount}}",
                amount: total,
              })}
        </Action>
      </PayBar>
      <p className="op-small op-subtle">
        {t("checkout.creditFirstWalletOnly", {
          defaultValue:
            "Credit is used first, then cash. No card or crypto at this step.",
        })}
      </p>
    </fieldset>
  );
}

const attemptState = (t: Translator) =>
  new Map([
    ["settled", t("checkout.paidState", { defaultValue: "Paid" })],
    [
      "awaiting_payment",
      t("checkout.waitingForPaymentState", {
        defaultValue: "Waiting for payment",
      }),
    ],
    ["expired", t("checkout.expiredState", { defaultValue: "Expired" })],
  ]);

/** The next step after payment, by what was bought (04 §9.2); gone once
 * the order has moved past it. */
function nextStep(detail: Detail, t: Translator) {
  switch (detail.order.kind) {
    case "package":
    case "custom":
      if (detail.order.state !== "queued") return "";
      return t("checkout.nextBoost", {
        defaultValue:
          "Next: PLAYORA assigns a booster. Follow it on your order.",
      });
    case "shop":
    case "account":
      // Only while delivery is still ahead.
      if (
        ["completed", "cancelled", "rejected", "expired"].includes(
          detail.order.state,
        ) ||
        detail.order.shop_resolution === "failed"
      )
        return "";
      return t("checkout.nextDelivery", {
        defaultValue: "Next: delivery starts. Follow it on your order.",
      });
    default:
      return "";
  }
}

/** "Paid USD 25.00 from your wallet · 6 Nov, 13:31", the split and the wallet entry. */
function PaidCard({
  receipt,
  detail,
  admin,
}: {
  receipt: Receipt;
  detail: Detail;
  admin: boolean;
}) {
  const { t, i18n, locale, formatMoney } = useI18n("payments");
  const funding = receipt.wallet_funding;
  const amount = funding
    ? usd(
        (BigInt(funding.cash_minor) + BigInt(funding.promo_minor)).toString(),
        locale,
      )
    : formatMoney(
        receipt.allocated_minor,
        receipt.allocated_currency || receipt.currency,
      );
  const paid = receiptPaid(receipt);
  const customer = detail.order.staff?.customer_id;
  return (
    <article className="order-paid" data-money-card>
      <p className="order-paid-line">
        {paid && <Icon name="check-circle" className="order-paid-icon" />}
        <strong data-money-slot>
          {/* R23 (D1): the amount takes the money style; the words don't. */}
          <Trans
            i18n={i18n}
            t={t}
            i18nKey={
              paid
                ? funding
                  ? admin
                    ? "checkout.paidFromTheirWalletRich"
                    : "checkout.paidFromYourWalletRich"
                  : "checkout.paidAmountRich"
                : "checkout.beingCheckedRich"
            }
            defaults={
              paid
                ? funding
                  ? admin
                    ? "Paid <amount/> from their wallet"
                    : "Paid <amount/> from your wallet"
                  : "Paid <amount/>"
                : "<amount/> · Being checked"
            }
            values={{}}
            components={{ amount: <span className="money">{amount}</span> }}
          />
        </strong>{" "}
        <time dateTime={receipt.created_at}>
          {shortDateTime(receipt.created_at, locale)}
        </time>
      </p>
      {paid && !admin && nextStep(detail, t) && (
        <p className="order-paid-next">{nextStep(detail, t)}</p>
      )}
      {funding && (
        <p>
          {t("checkout.madeUpOf", {
            defaultValue: "Made up of {{value}}.",
            value: cashAndCredit(
              funding.cash_minor,
              funding.promo_minor,
              t,
              locale,
            ),
          })}
        </p>
      )}
      {funding && (!admin || customer) && (
        <Anchor
          href={
            (admin
              ? `/admin/finance/wallets/${customer ?? ""}`
              : "/account/wallet") +
            "?entry=" +
            encodeURIComponent(funding.entry_id)
          }
        >
          {admin
            ? t("checkout.seeItInTheCustomerSWallet", {
                defaultValue: "See it in the customer's wallet",
              })
            : t("checkout.seeItInYourWallet", {
                defaultValue: "See it in your wallet",
              })}
        </Anchor>
      )}
    </article>
  );
}

/**
 * A customer's receipt (canvas OrderDetail, payment done): what happens
 * next, the receipt with its cash and credit parts, and the ways on.
 */
function CustomerReceipt({
  receipt,
  detail,
}: {
  receipt: Receipt;
  detail: Detail;
}) {
  const { t, locale, formatMoney } = useI18n("payments");
  const id = useId();
  const funding = receipt.wallet_funding;
  const paid = receiptPaid(receipt);
  const total = funding
    ? usd(
        (BigInt(funding.cash_minor) + BigInt(funding.promo_minor)).toString(),
        locale,
      )
    : formatMoney(
        receipt.allocated_minor,
        receipt.allocated_currency || receipt.currency,
      );
  return (
    // An article, so two receipts are never two landmarks with one name.
    <article
      className="ui-card op-receipt"
      aria-labelledby={id}
      data-money-card
    >
      <div className="op-receipt-head">
        {paid && (
          <Icon name="check-circle" className="op-receipt-check" size="lg" />
        )}
        <div>
          <h2 id={id} className="op-card-title">
            {paid
              ? t("checkout.paymentRecorded", {
                  defaultValue: "Payment recorded",
                })
              : t("checkout.beingChecked", { defaultValue: "Being checked" })}
          </h2>
          {paid && nextStep(detail, t) && (
            <p className="order-paid-next op-small op-muted">
              {nextStep(detail, t)}
            </p>
          )}
        </div>
      </div>
      {/* Canvas OrderDetail (payment done): one row per receipt fact. */}
      <table className="op-table op-receipt-table">
        <thead>
          <tr>
            <th scope="col">
              {t("checkout.receiptDetail", { defaultValue: "Receipt detail" })}
            </th>
            <th scope="col">
              {t("checkout.value", { defaultValue: "Value" })}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">
              {t("checkout.receipt", { defaultValue: "Receipt" })}
            </th>
            <td>
              <code dir="ltr" title={receipt.id}>
                {receipt.id.slice(0, 8)}
              </code>{" "}
              {/* A no-break space ties the dot to the date, and the span
                  moves them together, so a wrap never leaves it at a line
                  end. */}
              <span className="op-receipt-when">
                {"·\u00a0"}
                <time dateTime={receipt.created_at}>
                  {shortDateTime(receipt.created_at, locale)}
                </time>
              </span>
            </td>
          </tr>
          {funding && (
            <>
              <tr>
                <th scope="row">
                  {/* "Paid" only once the payment is recorded. */}
                  {paid
                    ? t("checkout.paidFromCash", {
                        defaultValue: "Paid from cash",
                      })
                    : t("checkout.fromCash", { defaultValue: "From cash" })}
                </th>
                <td>
                  <bdi className="money" data-money-slot>
                    {usd(funding.cash_minor, locale)}
                  </bdi>
                </td>
              </tr>
              <tr>
                <th scope="row">
                  {paid
                    ? t("checkout.paidFromCredit", {
                        defaultValue: "Paid from credit",
                      })
                    : t("checkout.fromCredit", { defaultValue: "From credit" })}
                </th>
                <td>
                  <bdi className="money" data-money-slot>
                    {usd(funding.promo_minor, locale)}
                  </bdi>
                </td>
              </tr>
            </>
          )}
          <tr>
            <th scope="row">
              {t("checkout.total", { defaultValue: "Total" })}
            </th>
            <td>
              <bdi className="money" data-money-slot>
                {total}
              </bdi>
            </td>
          </tr>
        </tbody>
      </table>
      <p className="op-actions">
        <ClarityLink
          className="btn"
          data-variant="secondary"
          icon="chats-circle"
          action={{
            label: t("checkout.openMessages", {
              defaultValue: "Open messages",
            }),
            section: "messages",
          }}
        />
        {funding && (
          <Anchor
            className="btn"
            data-variant="quiet"
            href={
              "/account/wallet?entry=" + encodeURIComponent(funding.entry_id)
            }
          >
            {t("checkout.walletActivity", { defaultValue: "Wallet activity" })}
          </Anchor>
        )}
      </p>
    </article>
  );
}

/** Earlier crypto checkouts keep their own card, in plain state words. */
function LegacyAttempt({ attempt }: { attempt: Attempt }) {
  const { t, locale, formatMoney } = useI18n("payments");
  return (
    <article className="payment-current">
      <h3>
        {t("checkout.earlierCryptoCheckout", {
          defaultValue: "Earlier crypto checkout",
        })}
      </h3>
      <p>
        {formatMoney(attempt.amount_minor, attempt.currency)} ·{" "}
        {attemptState(t).get(attempt.state) ??
          t("checkout.beingChecked", { defaultValue: "Being checked" })}{" "}
        ·{" "}
        <time dateTime={attempt.created_at}>
          {shortDateTime(attempt.created_at, locale)}
        </time>
      </p>
      {attempt.state !== "settled" && (
        <p>
          {t("checkout.supportCanCheckTheOriginalPaymentPlease", {
            defaultValue:
              "Don’t send another payment for this order. Support can check the original one.",
          })}
        </p>
      )}
      <PaymentTerms policy={attempt.policy.data} />
    </article>
  );
}

function PaymentSummary({
  detail,
  admin,
  data,
}: {
  detail: Detail;
  admin: boolean;
  data: z.infer<typeof historySchema>;
}) {
  const { t } = useI18n("payments");
  const wallet = data.attempts.filter((a) => a.route.selection === "wallet");
  const legacy = data.attempts.filter((a) => a.route.selection !== "wallet");
  const Heading = admin ? "h3" : "h2";
  const accepted = wallet.at(-1)?.policy.data;
  // A wallet payment the server has not receipted yet is still being checked.
  const unreceipted = wallet.length > 0 && data.receipts.length === 0;
  return (
    <>
      {/* A customer's receipt card is titled; staff keep the section heading. */}
      {(admin || !data.receipts.length) && (
        <Heading>{t("checkout.payment", { defaultValue: "Payment" })}</Heading>
      )}
      {data.receipts.map((receipt) =>
        admin ? (
          <PaidCard
            key={receipt.id}
            receipt={receipt}
            detail={detail}
            admin={admin}
          />
        ) : (
          <CustomerReceipt key={receipt.id} receipt={receipt} detail={detail} />
        ),
      )}
      {unreceipted && (
        <p role="status">
          {t("checkout.weReCheckingYourPaymentThisTakesA", {
            defaultValue: "We're checking your payment. This takes a moment.",
          })}
        </p>
      )}
      {!data.receipts.length && !data.attempts.length && (
        <p>{t("checkout.notPaidYet", { defaultValue: "Not paid yet." })}</p>
      )}
      {legacy.map((attempt) => (
        <LegacyAttempt key={attempt.id} attempt={attempt} />
      ))}
      {!admin && <PaymentRefunds detail={detail} />}
      {accepted && <PaymentTerms policy={accepted} />}
      {(data.receipts.length > 0 || wallet.length > 0) && (
        <Disclosure
          className="order-pay-disclosure"
          summary={t("checkout.receiptDetails", {
            defaultValue: "Receipt details",
          })}
        >
          <dl className="order-pay-lines">
            {data.receipts.map((receipt) => (
              <div key={receipt.id}>
                <dt>
                  {t("checkout.receiptID", { defaultValue: "Receipt ID" })}
                </dt>
                <dd>
                  <code dir="ltr">{receipt.id}</code>
                </dd>
              </div>
            ))}
            {wallet.map((attempt) => (
              <div key={attempt.id}>
                <dt>
                  {t("checkout.paymentID", { defaultValue: "Payment ID" })}
                </dt>
                <dd>
                  <code dir="ltr">{attempt.id}</code>
                </dd>
              </div>
            ))}
            {data.receipts.map((receipt) => (
              <div key={receipt.id + ":time"}>
                <dt>{t("checkout.paidAt", { defaultValue: "Paid at" })}</dt>
                <dd>
                  <LocalTime value={receipt.created_at} />
                </dd>
              </div>
            ))}
            {data.receipts.map(
              (receipt) =>
                !receiptPaid(receipt) && (
                  <div key={receipt.id + ":state"}>
                    <dt>{t("checkout.status", { defaultValue: "Status" })}</dt>
                    <dd>
                      {t("checkout.beingChecked", {
                        defaultValue: "Being checked",
                      })}
                    </dd>
                  </div>
                ),
            )}
          </dl>
        </Disclosure>
      )}
    </>
  );
}

/** Puts focus on the order banner once a payment made here is recorded. */
function focusBanner() {
  document.getElementById("order-banner")?.focus({ preventScroll: false });
}

export default function Checkout({
  detail,
  admin,
  changed,
}: {
  detail: Detail;
  admin: boolean;
  changed: () => void;
}) {
  const { t, formatMoney } = useI18n("payments");
  const base = (admin ? "/admin/orders/" : "/orders/") + detail.order.id;
  const resource = useResource(base + "/payments", historySchema);
  const data = resource.data;
  const pending = detail.order.state === "awaiting_payment";
  const paidHere = useRef(false);
  useEffect(() => {
    if (paidHere.current && !pending) {
      paidHere.current = false;
      focusBanner();
    }
  }, [pending]);
  // The customer pays here only while nothing has been attempted yet. Staff
  // never get a purchase control.
  const paying = !admin && pending && !!data && !data.attempts.length;
  const ready =
    paying &&
    data.enabled &&
    data.policy?.data.method === "wallet" &&
    detail.contract?.data.currency === "USD";
  // A refused payment reads the order again too, which can replace the form:
  // paused, other terms or price, or paid elsewhere. Focus goes to what the
  // section now says; a new form is still loading, so to its card (#753).
  const refusedHere = useRef(false);
  const section = useRef<HTMLElement>(null);
  useRecoverFocus(
    JSON.stringify([paying, ready, data?.policy?.id, detail.contract?.id]),
    () =>
      refusedHere.current
        ? ((ready ? null : shownNotice(section.current)) ?? section.current)
        : null,
  );
  if (paying && detail.contract) {
    return (
      <PayCard
        detail={detail}
        unpayable={data.enabled && !ready}
        walletRef={section}
      >
        {ready && data.policy ? (
          <PayFromWallet
            key={detail.contract.id + ":" + data.policy.id}
            detail={detail}
            policy={data.policy}
            onPaid={(paid) => {
              paidHere.current = paid;
              refusedHere.current = !paid;
              resource.reload();
              changed();
            }}
          />
        ) : !data.enabled ? (
          <>
            <Note tone="info">
              {t("checkout.paymentsArePausedRightNowYourOrder", {
                defaultValue:
                  "Payments are paused. Your order is saved, so you can pay when they resume.",
              })}
            </Note>
            <PayBar
              amount={formatMoney(
                detail.contract.data.amount_minor,
                detail.contract.data.currency,
              )}
            >
              <Action
                variant="primary"
                size="lg"
                disabled
                onClick={() => undefined}
              >
                {t("checkout.payAmount", {
                  defaultValue: "Pay {{amount}}",
                  amount: formatMoney(
                    detail.contract.data.amount_minor,
                    detail.contract.data.currency,
                  ),
                })}
              </Action>
            </PayBar>
          </>
        ) : (
          // Card #650: payments are on, but this order's price (not USD) or
          // payment terms (not wallet) can't be paid here; Pay won't turn on.
          <>
            <Note tone="info">
              {t("checkout.cantBePaidHereMessageSupport", {
                defaultValue:
                  "This order can't be paid here. Message support about paying for it.",
              })}
            </Note>
            <p className="op-actions">
              <ClarityLink
                className="btn"
                data-variant="secondary"
                icon="chats-circle"
                action={{
                  label: t("checkout.messageSupport", {
                    defaultValue: "Message support",
                  }),
                  section: "messages",
                  params: { channel: "support" },
                }}
              />
            </p>
          </>
        )}
      </PayCard>
    );
  }
  return (
    <section
      ref={section}
      className={admin ? "catalog-section payment-panel" : "op-pay-history"}
      aria-label={t("checkout.payment", { defaultValue: "Payment" })}
    >
      {!data && !resource.error && (
        <p role="status">
          {t("checkout.loadingYourPayment", {
            defaultValue: "Loading your payment…",
          })}
        </p>
      )}
      {!!resource.error && (
        <>
          <ErrorNotice
            error={resource.error}
            message={t("checkout.weCouldnTLoadYourPayment", {
              defaultValue: "We couldn't load your payment.",
            })}
          />
          <Action variant="secondary" onClick={resource.reload}>
            {t("checkout.tryAgain", { defaultValue: "Try again" })}
          </Action>
        </>
      )}
      {data && <PaymentSummary detail={detail} admin={admin} data={data} />}
    </section>
  );
}
