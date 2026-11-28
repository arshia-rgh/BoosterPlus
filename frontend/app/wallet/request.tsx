import { useEffect, useRef, useState } from "react";
import MoneyInput from "../catalog/money-input";
import { Action, Text } from "../catalog/controls";
import { APIError, errorMessage, post } from "../identity/api";
import { minorAmount } from "../ui/price";
import { useSearchParams } from "../portal-router";
import { ActionFields } from "../ui/action-fields";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { consentIssue } from "../orders/consent-issue";
import {
  refreshWallet,
  topupSchema,
  withdrawalSchema,
  usd,
  type Wallet,
} from "./model";

export function WalletRequest({
  wallet,
  kind,
  complete,
  reload,
  preparing,
  user,
  withdrawing,
  endpoint = "/wallet",
}: {
  wallet: Wallet;
  kind: "topup" | "withdraw";
  complete: (id: string, fresh: boolean) => void;
  preparing: (active: boolean) => void;
  withdrawing: (active: boolean) => void;
  user: string;
  reload: () => void;
  endpoint?: string;
}) {
  const withdraw = kind === "withdraw";
  const [params] = useSearchParams();
  // An order's shortfall opens the top-up prefilled with it (04 §9.2), raised
  // to the minimum top-up when that is higher.
  const [requested] = useState(() => {
    const value = withdraw ? "" : (params.get("amount") ?? "");
    return /^[1-9][0-9]{0,11}$/.test(value) ? value : "";
  });
  const raisedToMinimum =
    !!requested && BigInt(requested) < BigInt(wallet.settings.min_topup_minor);
  const [amount, setAmount] = useState(() =>
    raisedToMinimum ? wallet.settings.min_topup_minor : requested,
  );
  const [fundingAccepted, setFundingAccepted] = useState("");
  const [consentMissing, setConsentMissing] = useState<APIError | null>(null);
  const [address, setAddress] = useState("");
  const [stage, setStage] = useState<"amount" | "address" | "review">("amount");
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [version] = useState(wallet.settings.version);
  const [policy] = useState(wallet.funding_policy);
  const storageKey = user
    ? `playora.wallet.request.${endpoint === "/wallet" ? "" : "booster."}${user}.${kind}`
    : "";
  const [key] = useState(() => {
    try {
      const prior = storageKey && sessionStorage.getItem(storageKey);
      return prior || crypto.randomUUID();
    } catch {
      return crypto.randomUUID();
    }
  });
  const earlier = (withdraw ? wallet.withdrawals : wallet.topups).find(
    (v) => v.request_key === key,
  );
  function track(start: boolean) {
    try {
      if (!storageKey) return;
      if (start) sessionStorage.setItem(storageKey, key);
      else if (sessionStorage.getItem(storageKey) === key)
        sessionStorage.removeItem(storageKey);
    } catch {
      /* The server still enforces idempotency when storage is unavailable. */
    }
  }
  const lock = useRef(false);
  const min = withdraw
    ? wallet.settings.min_withdraw_minor
    : wallet.settings.min_topup_minor;
  const stale =
    version !== wallet.settings.version ||
    (!withdraw && policy?.id !== wallet.funding_policy?.id);
  const route = wallet.routes.find(
    (r) => r.code === "usdtbsc" && r.network === "bsc",
  );
  // The funding tick belongs to these exact terms and this amount.
  const fundingKey = JSON.stringify([policy?.id, version, amount]);
  const fundingAgreed = fundingAccepted === fundingKey;
  if (fundingAccepted && !fundingAgreed) setFundingAccepted("");
  const amountIssue =
    !amount || BigInt(amount) < BigInt(min) || amount === "0"
      ? `Enter at least ${usd(min)}.`
      : withdraw && BigInt(amount) > BigInt(wallet.available_minor)
        ? `You can withdraw up to ${usd(wallet.available_minor)}.`
        : "";
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (stage === "amount" || !heading.current) return;
    const title = heading.current;
    title.focus({ preventScroll: true });
    title.closest("dialog")?.scrollTo({ top: 0, behavior: "instant" });
  }, [stage]);
  function next(value: typeof stage) {
    setStage(value);
    setIssue("");
  }
  async function submit() {
    if (lock.current || stale || (withdraw && (!route || wallet.frozen)))
      return;
    if (!uncertain && amountIssue) {
      setIssue(amountIssue);
      return;
    }
    // Continue stays pressable; a missing tick is named on the checkbox.
    if (!withdraw && !uncertain && !fundingAgreed) {
      setConsentMissing(
        consentIssue(
          "accept_funding",
          "Tick this to accept the funding terms before you continue.",
        ),
      );
      return;
    }
    setIssue("");
    lock.current = true;
    setBusy(true);
    const base = {
      request_key: key,
      amount_minor: amount,
      settings_version: version,
    };
    track(true);
    if (!withdraw) preparing(true);
    else withdrawing(true);
    try {
      const result = withdraw
        ? await post(
            endpoint + "/withdrawals",
            { ...base, currency: "usdtbsc", network: "bsc", address, memo: "" },
            withdrawalSchema,
          )
        : await post(
            endpoint + "/topups",
            { ...base, policy_id: policy?.id },
            topupSchema,
          );
      track(false);
      refreshWallet();
      complete(result.id, true);
    } catch (cause) {
      if (!withdraw) preparing(false);
      else withdrawing(false);
      const unknown = !(cause instanceof APIError) || cause.status >= 500;
      setUncertain(unknown);
      if (!unknown) track(false);
      setIssue(
        unknown
          ? "We couldn’t confirm whether this went through. Check your wallet activity, or check this same request again."
          : cause instanceof APIError && cause.code === "wallet_insufficient"
            ? "Your available balance changed. Review the amount and try again."
            : errorMessage(cause),
      );
      reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (earlier)
    return (
      <section className="account-panel" aria-label="Previous request">
        <h2>Your request was received</h2>
        <p>
          {usd(earlier.amount_minor)} · {earlier.state.replaceAll("_", " ")}
        </p>
        <Action
          onClick={() => {
            track(false);
            complete(earlier.id, false);
          }}
        >
          View this request
        </Action>
      </section>
    );
  return (
    <section
      className="account-panel wallet-form"
      aria-label={withdraw ? "Withdraw funds" : "Top up funds"}
    >
      <h3 tabIndex={-1} ref={heading}>
        {withdraw
          ? stage === "amount"
            ? "Withdrawal amount"
            : stage === "address"
              ? "Withdrawal address"
              : "Review your withdrawal"
          : "Amount to add"}
      </h3>
      {stale && (
        <p role="alert">
          PLAYORA updated the wallet terms. Close this form and start again to
          see the current terms.
        </p>
      )}
      {withdraw && (!route || wallet.frozen) && (
        <p role="alert">
          {wallet.frozen
            ? "Withdrawals are paused while our team reviews your wallet."
            : "Withdrawals are unavailable. Try again later."}
        </p>
      )}
      <fieldset
        disabled={busy || stale || (withdraw && (!route || wallet.frozen))}
      >
        {stage === "amount" && (
          <>
            <fieldset disabled={uncertain}>
              <MoneyInput
                name="amount"
                label={withdraw ? "Amount to withdraw" : "Amount to add"}
                currency="USD"
                value={amount}
                precision={2}
                change={(v) => {
                  setAmount(v);
                  setIssue("");
                }}
              />
            </fieldset>
            <p>
              Minimum <span className="money">{usd(min)}</span>
              {withdraw && (
                <>
                  {" "}
                  · Available{" "}
                  <span className="money">{usd(wallet.available_minor)}</span>
                </>
              )}
            </p>
            {requested && (
              <p className="wallet-prefill">
                {raisedToMinimum
                  ? `Your order needs ${usd(requested)}. The minimum top-up is ${usd(min)}, so the amount is set to that.`
                  : `Set to the ${usd(requested)} your order needs.`}
              </p>
            )}
            {withdraw ? (
              <p>
                Receive 1 USDT for each USD withdrawn on BNB Smart Chain.
                PLAYORA pays the network fee.
              </p>
            ) : (
              <p>
                {wallet.settings.fee_mode === "customer"
                  ? "Your NOWPayments quote includes the processing fee on top of the amount you add."
                  : "PLAYORA pays the NOWPayments processing fee."}{" "}
                {wallet.settings.rate_mode === "fixed"
                  ? "The crypto quote is fixed until it expires."
                  : "The exchange rate may change while the payment is processed."}{" "}
                Your wallet is credited after payment verification.
              </p>
            )}
            {!!amount && !amountIssue && !withdraw && (
              <p>
                Wallet credit after verification <strong>{usd(amount)}</strong>
              </p>
            )}
            {!withdraw && policy && (
              // The funding terms being accepted, never in a disclosure (§6.9).
              <ActionFields error={consentMissing} busy={busy}>
                <ConsentCheckbox
                  name="accept_funding"
                  label="I accept the funding terms for this top-up."
                  terms={<p className="consent-terms-text">{policy.text}</p>}
                  termsTitle={policy.label}
                  binding={fundingKey}
                  changedMessage="The amount or terms changed. Please review and accept again."
                  disabled={uncertain}
                  checked={fundingAgreed}
                  onChange={(checked) => {
                    setFundingAccepted(checked ? fundingKey : "");
                    setConsentMissing(null);
                  }}
                />
              </ActionFields>
            )}
            <Action
              disabled={busy}
              onClick={() => {
                if (amountIssue && !uncertain) setIssue(amountIssue);
                else if (withdraw) next("address");
                else void submit();
              }}
            >
              {busy
                ? "Checking…"
                : uncertain
                  ? "Check same top-up"
                  : withdraw
                    ? "Next"
                    : "Continue to NOWPayments"}
            </Action>
          </>
        )}
        {stage === "address" && (
          <>
            <p>
              Receive <strong>{minorAmount(amount)} USDT</strong> on{" "}
              <strong>BNB Smart Chain (BEP-20)</strong>. Use a receiving address
              that supports USDT on this network.
            </p>
            <Text
              name="address"
              label="BNB Smart Chain receiving address"
              value={address}
              autoComplete="off"
              change={(v) => {
                setAddress(v);
                setIssue("");
              }}
              help="Enter the complete 0x address from the destination wallet."
            />
            <div className="wallet-actions">
              <Action
                variant="secondary"
                onClick={() => {
                  next("amount");
                }}
              >
                Back
              </Action>
              <Action
                onClick={() => {
                  if (
                    !/^0x[0-9a-fA-F]{40}$/.test(address) ||
                    /^0x0{40}$/i.test(address)
                  )
                    setIssue(
                      "Enter a valid 42-character BNB Smart Chain address beginning with 0x.",
                    );
                  else next("review");
                }}
              >
                Review request
              </Action>
            </div>
          </>
        )}
        {stage === "review" && (
          <>
            <dl className="wallet-facts">
              <div>
                <dt>Amount held on request</dt>
                <dd className="money">{usd(amount)}</dd>
              </div>
              <div>
                <dt>You receive</dt>
                <dd>{minorAmount(amount)} USDT on BNB Smart Chain</dd>
              </div>
              <div>
                <dt>Receiving address</dt>
                <dd>
                  <code>{address}</code>
                </dd>
              </div>
              <div>
                <dt>Network fee</dt>
                <dd>Paid by PLAYORA</dd>
              </div>
              <div>
                <dt>Available after request</dt>
                <dd>
                  {amountIssue
                    ? "Check your balance"
                    : usd(
                        (
                          BigInt(wallet.available_minor) - BigInt(amount)
                        ).toString(),
                      )}
                </dd>
              </div>
            </dl>
            <p>
              Our team reviews and sends this withdrawal by hand. Until it is
              sent or released, the amount is held and you can’t spend it. If
              the withdrawal fails, the amount goes back to your available cash.
            </p>
            <div className="wallet-actions">
              <Action
                variant="secondary"
                disabled={uncertain}
                onClick={() => {
                  next("address");
                }}
              >
                Edit request
              </Action>
              <Action disabled={busy} onClick={() => void submit()}>
                {busy
                  ? "Checking…"
                  : uncertain
                    ? "Check same withdrawal"
                    : `Withdraw ${usd(amount)}`}
              </Action>
            </div>
          </>
        )}
        {issue && <p role="alert">{issue}</p>}
      </fieldset>
    </section>
  );
}
