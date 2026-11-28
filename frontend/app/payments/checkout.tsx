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
import { DiscountedPrice, money, type PriceView } from "../ui/price";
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
  remedyLabels,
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
            {remedyLabels.map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{policy.remedies && remedyText(policy.remedies, key)}</dd>
              </div>
            ))}
          </dl>
          <p>
            Dispute window: {policy.remedies.dispute_hours} hours. Appeal
            window: {policy.remedies.appeal_hours} hours. Maximum appeals:{" "}
            {policy.remedies.max_appeals}.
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
  return (
    <Disclosure className="payment-policy-disclosure" summary="Payment terms">
      <div className="payment-policy-disclosure-body">
        <PaymentTermsText policy={policy} lead={lead} />
      </div>
    </Disclosure>
  );
}

const creditFirst =
  "Credit is used first. A refund goes back to the same cash and credit.";

/** "USD 20.00 cash and USD 5.00 credit", dropping a zero credit part. */
export function cashAndCredit(cash: string, credit: string) {
  return BigInt(credit) > 0n
    ? `${usd(cash)} cash and ${usd(credit)} credit`
    : `${usd(cash)} cash`;
}

/** The customer's refunds, shown on the Payment tab only when any exist. */
function PaymentRefunds({ detail }: { detail: Detail }) {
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
          message="We couldn't check for refunds."
        />
        <Action variant="secondary" onClick={reload}>
          Try again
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
function refusalMessage(error: unknown): string | undefined {
  if (error instanceof APIError) return error.generic ? refused : undefined;
  return errorMessage(error) === "The service is unavailable. Please try again."
    ? refused
    : undefined;
}

/** "Total", with the struck price and badge when the agreed price was reduced. */
function PayTotal({ detail }: { detail: Detail }) {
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
  const details =
    lines.length > 1 ||
    (lines.length === 1 && lines[0]?.amount_minor !== data.amount_minor);
  return (
    <>
      {details && (
        <dl
          className="order-pay-lines order-pay-prices"
          aria-label="Price details"
        >
          {lines.map((line) => (
            <div key={line.key}>
              <dt>{line.label}</dt>
              <dd className="money">
                {money(data.currency, line.amount_minor)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {/* The money check (OA-1, BT-08): the amount never moves. */}
      <div className="order-pay-total" data-money-slot>
        <span>Amount due</span>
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
        Payment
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
  const keyboard = useOnScreenKeyboard();
  return (
    <div className="order-pay-bar" data-keyboard-open={keyboard || undefined}>
      {/* The same figure is read above as "Amount due"; this is visual. */}
      <p className="order-pay-bar-amount" aria-hidden="true">
        <span>Amount due</span>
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
  const total = usd(contract.data.amount_minor);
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
        consentIssue("accept_policy", "Tick this to agree before paying."),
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
  const terms = <PaymentTerms policy={policy.data} lead={creditFirst} />;
  if (wallet.error || funding.error)
    return (
      <div className="order-pay-state">
        <ErrorNotice
          error={wallet.error ?? funding.error}
          message="We couldn't check your wallet."
        />
        <Action onClick={check}>Try again</Action>
      </div>
    );
  if (quote?.frozen || wallet.data?.frozen)
    return (
      <div className="order-pay-state">
        <p role="status">
          Your wallet is on hold. Message support before paying.
        </p>
        <p>
          <ClarityLink
            className="button"
            action={{
              label: "Message support",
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
        <p role="status">Checking your wallet…</p>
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
          <strong>You need {usd(quote.shortfall_minor)} more.</strong> Top-ups
          have a minimum amount.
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
            {"Top up " + usd(quote.shortfall_minor)}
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
      <legend className="ui-visually-hidden">Pay from your wallet</legend>
      <dl className="order-pay-split">
        <div>
          <dt>Wallet</dt>
          <dd>
            <span className="order-pay-amount" data-money-slot>
              {usd(cash)}
            </span>{" "}
            cash ·{" "}
            <span className="order-pay-amount" data-money-slot>
              {usd(credit)}
            </span>{" "}
            credit
          </dd>
        </div>
        {promo && (
          <div>
            <dt>Credit used first</dt>
            <dd>
              <span className="order-pay-amount" data-money-slot>
                {usd(quote.promo_minor)}
              </span>
            </dd>
          </div>
        )}
        <div>
          <dt>After payment</dt>
          <dd>
            <span className="order-pay-amount" data-money-slot>
              {cashAfter >= 0n ? usd(cashAfter.toString()) : usd("0")}
            </span>{" "}
            cash
            {promo && (
              <>
                {" · "}
                <span className="order-pay-amount" data-money-slot>
                  {usd((creditAfter >= 0n ? creditAfter : 0n).toString())}
                </span>{" "}
                credit
              </>
            )}
          </dd>
        </div>
      </dl>
      {expired && (
        <div className="order-pay-expired">
          <p role="status">This wallet check expired.</p>
          <Action variant="secondary" onClick={check}>
            Check again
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
          label={`I agree to the payment terms and to pay ${total} this way.`}
          terms={<PaymentTermsText policy={policy.data} lead={creditFirst} />}
          termsTitle={policy.data.label || "Payment terms"}
          binding={JSON.stringify([
            contract.id,
            contract.data.amount_minor,
            policy.id,
            quote.funding_token,
          ])}
          disabled={busy || submitted || expired || funding.loading}
        />
      </ActionFields>
      <ErrorNotice error={error} message={refusalMessage(error)} />
      <PayBar amount={total}>
        <Action disabled={blocked} onClick={() => void pay()}>
          {submitted ? "Payment recorded" : busy ? "Paying…" : "Pay " + total}
        </Action>
      </PayBar>
    </fieldset>
  );
}

const attemptState = new Map([
  ["settled", "Paid"],
  ["awaiting_payment", "Waiting for payment"],
  ["expired", "Expired"],
]);

/** The next step after payment, by what was bought (04 §9.2). */
function nextStep(detail: Detail) {
  switch (detail.order.kind) {
    case "package":
    case "custom":
      return "Next: PLAYORA assigns a booster. Follow it on your order.";
    case "shop":
    case "account":
      return "Next: delivery starts. Follow it on your order.";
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
  const funding = receipt.wallet_funding;
  const amount = funding
    ? usd((BigInt(funding.cash_minor) + BigInt(funding.promo_minor)).toString())
    : money(
        receipt.allocated_currency || receipt.currency,
        receipt.allocated_minor,
      );
  const paid = receiptPaid(receipt);
  const customer = detail.order.staff?.customer_id;
  return (
    <article className="order-paid" data-money-card>
      <p className="order-paid-line">
        {paid && <Icon name="check-circle" className="order-paid-icon" />}
        <strong data-money-slot>
          {/* R23 (D1): the amount takes the money style; the words don't. */}
          {paid ? "Paid " : ""}
          <span className="money">{amount}</span>
          {paid
            ? funding
              ? ` from ${admin ? "their" : "your"} wallet`
              : ""
            : " · Being checked"}
        </strong>{" "}
        <time dateTime={receipt.created_at}>
          {shortDateTime(receipt.created_at)}
        </time>
      </p>
      {paid && !admin && nextStep(detail) && (
        <p className="order-paid-next">{nextStep(detail)}</p>
      )}
      {funding && (
        <p>
          Made up of {cashAndCredit(funding.cash_minor, funding.promo_minor)}.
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
          {admin ? "See it in the customer's wallet" : "See it in your wallet"}
        </Anchor>
      )}
    </article>
  );
}

/** Earlier crypto checkouts keep their own card, in plain state words. */
function LegacyAttempt({ attempt }: { attempt: Attempt }) {
  return (
    <article className="payment-current">
      <h3>Earlier crypto checkout</h3>
      <p>
        {money(attempt.currency, attempt.amount_minor)} ·{" "}
        {attemptState.get(attempt.state) ?? "Being checked"} ·{" "}
        <time dateTime={attempt.created_at}>
          {shortDateTime(attempt.created_at)}
        </time>
      </p>
      {attempt.state !== "settled" && (
        <p>
          Don’t send another payment for this order. Support can check the
          original one.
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
  const wallet = data.attempts.filter((a) => a.route.selection === "wallet");
  const legacy = data.attempts.filter((a) => a.route.selection !== "wallet");
  const Heading = admin ? "h3" : "h2";
  const accepted = wallet.at(-1)?.policy.data;
  // A wallet payment the server has not receipted yet is still being checked.
  const unreceipted = wallet.length > 0 && data.receipts.length === 0;
  return (
    <>
      <Heading>Payment</Heading>
      {data.receipts.map((receipt) => (
        <PaidCard
          key={receipt.id}
          receipt={receipt}
          detail={detail}
          admin={admin}
        />
      ))}
      {unreceipted && (
        <p role="status">We're checking your payment. This takes a moment.</p>
      )}
      {!data.receipts.length && !data.attempts.length && <p>Not paid yet.</p>}
      {legacy.map((attempt) => (
        <LegacyAttempt key={attempt.id} attempt={attempt} />
      ))}
      {!admin && <PaymentRefunds detail={detail} />}
      {accepted && <PaymentTerms policy={accepted} />}
      {(data.receipts.length > 0 || wallet.length > 0) && (
        <Disclosure className="order-pay-disclosure" summary="Receipt details">
          <dl className="order-pay-lines">
            {data.receipts.map((receipt) => (
              <div key={receipt.id}>
                <dt>Receipt ID</dt>
                <dd>
                  <code>{receipt.id}</code>
                </dd>
              </div>
            ))}
            {wallet.map((attempt) => (
              <div key={attempt.id}>
                <dt>Payment ID</dt>
                <dd>
                  <code>{attempt.id}</code>
                </dd>
              </div>
            ))}
            {data.receipts.map((receipt) => (
              <div key={receipt.id + ":time"}>
                <dt>Paid at</dt>
                <dd>
                  <LocalTime value={receipt.created_at} />
                </dd>
              </div>
            ))}
            {data.receipts.map(
              (receipt) =>
                !receiptPaid(receipt) && (
                  <div key={receipt.id + ":state"}>
                    <dt>Status</dt>
                    <dd>Being checked</dd>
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
            Payments are paused. Your order is saved, so you can pay when they
            resume.
          </p>
        )}
      </PayCard>
    );
  }
  return (
    <section className="catalog-section payment-panel" aria-label="Payment">
      {!data && !resource.error && <p role="status">Loading your payment…</p>}
      {!!resource.error && (
        <>
          <ErrorNotice
            error={resource.error}
            message="We couldn't load your payment."
          />
          <Action variant="secondary" onClick={resource.reload}>
            Try again
          </Action>
        </>
      )}
      {data && <PaymentSummary detail={detail} admin={admin} data={data} />}
    </section>
  );
}
