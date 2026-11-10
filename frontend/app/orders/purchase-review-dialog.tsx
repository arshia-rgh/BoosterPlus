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
 * The footer takes `total` and then `children`, which are the consent, any
 * errors and the single primary action, in that order.
 */
export function PurchaseReviewDialog({
  item,
  title = "Review your order",
  buyingTitle = "What you’re buying",
  stepper,
  close,
  busy = false,
  uncertain = false,
  uncertainCopy,
  suspended = false,
  buying,
  buyingAction,
  details,
  detailsAction,
  steps,
  nextStep,
  terms,
  total,
  children,
}: {
  /** One line naming what is being bought. */
  item: ReactNode;
  title?: string;
  buyingTitle?: string;
  /** Progress through this purchase or quote request. */
  stepper?: ReactNode;
  close: () => void;
  busy?: boolean;
  uncertain?: boolean;
  uncertainCopy?: DialogConfirmCopy;
  /** The page needs the top layer, for example for a leave prompt. */
  suspended?: boolean;
  buying: ReactNode;
  buyingAction?: ReactNode;
  details?: ReactNode;
  detailsAction?: ReactNode;
  terms?: ReactNode;
  total?: ReactNode;
  children: ReactNode;
} & (
  | { nextStep: string; steps?: never }
  | { steps: readonly [string, string, string]; nextStep?: never }
)) {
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
  return (
    <>
      <span ref={anchor} hidden />
      {originHidden !== null && (
        <FormDialog
          title={title}
          className="purchase-review"
          close={close}
          focusTitle
          suspended={suspended || originHidden}
          confirm={uncertainCopy ? { uncertain: uncertainCopy } : undefined}
          header={
            <>
              <p className="purchase-review-item">{item}</p>
              {stepper}
            </>
          }
          footer={
            <div className="purchase-review-foot">
              {total && <div className="purchase-review-total">{total}</div>}
              {children}
            </div>
          }
        >
          <ReviewGuard busy={busy} uncertain={uncertain} />
          <ReviewScrollCue />
          <ReviewSection title={buyingTitle} action={buyingAction}>
            {buying}
          </ReviewSection>
          {details && (
            <ReviewSection title="Your details" action={detailsAction}>
              {details}
            </ReviewSection>
          )}
          <ReviewSection title="What happens next">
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
          {terms && <ReviewSection title="Terms">{terms}</ReviewSection>}
        </FormDialog>
      )}
    </>
  );
}
