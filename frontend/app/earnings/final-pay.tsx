import { LocalTime } from "../ui/local-time";
import { useCallback, useContext, useId, useRef, useState } from "react";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import MoneyInput from "../catalog/money-input";
import { APIError, post } from "../identity/api";
import { Link } from "../portal-router";
import { FormDialog } from "../support/forms/dialog";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { refreshWallet, usd } from "../wallet/model";
import { earningsSchema, type Earnings } from "./model";

const ended = new Set(["cancelled", "rejected", "expired"]);

/** The accepted amount staff can lower, if the booster ever accepted one. */
export function agreedPay(item: Earnings) {
  if (item.agreement.state === "accepted") return item.agreement.net_minor;
  return item.accepted_agreement?.net_minor ?? "";
}

/** Why final pay applies here, or "" when the normal path does. */
export function finalPayCause(item: Earnings) {
  if (item.released) return "";
  if (ended.has(item.order_state)) return "cancelled";
  if (!item.current) return "replaced";
  // A running order's pay changes only through an offer the booster accepts.
  if (item.settlement_required && item.order_state === "completed")
    return "refunded";
  return "";
}

export const alias = (item: Earnings) => item.booster_name || "The booster";

type Choice = "" | "full" | "part" | "none";

function ChoiceGroup({
  legend,
  value,
  change,
  options,
}: {
  legend: string;
  value: Choice;
  change: (value: Choice) => void;
  options: readonly (readonly [Choice, string])[];
}) {
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const first = useCallback(
    (input: HTMLInputElement | null) => {
      if (input && register)
        return register({ name: "final_choice", id: id + "-0", label: legend });
    },
    [id, legend, register],
  );
  const error = fieldError(validation, "final_choice");
  return (
    <fieldset
      className="catalog-choices final-pay-choices"
      aria-describedby={error ? id + "-error" : undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend>{legend}</legend>
      {options.map(([key, label], index) => (
        <label
          className="catalog-check"
          key={key}
          htmlFor={`${id}-${String(index)}`}
        >
          <input
            ref={index === 0 ? first : undefined}
            id={`${id}-${String(index)}`}
            type="radio"
            name={id}
            checked={value === key}
            onChange={() => {
              change(key);
              validation?.correct("final_choice");
            }}
          />
          {label}
        </label>
      ))}
      {error && (
        <p className="field-error" id={id + "-error"}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Staff set the booster's final pay alone, then pay it out in the same step. */
export function FinalPayPanel({
  item,
  reload,
}: {
  item: Earnings;
  reload: () => void;
}) {
  const agreed = agreedPay(item);
  const name = alias(item);
  const [choice, setChoice] = useState<Choice>("");
  const [part, setPart] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [requestKey] = useState(() => crypto.randomUUID());
  const lock = useRef(false);
  const amount =
    choice === "full"
      ? agreed
      : choice === "none"
        ? "0"
        : choice === "part"
          ? part
          : "";
  const refundPending = item.release_blocks.includes(
    "financial_review_pending",
  );
  const caseOpen = item.release_blocks.includes("service_review_open");
  if (!agreed)
    return (
      <section className="final-pay" aria-labelledby="final-pay-heading">
        <h3 id="final-pay-heading">Set final pay</h3>
        <p>
          {name} never accepted pay for this order, so there is nothing to pay.
          Withdraw the offer instead.
        </p>
      </section>
    );
  const top = BigInt(agreed) - 1n;
  function check() {
    const partValid = /^\d+$/.test(part);
    rejectInvalidFields([
      ...(choice
        ? []
        : [{ path: "final_choice", message: "Choose Full, Part or None." }]),
      ...(choice === "part" && !partValid
        ? [{ path: "net_minor", message: "Enter an amount, such as 8.50." }]
        : choice === "part" && BigInt(part) === 0n
          ? [{ path: "net_minor", message: "For no pay, choose None." }]
          : choice === "part" && BigInt(part) >= BigInt(agreed)
            ? [
                {
                  path: "net_minor",
                  message: `Enter less than ${usd(agreed)}, or choose Full.`,
                },
              ]
            : []),
      ...(reason.trim().length < 10
        ? [{ path: "reason", message: "Write at least 10 characters." }]
        : []),
      ...(note.length > 2000
        ? [{ path: "evidence", message: "Keep this under 2,000 characters." }]
        : []),
    ]);
  }
  async function send() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/admin/finance/booster-earnings/${item.id}/final`,
        {
          version: item.version,
          agreement_id: item.agreement.id,
          refunds_digest: item.refunds_digest ?? "",
          request_key: requestKey,
          net_minor: amount,
          reason,
          evidence: note,
          release: true,
        },
        earningsSchema,
      );
      setConfirming(false);
      refreshWallet();
      reload();
    } catch (cause) {
      setConfirming(false);
      setError(cause);
      if (
        cause instanceof APIError &&
        ["pay_offer_changed", "pay_case_open"].includes(cause.code)
      )
        reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const zero = amount === "0";
  const summary = !choice
    ? ""
    : zero
      ? `${name} gets nothing. Their pay for this order closes.`
      : !/^\d+$/.test(amount)
        ? ""
        : refundPending
          ? `${name} gets ${usd(amount)} once the customer's refund finishes.`
          : `${name} gets ${usd(amount)}, paid to their wallet now.`;
  // While a customer refund is still processing, saving pays nothing yet.
  const later = refundPending && !zero;
  const button =
    !choice || (choice === "part" && !/^\d+$/.test(part))
      ? "Set final pay"
      : zero
        ? "Close with no pay"
        : later
          ? `Set final pay to ${usd(amount)}`
          : `Pay ${usd(amount)}`;
  const fieldless = !(error instanceof APIError && error.issues.length);
  return (
    <ActionFields error={error} busy={busy}>
      <section className="final-pay" aria-labelledby="final-pay-heading">
        <h3 id="final-pay-heading">Set final pay</h3>
        <p className="final-pay-agreed">
          Agreed pay: <span className="money">{usd(agreed)}</span>
        </p>
        {caseOpen ? (
          <p role="alert">
            Close the open case on this order first.{" "}
            <Link to={`/admin/orders/${item.order_id}?section=payment`}>
              Open case
            </Link>
          </p>
        ) : (
          <fieldset disabled={busy}>
            <legend className="sr-only">Final pay</legend>
            <ChoiceGroup
              legend={`How much does ${name} get?`}
              value={choice}
              change={setChoice}
              options={[
                ["full", `Full, ${usd(agreed)}`],
                ["part", "Part"],
                ["none", `None, ${usd("0")}`],
              ]}
            />
            {choice === "part" && (
              <div className="final-pay-part">
                <MoneyInput
                  name="net_minor"
                  label="Amount"
                  currency="USD"
                  precision={2}
                  value={part}
                  change={setPart}
                  help={`From ${usd("1")} to ${usd(top.toString())}.`}
                />
              </div>
            )}
            <Text
              name="reason"
              label="Why (the booster sees this)"
              multiline
              value={reason}
              change={setReason}
              help="At least 10 characters."
              maxLength={2000}
            />
            <Text
              name="evidence"
              label="Staff note (optional)"
              multiline
              value={note}
              change={setNote}
              help="Only staff see this."
            />
            {summary && <p className="final-pay-summary">{summary}</p>}
            {fieldless && <ErrorNotice error={error} />}
            <Action
              onClick={() => {
                try {
                  check();
                  setError(null);
                  setConfirming(true);
                } catch (cause) {
                  setError(cause);
                }
              }}
            >
              {button}
            </Action>
          </fieldset>
        )}
        {confirming && (
          <FormDialog
            money
            title={
              zero
                ? `Close ${name}'s pay with nothing?`
                : later
                  ? `Set ${name}'s final pay to ${usd(amount)}?`
                  : `Pay ${name} ${usd(amount)}?`
            }
            close={() => {
              if (!busy) setConfirming(false);
            }}
          >
            <dl className="final-pay-facts">
              <div>
                <dt>Order</dt>
                <dd>{item.order_id.slice(0, 8)}</dd>
              </div>
              <div>
                <dt>Agreed</dt>
                <dd>{usd(agreed)}</dd>
              </div>
              <div>
                <dt>Final</dt>
                <dd>{usd(amount)}</dd>
              </div>
              <div>
                <dt>Why</dt>
                <dd>{reason}</dd>
              </div>
            </dl>
            <p>
              {later
                ? `It's paid once the customer's refund finishes. ${name} is told the amount and why.`
                : `This can't be undone. ${name} is told the amount and why.`}
            </p>
            <div className="catalog-actions">
              <Action disabled={busy} onClick={() => void send()}>
                {busy
                  ? "Saving…"
                  : zero
                    ? "Close with no pay"
                    : later
                      ? "Save"
                      : "Pay now"}
              </Action>
              <Action
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setConfirming(false);
                }}
              >
                Back
              </Action>
            </div>
          </FormDialog>
        )}
      </section>
    </ActionFields>
  );
}

/** After final pay is set: the booster sees the amount, the agreed amount and why. */
export function FinalPayOutcome({ item }: { item: Earnings }) {
  const amount = item.agreement.net_minor;
  const reason = item.agreement.reason;
  return (
    <section className="final-pay-card" aria-labelledby="final-pay-card">
      <p className="status-chip">Final pay</p>
      <p className="wallet-figure" id="final-pay-card">
        {usd(amount)}
      </p>
      {item.final_from_minor && (
        <p className="quiet">
          Agreed: <span className="money">{usd(item.final_from_minor)}</span>
        </p>
      )}
      <p>
        <strong>Why:</strong> {reason}
      </p>
      <p>
        {item.released ? (
          amount === "0" ? (
            "No pay for this order."
          ) : (
            <>
              Paid to your wallet on{" "}
              <LocalTime value={item.released.released_at} style="date-time" />.{" "}
              <Link to="/booster/wallet">Open wallet</Link>
            </>
          )
        ) : (
          "Not paid yet: we'll pay it once the customer's refund finishes."
        )}
      </p>
    </section>
  );
}
