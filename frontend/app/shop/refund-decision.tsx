import { Action, Check } from "../catalog/controls";
import { money } from "../ui/price";
import type { ShopRefund } from "./model";

export function NoRefundReview({
  value,
  change,
}: {
  value: boolean;
  change: (value: boolean) => void;
}) {
  return (
    <section>
      <p>
        The customer-facing update must explain the delivery outcome and why
        this action issues no wallet refund. State the current decision without
        implying that a further review is unavailable.
      </p>
      <Check
        name="no_refund_review"
        value={value}
        change={change}
        label="I checked that the customer-facing update explains why this action issues no wallet refund"
      />
    </section>
  );
}

export function RefundDecision({
  quote,
  selected,
  selectedToken,
  change,
  refresh,
}: {
  quote?: ShopRefund | undefined;
  selected: string;
  selectedToken?: string;
  change: (minor: string, token: string) => void;
  refresh: () => void;
}) {
  if (!quote || quote.remaining_minor === "0")
    return (
      <section>
        <p>
          {quote
            ? "No unreserved amount remains for this payment."
            : "A wallet refund amount is unavailable. Review the payment history before issuing a credit."}
        </p>
        <Action variant="secondary" onClick={refresh}>
          Refresh refund amount
        </Action>
        {selected && (
          <Action
            onClick={() => {
              change("", "");
            }}
          >
            Continue without a refund
          </Action>
        )}
      </section>
    );
  return (
    <section>
      <p>Customer wallet · {quote.user_id}</p>
      {!quote.review_token && (
        <p role="status">
          Refresh the refund review before selecting a credit.
        </p>
      )}
      {quote.remaining_cash_minor !== undefined &&
        quote.remaining_promo_minor !== undefined && (
          <p>
            If you select the refund, it will restore{" "}
            {money("USD", quote.remaining_cash_minor)} cash and{" "}
            {money("USD", quote.remaining_promo_minor)} spending credit. Credit
            keeps its original category restrictions.
          </p>
        )}
      <Check
        name="refund"
        label={`Refund the remaining paid amount of ${money("USD", quote.remaining_minor)} to this wallet`}
        value={
          selected === quote.remaining_minor &&
          selectedToken === quote.review_token
        }
        disabled={!quote.review_token}
        change={(v) => {
          change(
            v ? quote.remaining_minor : "",
            v ? (quote.review_token ?? "") : "",
          );
        }}
      />
      {selected &&
        (selected !== quote.remaining_minor ||
          selectedToken !== quote.review_token) && (
          <p role="alert">
            The remaining amount changed. Review it and select the credit again,
            or choose to continue without a refund.
          </p>
        )}
      {selected &&
        (selected !== quote.remaining_minor ||
          selectedToken !== quote.review_token) && (
          <Action
            onClick={() => {
              change("", "");
            }}
          >
            Continue without a refund
          </Action>
        )}
    </section>
  );
}

export function FailureCredit({ quote }: { quote?: ShopRefund | undefined }) {
  return (
    <p>
      {!quote
        ? "Wallet credit information is unavailable. Check Finance."
        : quote.credited_minor !== "0"
          ? `This failure credited ${money("USD", quote.credited_minor)} to customer wallet ${quote.user_id}.`
          : "This failure included no wallet credit."}
    </p>
  );
}
