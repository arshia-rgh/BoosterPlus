import "./buying-steps.css";

/** The four purchase steps, the same on home and How it works (R-074). */
const steps = [
  ["Choose", "Pick a package, an item, an account or a custom climb."],
  ["Details", "Add your game ID and the choices that shape the order."],
  ["Review", "See the exact price and terms before anything is charged."],
  ["Pay", "Pay from your PLAYORA wallet and follow the order live."],
] as const;

/**
 * How buying works: the purchase stepper's node track (DESIGN §6.5).
 * `data-step-track` is the hook A's money check uses (H-BT05-1).
 */
export function BuyingSteps() {
  return (
    <ol className="home-steps" data-step-track>
      {steps.map(([title, body], index) => (
        <li key={title}>
          <span className="home-step-number" aria-hidden="true">
            {index + 1}
          </span>
          <h3>{title}</h3>
          <p>{body}</p>
        </li>
      ))}
    </ol>
  );
}
