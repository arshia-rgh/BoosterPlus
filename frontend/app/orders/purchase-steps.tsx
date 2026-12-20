import { useEffect, useRef, useState, type ReactNode } from "react";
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

function BackToStep({
  label,
  back,
  lead,
}: {
  label: string;
  back: StepBack;
  /** Drawn inside the control, so its focus ring takes it in (#676). */
  lead?: ReactNode;
}) {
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
      {lead}
      {label}
    </Link>
  ) : (
    <button
      type="button"
      className="purchase-steps-back"
      onClick={back.onClick}
      aria-label={name}
    >
      {lead}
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
  // Below 768 the row scrolls sideways when the text is enlarged; only then
  // is it a tab stop, so keyboard users can scroll it (WCAG 2.1.1; axe
  // scrollable-region-focusable, card #586) without an idle stop elsewhere.
  const list = useRef<HTMLOListElement>(null);
  const [scrolls, setScrolls] = useState(false);
  const key = labels.join("\n");
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const measure = () => {
      // A focused step link shows its clipped label, which can start the row
      // scrolling; keep the stop as it was until focus leaves, so Tab and
      // Shift+Tab meet the same stops (WCAG 2.4.3, card #684).
      if (element.contains(document.activeElement)) return;
      setScrolls(element.scrollWidth > element.clientWidth);
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(measure);
    observer?.observe(element);
    // A step's label can grow (current step, text size) without the row
    // itself changing size.
    for (const item of element.children) observer?.observe(item);
    // After focus has moved on, the label clips again: measure then.
    let frame = 0;
    const left = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    element.addEventListener("focusout", left);
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      element.removeEventListener("focusout", left);
    };
  }, [key]);
  return (
    // `data-step-track`: the hook A's money check uses (H-BT05-1).
    <div className="purchase-stepper" data-step-track>
      {previous !== undefined && previousBack && (
        <p className="purchase-steps-compact-back">
          <BackToStep
            label={displayLabel(previous)}
            back={previousBack}
            lead={<Icon name="arrow-left" size="sm" directional />}
          />
        </p>
      )}
      <ol
        className="purchase-steps"
        ref={list}
        aria-label={name}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scroll container while it scrolls, see above
        tabIndex={scrolls ? 0 : undefined}
      >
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
              <span className="purchase-steps-label">
                {target && i === index - 1 ? (
                  // Phones show this step's back link above the list, so
                  // here it is plain text there: one control per name.
                  <>
                    <span className="purchase-steps-wide">
                      <BackToStep label={displayLabel(label)} back={target} />
                    </span>
                    <span className="purchase-steps-narrow">
                      {displayLabel(label)}
                    </span>
                  </>
                ) : target ? (
                  <BackToStep label={displayLabel(label)} back={target} />
                ) : (
                  displayLabel(label)
                )}
              </span>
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
      // Pay follows the request (canvas Configurator, DESIGN §6.5).
      labels={["Goal", "Details", "Review", "Pay"]}
      current={current}
      back={back}
    />
  );
}
