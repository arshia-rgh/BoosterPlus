import { localizedText } from "../i18n/message";
import type { Locale } from "../i18n/locale";
import type { Translator } from "../i18n/runtime";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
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
  // One amount only; its parts show when there is more than the amount to say.
  // They are part of what is paid for, so they stay visible (§6.9).
  const lines = data.lines;
  const lineLabel = priceLineLabels(data, t, locale, {
    fixedShop:
      detail.order.kind === "shop" &&
      detail.estimate.evaluator === "fixed_shop_price",
  });
  const details =
    lines.length > 1 ||
    (lines.length === 1 && lines[0]?.amount_minor !== data.amount_minor);
  return (
    <>
      {details && (
        <dl
          className="order-pay-lines order-pay-prices"
          aria-label={t("checkout.priceDetails", {
            defaultValue: "Price details",
          })}
        >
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

/** The card a customer pays from: steps, heading, total, then the one state. */
function PayCard({
  detail,
  children,
}: {
  detail: Detail;
  children: ReactNode;
}) {
  const { t } = useI18n("payments");
  const id = useId();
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
    <section
      className="catalog-section order-pay"
      aria-labelledby={id}
      data-money-card
    >
      {/* F-03: the order record keeps only its order tracker; the purchase
          stepper belongs to the purchase flow, which is over by now. */}
      <h2 id={id} ref={heading} tabIndex={-1}>
        {t("checkout.payment", { defaultValue: "Payment" })}
      </h2>
      <PayTotal detail={detail} />
      {children}
    </section>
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
      setConsentMissing(
        consentIssue(
          "accept_policy",
          localizedText("payments:checkout.tickThisToAgreeBeforePaying", {
            defaultValue: "Tick this to agree before paying.",
          }),
        ),
      );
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
  const terms = (
    <PaymentTerms
      policy={policy.data}
      lead={t("checkout.creditFirst", {
        defaultValue:
          "Credit is used first. A refund goes back to the same cash and credit.",
      })}
    />
  );
  if (wallet.error || funding.error)
    return (
      <div className="order-pay-state">
        <ErrorNotice
          error={wallet.error ?? funding.error}
          message={t("checkout.weCouldnTCheckYourWallet", {
            defaultValue: "We couldn't check your wallet.",
          })}
        />
        <Action onClick={check}>
          {t("checkout.tryAgain", { defaultValue: "Try again" })}
        </Action>
      </div>
    );
  if (quote?.frozen || wallet.data?.frozen)
    return (
      <div className="order-pay-state">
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
          <Action disabled onClick={() => undefined}>
            {"Pay " + total}
          </Action>
        </PayBar>
      </div>
    );
  if (!quote.sufficient)
    return (
      <div className="order-pay-state">
        <p>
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
        </p>
        <PayBar amount={total}>
          {/* Opens the top-up dialog prefilled with the shortfall (04 §9.2). */}
          <Anchor
            className="button"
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
        </PayBar>
        {terms}
      </div>
    );
  const cash = wallet.data.available_minor;
  const credit = quote.eligible_promo_minor;
  // What the wallet keeps once this payment's server-quoted split is taken.
  const cashAfter = BigInt(cash) - BigInt(quote.cash_minor);
  const creditAfter = BigInt(credit) - BigInt(quote.promo_minor);
  const promo = BigInt(quote.promo_minor) > 0n;
  return (
    <fieldset className="order-pay-form" disabled={busy}>
      <legend className="ui-visually-hidden">
        {t("checkout.payFromYourWallet", {
          defaultValue: "Pay from your wallet",
        })}
      </legend>
      <dl className="order-pay-split">
        <div>
          <dt>{t("checkout.wallet", { defaultValue: "Wallet" })}</dt>
          <dd>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="checkout.cashCredit"
              defaults="<detail/> cash · <detail1/> credit"
              values={{}}
              components={{
                detail: (
                  <span className="order-pay-amount" data-money-slot>
                    {usd(cash, locale)}
                  </span>
                ),
                detail1: (
                  <span className="order-pay-amount" data-money-slot>
                    {usd(credit, locale)}
                  </span>
                ),
              }}
            />
          </dd>
        </div>
        {promo && (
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
      </dl>
      {expired && (
        <div className="order-pay-expired">
          <p role="status">
            {t("checkout.walletCheckExpired", {
              defaultValue: "This wallet check expired.",
            })}
          </p>
          <Action variant="secondary" onClick={check}>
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
          disabled={busy || submitted || expired || funding.loading}
        />
      </ActionFields>
      <ErrorNotice error={error} message={refusalMessage(error, t)} />
      <PayBar amount={total}>
        <Action disabled={blocked} onClick={() => void pay()}>
          {submitted
            ? t("checkout.paymentRecorded", {
                defaultValue: "Payment recorded",
              })
            : busy
              ? t("checkout.paying", { defaultValue: "Paying…" })
              : t("checkout.payAmount", {
                  defaultValue: "Pay {{amount}}",
                  amount: total,
                })}
        </Action>
      </PayBar>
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

/** The next step after payment, by what was bought (04 §9.2). */
function nextStep(detail: Detail, t: Translator) {
  switch (detail.order.kind) {
    case "package":
    case "custom":
      return t("checkout.nextBoost", {
        defaultValue:
          "Next: PLAYORA assigns a booster. Follow it on your order.",
      });
    case "shop":
    case "account":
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
      <Heading>{t("checkout.payment", { defaultValue: "Payment" })}</Heading>
      {data.receipts.map((receipt) => (
        <PaidCard
          key={receipt.id}
          receipt={receipt}
          detail={detail}
          admin={admin}
        />
      ))}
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

/** The payment history as this component loaded it (no second fetch). */
export type PaymentHistoryState = {
  data: z.infer<typeof historySchema> | null;
  error: unknown;
};

export default function Checkout({
  detail,
  admin,
  changed,
  onHistory,
}: {
  detail: Detail;
  admin: boolean;
  changed: () => void;
  /** Customer confirmation moments read the receipts shown here (§10.1). */
  onHistory?: ((state: PaymentHistoryState | null) => void) | undefined;
}) {
  const { t } = useI18n("payments");
  const base = (admin ? "/admin/orders/" : "/orders/") + detail.order.id;
  const resource = useResource(base + "/payments", historySchema);
  const data = resource.data;
  useEffect(() => {
    onHistory?.({ data: resource.data, error: resource.error });
  }, [onHistory, resource.data, resource.error]);
  useEffect(
    () => () => {
      onHistory?.(null);
    },
    [onHistory],
  );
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
  if (paying && detail.contract) {
    const ready =
      data.enabled &&
      data.policy?.data.method === "wallet" &&
      detail.contract.data.currency === "USD";
    return (
      <PayCard detail={detail}>
        {ready && data.policy ? (
          <PayFromWallet
            key={detail.contract.id + ":" + data.policy.id}
            detail={detail}
            policy={data.policy}
            onPaid={(paid) => {
              paidHere.current = paid;
              resource.reload();
              changed();
            }}
          />
        ) : (
          <p role="status">
            {t("checkout.paymentsArePausedRightNowYourOrder", {
              defaultValue:
                "Payments are paused. Your order is saved, so you can pay when they resume.",
            })}
          </p>
        )}
      </PayCard>
    );
  }
  return (
    <section
      className="catalog-section payment-panel"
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
