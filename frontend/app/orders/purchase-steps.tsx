import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { Icon } from "../ui/icon";
import "./purchase-steps.css";

export function paymentPage(id: string) {
  return {
    to: `/orders/${id}/payment`,
    state: { focusPayment: true },
  };
}

/**
 * Going back to a completed step: a link when the step has its own URL, or a
 * button when it is a view on the same page. Either way the flow keeps its
 * draft; the caller only offers this where it does.
 */
export type StepBack =
  { to: string; onClick?: never } | { onClick: () => void; to?: never };

function BackToStep({ label, back }: { label: string; back: StepBack }) {
  const { t } = useI18n("orders");
  // The visible step name starts the accessible name (WCAG 2.5.3).
  const name = t("purchaseSteps.goBack", {
    defaultValue: "{{label}} (go back)",
    label,
  });
  return back.to !== undefined ? (
    <Link
      className="purchase-steps-back"
      to={back.to}
      preventScrollReset
      aria-label={name}
    >
      {label}
    </Link>
  ) : (
    <button
      type="button"
      className="purchase-steps-back"
      onClick={back.onClick}
      aria-label={name}
    >
      {label}
    </button>
  );
}

/** The one stepper for every purchase (DESIGN §6.5). */
export function StepList({
  labels,
  current,
  name,
  back = {},
}: {
  labels: readonly string[];
  current: string;
  name: string;
  /** Completed steps that link back, by label (§6.5). */
  back?: Readonly<Record<string, StepBack | undefined>> | undefined;
}) {
  const { t, formatNumber } = useI18n("orders");
  const displayLabel = (label: string) => {
    const known = new Map([
      ["Choose", "choose"],
      ["Details", "details"],
      ["Review", "review"],
      ["Pay", "pay"],
      ["Goal", "goal"],
    ]).get(label);
    return known ? t(`purchaseSteps.${known}`, { defaultValue: label }) : label;
  };
  const index = labels.indexOf(current);
  const targets = new Map(
    Object.entries(back).filter(
      (entry): entry is [string, StepBack] => entry[1] !== undefined,
    ),
  );
  const previous = index > 0 ? labels[index - 1] : undefined;
  const previousBack =
    previous === undefined ? undefined : targets.get(previous);
  return (
    // `data-step-track`: the hook A's money check uses (H-BT05-1).
    <div className="purchase-stepper" data-step-track>
      {/* Phones: one line, a back link to the step before and a progress
          bar. From 768 the list replaces all three. */}
      <p className="purchase-steps-compact">
        {t("purchaseSteps.current", {
          defaultValue: "Step {{step}} of {{total}} · {{label}}",
          step: formatNumber(index + 1),
          total: formatNumber(labels.length),
          label: displayLabel(current),
        })}
      </p>
      {previous !== undefined && previousBack && (
        <p className="purchase-steps-compact-back">
          <Icon name="arrow-left" size="sm" directional />{" "}
          <BackToStep label={displayLabel(previous)} back={previousBack} />
        </p>
      )}
      <progress
        className="purchase-steps-progress"
        aria-hidden="true"
        max={labels.length}
        value={index + 1}
      />
      <ol className="purchase-steps" aria-label={name}>
        {labels.map((label, i) => {
          const target = i < index ? targets.get(label) : undefined;
          return (
            <li
              key={label}
              aria-current={i === index ? "step" : undefined}
              data-done={i < index ? "true" : undefined}
            >
              <span className="purchase-steps-number" aria-hidden="true">
                {formatNumber(i + 1)}
              </span>{" "}
              {target ? (
                <BackToStep label={displayLabel(label)} back={target} />
              ) : (
                displayLabel(label)
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const purchaseSteps = ["Choose", "Details", "Review", "Pay"] as const;

/** Choose → Details → Review → Pay, for shop, packages and accounts (§6.5). */
export function PurchaseSteps({
  current,
  back,
}: {
  current: "choose" | "details" | "review" | "pay";
  /** Completed steps the flow can return to with its draft kept. */
  back?: Partial<Record<"choose" | "details" | "review", StepBack>> | undefined;
}) {
  const { t } = useI18n("orders");
  return (
    <StepList
      name={t("purchaseSteps.checkoutSteps", {
        defaultValue: "Checkout steps",
      })}
      back={
        back && {
          Choose: back.choose,
          Details: back.details,
          Review: back.review,
        }
      }
      labels={purchaseSteps}
      current={
        purchaseSteps.find((label) => label.toLowerCase() === current) ??
        "Review"
      }
    />
  );
}

export function BoostRequestSteps({
  current,
  back,
}: {
  current: "Goal" | "Details" | "Review";
  /** Completed steps the configurator can return to, keeping its draft. */
  back?: Partial<Record<"Goal" | "Details", StepBack>> | undefined;
}) {
  const { t } = useI18n("orders");
  return (
    <StepList
      name={t("purchaseSteps.configureYourBoost", {
        defaultValue: "Configure your boost",
      })}
      labels={["Goal", "Details", "Review"]}
      current={current}
      back={back}
    />
  );
}
