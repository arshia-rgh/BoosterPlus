import "./purchase-steps.css";

export function paymentPage(id: string) {
  return {
    to: `/orders/${id}?section=payment`,
    state: { focusPayment: true },
  };
}

function StepList({
  labels,
  current,
  name,
}: {
  labels: readonly string[];
  current: string;
  name: string;
}) {
  const index = labels.indexOf(current);
  return (
    <ol className="purchase-steps" aria-label={name}>
      {labels.map((label, i) => (
        <li
          key={label}
          aria-current={i === index ? "step" : undefined}
          data-done={i < index ? "true" : undefined}
        >
          <span className="purchase-steps-number" aria-hidden="true">
            {i + 1}
          </span>{" "}
          {label}
        </li>
      ))}
    </ol>
  );
}

export function PurchaseSteps({ current }: { current: "review" | "pay" }) {
  return (
    <StepList
      name="Checkout steps"
      labels={["Review", "Pay"]}
      current={current === "review" ? "Review" : "Pay"}
    />
  );
}

export function BoostRequestSteps({
  current,
}: {
  current: "Goal" | "Details" | "Review";
}) {
  return (
    <StepList
      name="Configure your boost"
      labels={["Goal", "Details", "Review"]}
      current={current}
    />
  );
}
