import { useI18n } from "../i18n/provider";
import "./buying-steps.css";

/**
 * How buying works: the purchase stepper's node track (DESIGN §6.5).
 * The four steps are the same on home and How it works (R-074).
 * `data-step-track` is the hook A's money check uses (H-BT05-1).
 */
export function BuyingSteps() {
  const { t } = useI18n("home");
  const steps = [
    [
      t("page.choose", { defaultValue: "Choose" }),
      t("page.pickAPackageAnItemAnAccount", {
        defaultValue: "Pick a package, an item, an account or a custom climb.",
      }),
    ],
    [
      t("page.details", { defaultValue: "Details" }),
      t("page.addYourGameIdAndChoices", {
        defaultValue: "Add your game ID and the choices that shape the order.",
      }),
    ],
    [
      t("page.review", { defaultValue: "Review" }),
      t("page.seeTheExactPriceAndTermsBefore", {
        defaultValue:
          "See the exact price and terms before anything is charged.",
      }),
    ],
    [
      t("page.pay", { defaultValue: "Pay" }),
      t("page.payFromYourPLAYORAWalletAndFollow", {
        defaultValue: "Pay from your PLAYORA wallet and follow the order live.",
      }),
    ],
  ];
  return (
    <ol className="buying-steps" data-step-track>
      {steps.map(([title, body], index) => (
        <li key={index}>
          <span className="buying-step-number" aria-hidden="true">
            {index + 1}
          </span>
          <h3>{title}</h3>
          <p>{body}</p>
        </li>
      ))}
    </ol>
  );
}
