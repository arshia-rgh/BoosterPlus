import type { Detail } from "./model";

// Confirmation follows the owned server record, never a redirect flag or estimate.
export default function RequestConfirmation({ detail }: { detail: Detail }) {
  const state = detail.order.state;
  if (
    detail.order.kind !== "custom" ||
    detail.contract ||
    !["submitted", "needs_information", "rejected"].includes(state)
  )
    return null;
  return (
    <section className="request-confirmation" aria-label="Request confirmation">
      <p>
        <strong>No payment is due for this request.</strong>
        {state !== "rejected" &&
          " You choose whether to accept the final quote before paying."}
      </p>
    </section>
  );
}
