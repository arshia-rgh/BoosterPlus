import { separator } from "../ui/separators";
import { isAmount } from "../ui/money";
import { networkLabel } from "./routes";
import { pillText } from "../ui/list-rows";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import { Action } from "../catalog/controls";
import type { IncomingEvidence } from "./model";

export default function IncomingPaymentEvidence({
  evidence,
  more,
  reconcile,
}: {
  evidence: IncomingEvidence[];
  more: boolean;
  reconcile: (reference: string) => void;
}) {
  return (
    <div className="finance-evidence">
      {!evidence.length && (
        <p>
          No linked provider observation yet. This does not confirm receipt of
          funds.
        </p>
      )}
      {evidence.map((item) => (
        <Disclosure
          key={item.payment_id}
          summary={
            <>
              Provider payment {item.payment_id}
              {separator}
              {item.issue ? "Needs review" : pillText(item.state)}
            </>
          }
        >
          <p>
            Observed amounts are separate from order pricing and settlement.
            Check the order payment history for allocated receipts.
          </p>
          <dl className="account-attributes">
            <div>
              <dt>Provider expected amount</dt>
              <dd>
                {/* AB2 (D1): a provider amount takes the money style. */}
                {item.expected_amount ? (
                  <span
                    className={
                      isAmount(item.expected_amount) ? "money" : undefined
                    }
                  >
                    {item.expected_amount} {item.currency.toUpperCase()}
                  </span>
                ) : (
                  "No matching amount evidence"
                )}
              </dd>
            </div>
            <div>
              <dt>Provider observed received</dt>
              <dd>
                {item.received_amount ? (
                  <span
                    className={
                      isAmount(item.received_amount) ? "money" : undefined
                    }
                  >
                    {item.received_amount} {item.currency.toUpperCase()}
                  </span>
                ) : (
                  "No matching amount evidence"
                )}
              </dd>
            </div>
            <div>
              <dt>Observed network</dt>
              <dd>
                {item.network ? networkLabel(item.network) : "Not reported"}
              </dd>
            </div>
            <div>
              <dt>Provider state</dt>
              <dd>{pillText(item.state)}</dd>
            </div>
            <div>
              <dt>Latest check</dt>
              <dd>
                {item.checked_at ? (
                  <time dateTime={item.checked_at}>
                    <LocalTime value={item.checked_at} />
                  </time>
                ) : (
                  "No completed check"
                )}
              </dd>
            </div>
            <div>
              <dt>Shown observation</dt>
              <dd>
                {item.observed_at ? (
                  <time dateTime={item.observed_at}>
                    <LocalTime value={item.observed_at} />
                  </time>
                ) : (
                  "No observation recorded"
                )}
              </dd>
            </div>
          </dl>
          {item.reading && (
            <p role="status">
              A provider read is in progress. Refresh to check its result.
            </p>
          )}
          {item.issue && (
            <p>
              {item.issue === "provider_unavailable"
                ? "The latest provider check failed. Any amounts shown are from the earlier observation above."
                : `Evidence requires review: ${item.issue.replaceAll("_", " ")}.`}
            </p>
          )}
          <Action
            onClick={() => {
              reconcile(item.payment_id);
            }}
          >
            Use payment {item.payment_id} for reconciliation
          </Action>
        </Disclosure>
      ))}
      {more && (
        <p>
          Only the latest ten linked provider records are shown here. Additional
          records are not included in this view.
        </p>
      )}
    </div>
  );
}
