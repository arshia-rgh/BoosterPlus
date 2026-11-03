import { useRef, useState } from "react";
import { Anchor } from "../portal-router";
import { Action, Check, ErrorNotice } from "../catalog/controls";
import { post } from "../identity/api";
import type { Detail } from "../orders/model";
import { useResource } from "../orders/resource";
import { money, PriceLines } from "../ui/price";
import { balanceSchema, refreshWallet, usd } from "../wallet/model";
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
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const contract = detail.contract;
  if (!contract) return null;
  const available = wallet.data ? BigInt(wallet.data.available_minor) : null;
  const remaining =
    available === null ? null : available - BigInt(contract.data.amount_minor);
  const blocked =
    busy ||
    submitted ||
    wallet.loading ||
    !!wallet.error ||
    !wallet.data ||
    wallet.data.frozen ||
    remaining === null ||
    remaining < 0n ||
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
        },
        attemptSchema,
      );
      setSubmitted(true);
      refreshWallet();
      onPaid();
    } catch (cause) {
      setError(cause);
      setAccepted(false);
      wallet.reload();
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
      <ErrorNotice error={wallet.error ?? error} />
      {!!wallet.error && (
        <Action variant="secondary" onClick={wallet.reload}>
          Retry wallet balance
        </Action>
      )}
      {wallet.loading && <p role="status">Checking wallet balance…</p>}
      {wallet.data && (
        <dl className="payment-facts">
          <div>
            <dt>Available in wallet</dt>
            <dd>{usd(wallet.data.available_minor)}</dd>
          </div>
          {remaining !== null && remaining >= 0n && (
            <div>
              <dt>After this purchase</dt>
              <dd>{usd(String(remaining))}</dd>
            </div>
          )}
        </dl>
      )}
      {wallet.data?.frozen ? (
        <p role="status">
          Your wallet is under review. Contact support before paying.
        </p>
      ) : (
        remaining !== null &&
        remaining < 0n && (
          <div>
            <p>
              You need {usd(String(-remaining))} more to pay for this order.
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
        change={setAccepted}
        label="I accept this payment policy and the agreed order price"
        disabled={busy || submitted}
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
        data.policy?.data.method === "wallet" &&
        !data.attempts.length &&
        pending &&
        !admin && (
          <PayFromWallet
            key={(detail.contract?.id ?? "") + ":" + data.policy.id}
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
                {r.currency.toUpperCase()} {r.amount}
              </strong>{" "}
              · {r.network === "wallet" ? "PLAYORA wallet" : r.network} ·{" "}
              {r.state}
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
