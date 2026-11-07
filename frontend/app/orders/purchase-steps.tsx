import "./purchase-steps.css";

/**
 * The two steps of buying a package, shown in the review dialog and again on
 * the payment card so they read as one flow.
 */
export function PurchaseSteps({ current }: { current: "review" | "pay" }) {
  return (
    <ol className="purchase-steps" aria-label="Checkout steps">
      {(
        [
          ["review", "Review"],
          ["pay", "Pay"],
        ] as const
      ).map(([key, label], index) => (
        <li
          key={key}
          aria-current={key === current ? "step" : undefined}
          data-done={current === "pay" && key === "review" ? "true" : undefined}
        >
          <span className="purchase-steps-number" aria-hidden="true">
            {index + 1}
          </span>{" "}
          {label}
        </li>
      ))}
    </ol>
  );
}
