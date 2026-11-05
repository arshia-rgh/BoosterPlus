import { useEffect, useRef, useState } from "react";
import { Anchor } from "../portal-router";
import { Action, Check, ErrorNotice } from "../catalog/controls";
import { post } from "../identity/api";
import type { Detail } from "../orders/model";
import { useResource } from "../orders/resource";
import { money, PriceLines } from "../ui/price";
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
import "./workspace.css";

function Agreement({ policy }: { policy: Policy }) {
  return (
    <details className="payment-policy-disclosure">
      <summary>{policy.label}</summary>
      <div className="payment-policy-disclosure-body">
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
      </div>
    </details>
  );
}

function PayFromWallet({
  detail,
  policy,
  onPaid,
}: {
  detail: Detail;
  policy: { id: string; data: Policy };
  onPaid: () => void;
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
  if (!contract) return null;
  const quote = funding.data;
  const expired = !!quote && new Date(quote.expires_at).getTime() <= now;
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
    !accepted ||
    contract.data.currency !== "USD";
  const pay = async () => {
    if (blocked || lock.current) return;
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
      onPaid();
    } catch (cause) {
      setError(cause);
      setAcceptedToken("");
      wallet.reload();
      funding.reload();
      onPaid();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <fieldset className="payment-current" disabled={busy}>
      <legend>Pay from your wallet</legend>
      <PriceLines
        currency={contract.data.currency}
        lines={contract.data.lines}
        totalLabel="Order total"
        total={contract.data.amount_minor}
        struck={contract.data.price_adjustment?.original_minor}
        percent={contract.data.price_adjustment?.percent_off}
      />
      <ErrorNotice error={wallet.error ?? funding.error ?? error} />
      {(!!wallet.error || !!funding.error || expired) && (
        <Action
          variant="secondary"
          onClick={() => {
            setAcceptedToken("");
            wallet.reload();
            funding.reload();
          }}
        >
          Review current wallet funding
        </Action>
      )}
      {expired && (
        <p role="status">
          This funding review has expired. Review the current split before
          paying.
        </p>
      )}
      {(wallet.loading || funding.loading) && (
        <p role="status">Checking wallet funding…</p>
      )}
      {wallet.data && (
        <dl className="payment-facts">
          <div>
            <dt>Available cash</dt>
            <dd>{usd(wallet.data.available_minor)}</dd>
          </div>
          {quote && (
            <div>
              <dt>Eligible spending credit</dt>
              <dd>{usd(quote.eligible_promo_minor)}</dd>
            </div>
          )}
        </dl>
      )}
      {quote?.sufficient && (
        <div className="wallet-funding-review">
          <h3>How you will pay</h3>
          <dl className="payment-facts">
            <div>
              <dt>Spending credit</dt>
              <dd>{usd(quote.promo_minor)}</dd>
            </div>
            <div>
              <dt>Cash</dt>
              <dd>{usd(quote.cash_minor)}</dd>
            </div>
          </dl>
          <p>
            Eligible spending credit is used first. An approved refund restores
            the original cash and credit restrictions.
          </p>
        </div>
      )}
      {quote?.frozen || wallet.data?.frozen ? (
        <p role="status">
          Your wallet is under review. Contact support before paying.
        </p>
      ) : (
        quote &&
        !funding.loading &&
        !expired &&
        !quote.sufficient && (
          <div>
            <p>
              Your available cash and eligible spending credit do not cover this
              order.
            </p>
            <p>
              <strong>
                Additional cash needed: {usd(quote.shortfall_minor)}.
              </strong>{" "}
              The minimum top-up still applies.
            </p>
            <Anchor
              className="button"
              href={
                "/account/wallet?action=topup&order=" +
                encodeURIComponent(detail.order.id)
              }
            >
              Top up wallet
            </Anchor>
            <p>Once your top-up is confirmed, return here to review and pay.</p>
          </div>
        )
      )}
      <Agreement policy={policy.data} />
      <Check
        name="accept_policy"
        value={accepted}
        change={(value) => {
          setAcceptedToken(value ? (quote?.funding_token ?? "") : "");
        }}
        label="I accept this payment policy, the agreed price and the cash/credit split shown above"
        disabled={busy || submitted || !quote}
      />
      <Action disabled={blocked} onClick={() => void pay()}>
        {submitted
          ? "Payment recorded"
          : busy
            ? "Paying…"
            : "Pay " + usd(contract.data.amount_minor) + " from wallet"}
      </Action>
    </fieldset>
  );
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
  const base = (admin ? "/admin/orders/" : "/orders/") + detail.order.id;
  const resource = useResource(base + "/payments", historySchema);
  const data = resource.data;
  const pending = detail.order.state === "awaiting_payment";
  return (
    <section
      className="catalog-section payment-panel"
      aria-label="Payment and receipts"
    >
      <p className="eyebrow">Order payment</p>
      <h2>Payment and receipts</h2>
      <ErrorNotice error={resource.error} />
      {resource.loading && <p role="status">Loading payment information…</p>}
      {!!resource.error && (
        <Action variant="secondary" onClick={resource.reload}>
          Retry payment information
        </Action>
      )}
      {data &&
        !data.attempts.length &&
        pending &&
        (!data.enabled || data.policy?.data.method !== "wallet") && (
          <p>Checkout is currently unavailable. Your order remains unpaid.</p>
        )}
      {data?.enabled &&
        detail.contract &&
        data.policy?.data.method === "wallet" &&
        !data.attempts.length &&
        pending &&
        !admin && (
          <PayFromWallet
            key={detail.contract.id + ":" + data.policy.id}
            detail={detail}
            policy={data.policy}
            onPaid={() => {
              resource.reload();
              changed();
            }}
          />
        )}
      {data?.attempts.map((a) => (
        <article className="payment-current" key={a.id}>
          <h3>
            {a.route.selection === "wallet"
              ? "Paid from PLAYORA wallet"
              : "Earlier crypto checkout"}
          </h3>
          <p>
            {money(a.currency, a.amount_minor)} · {a.state.replaceAll("_", " ")}{" "}
            ·{" "}
            <time dateTime={a.created_at}>
              {new Date(a.created_at).toLocaleString()}
            </time>
          </p>
          {a.route.selection !== "wallet" && a.state !== "settled" && (
            <p>
              Support can check the original payment. Please do not send another
              payment for this order.
            </p>
          )}
          <Agreement policy={a.policy.data} />
        </article>
      ))}
      {data && (
        <section className="payment-receipts" aria-label="Order receipts">
          <h3>Receipts</h3>
          {!data.receipts.length && (
            <p>No payment has been recorded for this order.</p>
          )}
          {data.receipts.map((r) => (
            <article className="payment-receipt" key={r.id}>
              <strong>
                {r.wallet_funding ? (
                  usd(
                    (
                      BigInt(r.wallet_funding.cash_minor) +
                      BigInt(r.wallet_funding.promo_minor)
                    ).toString(),
                  )
                ) : (
                  <>
                    {r.currency.toUpperCase()} {r.amount}
                  </>
                )}
              </strong>{" "}
              · {r.network === "wallet" ? "PLAYORA wallet" : r.network} ·{" "}
              {r.state}
              {r.wallet_funding && (
                <>
                  <p>
                    Paid with {usd(r.wallet_funding.cash_minor)} cash and{" "}
                    {usd(r.wallet_funding.promo_minor)} spending credit.
                  </p>
                  {(!admin || detail.order.staff?.customer_id) && (
                    <Anchor
                      href={
                        (admin
                          ? `/admin/finance/wallets/${detail.order.staff?.customer_id ?? ""}`
                          : "/account/wallet") +
                        "?entry=" +
                        encodeURIComponent(r.wallet_funding.entry_id)
                      }
                    >
                      View this wallet payment
                    </Anchor>
                  )}
                </>
              )}
              <details>
                <summary>Receipt details</summary>
                <p>{r.id}</p>
                <time dateTime={r.created_at}>
                  {new Date(r.created_at).toLocaleString()}
                </time>
              </details>
            </article>
          ))}
        </section>
      )}
      <Anchor className="text-link" href={base + "?section=messages"}>
        Contact order support
      </Anchor>
    </section>
  );
}
