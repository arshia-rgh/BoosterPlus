import { useI18n } from "../i18n/provider";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  FormDialog,
  useFormGuard,
  type DialogConfirmCopy,
} from "../support/forms/dialog";
import "../support/forms/forms.css";
import { PriceLines, type PriceLine } from "../ui/price";
import { DialogsSuspended } from "../ui/primitives/dialog";
import "./purchase-review-dialog.css";

export type ReviewFact = {
  label: string;
  value: ReactNode;
  /** Free text or a composed line, which reads badly in a narrow column. */
  wide?: boolean;
  /** The headline fact: first, ahead of the short ones. */
  lead?: boolean;
};

/** True when the header's item line already says this, so a fact would repeat it. */
export function namedByItem(item: string, value: string | undefined) {
  return !value || item.toLowerCase().includes(value.toLowerCase());
}

/** Facts read as a grid, never as a `·`-joined paragraph. */
export function ReviewFacts({
  facts,
  label,
}: {
  facts: readonly ReviewFact[];
  label?: string;
}) {
  // Long answers take a full row, after the short ones so those pack together.
  const wide = (fact: ReviewFact) =>
    fact.wide === true ||
    (typeof fact.value === "string" &&
      (fact.value.length > 26 || fact.value.includes("\n")));
  return (
    <dl className="purchase-review-facts" aria-label={label}>
      {[
        ...facts.filter((f) => f.lead),
        ...facts.filter((f) => !f.lead && !wide(f)),
        ...facts.filter((f) => !f.lead && wide(f)),
      ].map((fact) => (
        <div key={fact.label} data-wide={wide(fact) ? "true" : undefined}>
          <dt>{fact.label}</dt>
          <dd>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ReviewSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="purchase-review-section" aria-labelledby={id}>
      <div className="purchase-review-section-head">
        <h3 id={id}>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * The summary list (04 §9.1): Subtotal, any Discount or Coupon lines, then the
 * Total. Every figure comes from the server; nothing is computed here. With no
 * reduction there is only the total, which the footer already shows.
 */
export function ReviewSummary({
  currency,
  lines,
  total,
  totalLabel,
}: {
  currency: string;
  lines: readonly PriceLine[];
  total: string;
  totalLabel?: string;
}) {
  const { t } = useI18n("orders");
  if (!lines.length) return null;
  return (
    <div className="purchase-review-summary">
      <PriceLines
        currency={currency}
        lines={[...lines]}
        totalLabel={
          totalLabel ??
          t("purchaseReviewDialog.total", { defaultValue: "Total" })
        }
        total={total}
      />
    </div>
  );
}

// useFormGuard reports to the dialog through context, so it must render inside.
function ReviewGuard({
  busy,
  uncertain,
}: {
  busy: boolean;
  uncertain: boolean;
}) {
  useFormGuard(false, busy, uncertain);
  return null;
}

// Marks the scrolling body while content continues past its lower edge, which
// shows the fade. Opening a disclosure or resizing can change the answer too.
function ReviewScrollCue() {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const body = marker.current?.closest<HTMLElement>(".form-dialog-body");
    if (!body) return;
    const update = () => {
      body.toggleAttribute(
        "data-more",
        body.scrollHeight - body.scrollTop - body.clientHeight > 8,
      );
    };
    update();
    body.addEventListener("scroll", update, { passive: true });
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    observer?.observe(body);
    const content = marker.current?.parentElement;
    if (content) observer?.observe(content);
    return () => {
      body.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, []);
  return <span ref={marker} hidden />;
}

/**
 * The one purchase review shell. Each flow passes content only and keeps its
 * own request keys, price binding, consent and retry logic.
 *
 * The body ends with `summary` (the price lines), the details used and the
 * `consent` (DESIGN §6.9 ConsentCheckbox, its terms box directly above the
 * checkbox). The footer is the step's action bar: `total` and then `children`,
 * which are any errors and the single primary action.
 */
export function PurchaseReviewDialog({
  item,
  title,
  className,
  content,
  buyingTitle,
  stepper,
  close,
  back,
  busy = false,
  uncertain = false,
  uncertainCopy,
  suspended = false,
  loading = false,
  buying,
  buyingAction,
  summary,
  details,
  detailsAction,
  steps,
  nextStep,
  terms,
  consent,
  total,
  children,
}: {
  /** One line naming what is being bought. */
  item?: ReactNode;
  title?: string;
  className?: string;
  buyingTitle?: string;
  /** Progress through this purchase or quote request. */
  stepper?: ReactNode;
  close: () => void;
  /**
   * Returns to the step before this review with the draft kept (04 §9.1
   * "[Continue to payment] [Back]"). Omitted while the order is sending or
   * its result is uncertain.
   */
  back?: (() => void) | undefined;
  busy?: boolean;
  uncertain?: boolean;
  uncertainCopy?: DialogConfirmCopy;
  /** The page needs the top layer, for example for a leave prompt. */
  suspended?: boolean;
  /**
   * A read the body depends on has not answered (Y1). The dialog stays
   * mounted but closed until it has, so its first visible frame already has
   * the whole body and the total is placed once.
   */
  loading?: boolean;
  buying?: ReactNode;
  buyingAction?: ReactNode;
  /** Price lines from the server (Subtotal, Discount, Coupon, Total). */
  summary?: ReactNode;
  details?: ReactNode;
  detailsAction?: ReactNode;
  /** Facts about the terms that are not themselves accepted. */
  terms?: ReactNode;
  /** The ConsentCheckbox, with the accepted terms in its box. */
  consent?: ReactNode;
  total?: ReactNode;
  children: ReactNode;
} & (
  | { nextStep: string; steps?: never; content?: never }
  | {
      steps: readonly [string, string, string];
      nextStep?: never;
      content?: never;
    }
  /** The whole body, for a board that draws its own. */
  | { content: ReactNode; steps?: never; nextStep?: never }
)) {
  const { t } = useI18n("orders");
  const anchor = useRef<HTMLSpanElement>(null);
  // Null until mounted: the server has no document.body to portal into, and
  // ?step=review can server-render an open account review.
  const [originHidden, setOriginHidden] = useState<boolean | null>(null);
  useLayoutEffect(() => {
    const parent = anchor.current?.parentElement;
    if (!parent) return;
    const check = () => {
      setOriginHidden(!!parent.closest("[hidden]"));
    };
    check();
    // A portal does not inherit `hidden`. If the page hides the form this was
    // opened from, such as for request recovery, the modal must not stay on top.
    const observer = new MutationObserver(check);
    for (let node: HTMLElement | null = parent; node; node = node.parentElement)
      observer.observe(node, { attributes: true, attributeFilter: ["hidden"] });
    return () => {
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!originHidden) return;
    // The notice shown in place of the form tried to take focus while this
    // modal still made the page inert, so hand focus over now that it has closed.
    anchor.current?.parentElement
      ?.closest("[hidden]")
      ?.previousElementSibling?.querySelector<HTMLElement>("[tabindex='-1']")
      ?.focus();
  }, [originHidden]);
  // It follows the hidden form itself, above, with its own order of focus.
  return (
    <DialogsSuspended value={false}>
      <span ref={anchor} hidden />
      {originHidden !== null && (
        <FormDialog
          money
          title={
            title ??
            t("purchaseReviewDialog.reviewYourOrder", {
              defaultValue: "Review your order",
            })
          }
          className={
            className ? `purchase-review ${className}` : "purchase-review"
          }
          close={close}
          focusTitle
          suspended={suspended || originHidden || loading}
          confirm={uncertainCopy ? { uncertain: uncertainCopy } : undefined}
          header={
            item === undefined ? undefined : (
              <>
                <p className="purchase-review-item">{item}</p>
                {stepper}
              </>
            )
          }
          footer={
            <div className="purchase-review-foot">
              {total && <div className="purchase-review-total">{total}</div>}
              {children}
              {back && (
                <button
                  type="button"
                  className={`button ${content ? "" : "secondary "}purchase-review-back`}
                  data-variant={content ? "text" : undefined}
                  onClick={back}
                >
                  {t("purchaseReviewDialog.back", { defaultValue: "Back" })}
                </button>
              )}
            </div>
          }
        >
          <ReviewGuard busy={busy} uncertain={uncertain} />
          <ReviewScrollCue />
          {content ?? (
            <>
              <ReviewSection
                title={
                  buyingTitle ??
                  t("purchaseReviewDialog.whatYouReBuying", {
                    defaultValue: "What you’re buying",
                  })
                }
                action={buyingAction}
              >
                {buying}
                {summary}
              </ReviewSection>
              {details && (
                <ReviewSection
                  title={t("purchaseReviewDialog.yourDetails", {
                    defaultValue: "Your details",
                  })}
                  action={detailsAction}
                >
                  {details}
                </ReviewSection>
              )}
              <ReviewSection
                title={t("purchaseReviewDialog.whatHappensNext", {
                  defaultValue: "What happens next",
                })}
              >
                {steps ? (
                  <ol className="purchase-review-steps">
                    {steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                ) : (
                  <p>{nextStep}</p>
                )}
              </ReviewSection>
              {(terms || consent) && (
                <ReviewSection
                  title={t("purchaseReviewDialog.terms", {
                    defaultValue: "Terms",
                  })}
                >
                  {terms}
                  {consent}
                </ReviewSection>
              )}
            </>
          )}
        </FormDialog>
      )}
    </DialogsSuspended>
  );
}
