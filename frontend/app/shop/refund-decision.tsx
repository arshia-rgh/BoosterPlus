import { Action, Check } from "../catalog/controls";
import { money } from "../ui/price";
import type { ShopRefund } from "./model";

export function RefundDecision({
  quote,
  selected,
  change,
  refresh,
}: {
  quote?: ShopRefund | undefined;
  selected: string;
  change: (minor: string) => void;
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
        <Action onClick={refresh}>Refresh refund amount</Action>
        {selected && (
          <Action
            onClick={() => {
              change("");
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
      <Check
        name="refund"
        label={`Refund the remaining paid amount of ${money("USD", quote.remaining_minor)} to this wallet`}
        value={selected === quote.remaining_minor}
        change={(v) => {
          change(v ? quote.remaining_minor : "");
        }}
      />
      {selected && selected !== quote.remaining_minor && (
        <p role="alert">
          The remaining amount changed. Review it and select the credit again,
          or choose to continue without a refund.
        </p>
      )}
      {selected && selected !== quote.remaining_minor && (
        <Action
          onClick={() => {
            change("");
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
