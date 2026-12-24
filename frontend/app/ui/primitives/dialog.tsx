import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type DialogHTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";
import { ConnectionNotice } from "../connection-notice";
import { DialogOpen } from "../connection-notice-store";
import { Icon } from "../icon";
import "./dialog.css";

/** Standard widths (DESIGN §6.4): 420, 560 and 760 px. */
export type DialogSize = "sm" | "md" | "lg";

type FocusTarget = RefObject<HTMLElement | null>;
/**
 * Where focus goes after the dialog closes: `true` returns it to the control
 * that opened the dialog, a ref names a preferred target, and a function
 * takes over the return itself (it receives the opener).
 */
export type DialogReturnFocus =
  boolean | FocusTarget | ((opener: Element | null) => void);

/**
 * Around a part of the page that hides itself for a while. A hidden modal still
 * makes the whole page inert, so the dialogs inside step aside meanwhile.
 */
export const DialogsSuspended = createContext(false);

const FIELD =
  "input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)";

/** Whether returning focus to `target` would land on a usable control. */
export function canReceiveFocus(
  target: Element | null | undefined,
): target is HTMLElement {
  return (
    target instanceof HTMLElement &&
    target.isConnected &&
    target !== document.body &&
    target !== document.documentElement &&
    !target.matches(":disabled") &&
    !target.closest("[hidden], [inert], dialog:not([open])")
  );
}

function focusInitial(
  element: HTMLDialogElement,
  initial: FocusTarget | "heading" | "first-field" | undefined,
) {
  if (initial === undefined) return;
  if (initial === "first-field") {
    element.querySelector<HTMLElement>(FIELD)?.focus();
    return;
  }
  const target =
    initial === "heading"
      ? element.querySelector<HTMLElement>("h1, h2, h3, h4")
      : initial.current;
  target?.focus({ preventScroll: true });
}

/** When each open dialog was opened; one that steps aside keeps its turn. */
const turns = new WeakMap<Element, number>();
let turn = 0;

/**
 * showModal() always puts a dialog on top. One that comes back goes under
 * those opened after it, and they keep the focus (#936, #994).
 */
function showInTurn(element: HTMLDialogElement, focus: () => void) {
  const turnOf = (dialog: Element) => turns.get(dialog) ?? 0;
  const above = [
    ...document.querySelectorAll<HTMLDialogElement>("dialog[open]"),
  ]
    .filter((other) => turnOf(other) > turnOf(element))
    .sort((a, b) => turnOf(a) - turnOf(b));
  const answering = document.activeElement;
  element.showModal();
  // showModal() moves the focus itself.
  focus();
  for (const other of above) {
    other.close();
    other.showModal();
  }
  if (above.length && answering instanceof HTMLElement) answering.focus();
}

export type DialogProps = Omit<
  DialogHTMLAttributes<HTMLDialogElement>,
  "open" | "onCancel" | "title"
> & {
  /** The native element, for callers that read or close it directly. */
  ref?: RefObject<HTMLDialogElement | null> | undefined;
  /** Logical open state. Closing returns focus (see `returnFocus`). */
  open?: boolean | undefined;
  /**
   * Temporarily leaves the top layer while staying logically open (a page
   * prompt must be reachable). Reopening resumes focus where it was.
   */
  suspended?: boolean | undefined;
  /**
   * Escape. When set, the native close is prevented and this decides; when
   * omitted Escape closes the dialog natively and `onClose` reports it.
   */
  onCancel?: (() => void) | undefined;
  /** Focus after opening: a ref, the first heading, or the first field. */
  initialFocus?: FocusTarget | "heading" | "first-field" | undefined;
  returnFocus?: DialogReturnFocus | undefined;
  /** Used when the return target is gone, disabled or hidden. */
  fallbackFocus?: FocusTarget | undefined;
  size?: DialogSize | undefined;
  /** Monetary figures stay fully visible and stationary when the dialog opens. */
  money?: boolean | undefined;
  /** Renders the standard header: title plus the close IconButton (§6.4). */
  title?: ReactNode | undefined;
  /** Accessible name of the header close button. */
  closeLabel?: string | undefined;
  closeDisabled?: boolean | undefined;
  children?: ReactNode;
};

/**
 * The one owner of native modal dialogs (DESIGN §6.4, §8.3). It calls
 * `showModal()`/`close()`, moves focus in on open, handles Escape and returns
 * focus to the opener. Native modality supplies the top layer, the inert page
 * and the focus trap; feature classes keep their own sizes and scroll rules.
 */
export function Dialog({
  ref,
  open = true,
  suspended: aside = false,
  onCancel,
  initialFocus,
  returnFocus = false,
  fallbackFocus,
  size,
  money,
  title,
  closeLabel = "Close",
  closeDisabled = false,
  children,
  ...props
}: DialogProps) {
  const suspended = useContext(DialogsSuspended) || aside;
  const own = useRef<HTMLDialogElement>(null);
  const dialog = ref ?? own;
  const titleId = useId();
  const opener = useRef<Element | null>(null);
  const resume = useRef<HTMLElement | null>(null);
  const focused = useRef<Element | null>(null);
  const shown = open && !suspended;
  const options = useRef({ initialFocus, returnFocus, fallbackFocus, shown });
  useLayoutEffect(() => {
    options.current = { initialFocus, returnFocus, fallbackFocus, shown };
  });
  useEffect(() => {
    const element = dialog.current;
    if (!open) {
      opener.current = null;
      resume.current = null;
      return;
    }
    if (suspended || !element) return;
    if (!opener.current) {
      opener.current = document.activeElement;
      turns.set(element, ++turn);
    }
    const origin = opener.current;
    const focus = () => {
      const resumed = resume.current;
      if (resumed?.isConnected && element.contains(resumed)) resumed.focus();
      else focusInitial(element, options.current.initialFocus);
    };
    if (element.open) focus();
    else showInTurn(element, focus);
    return () => {
      const focused = document.activeElement;
      resume.current =
        focused instanceof HTMLElement && element.contains(focused)
          ? focused
          : null;
      // An unmounted dialog has already left the top layer.
      if (element.isConnected && element.open) element.close();
      const { returnFocus: back, fallbackFocus: fallback } = options.current;
      if (back === false) return;
      if (typeof back === "function") {
        back(origin);
        return;
      }
      const target = back === true ? origin : (back.current ?? origin);
      if (canReceiveFocus(target)) target.focus();
      else if (fallback?.current?.isConnected) fallback.current.focus();
    };
  }, [open, suspended, dialog]);
  /**
   * Browsers let a page refuse Escape once; the next one in a row closes the
   * dialog whatever the page says. If its owner still has it open, it comes
   * back before the next frame, with the focus where it was.
   */
  const comeBack = (element: HTMLDialogElement) => {
    const closed = new MutationObserver(() => {
      closed.disconnect();
      if (!options.current.shown || !element.isConnected || element.open)
        return;
      const target = focused.current;
      showInTurn(element, () => {
        if (canReceiveFocus(target)) target.focus();
        else focusInitial(element, options.current.initialFocus);
      });
    });
    closed.observe(element, { attributeFilter: ["open"] });
  };
  const labelled =
    title !== undefined &&
    props["aria-label"] === undefined &&
    props["aria-labelledby"] === undefined;
  return (
    <dialog
      {...props}
      ref={dialog}
      data-size={size}
      data-money-dialog={money || undefined}
      aria-labelledby={labelled ? titleId : props["aria-labelledby"]}
      onFocus={(event) => {
        props.onFocus?.(event);
        focused.current = event.target;
      }}
      onCancel={(event) => {
        const element = event.currentTarget;
        // Those of a file field or a dialog inside arrive here too.
        if (!onCancel || event.target !== element) return;
        event.preventDefault();
        onCancel();
        if (!event.cancelable && element.open) comeBack(element);
      }}
      onClose={(event) => {
        const element = event.currentTarget;
        // Still open, it came back: for its owner it never closed.
        if (event.target === element && !element.open) props.onClose?.(event);
      }}
    >
      <DialogOpen value={shown}>
        {title !== undefined && (
          <>
            <header className="dialog-header">
              <h2 id={titleId} tabIndex={-1}>
                {title}
              </h2>
              <DialogClose
                label={closeLabel}
                disabled={closeDisabled}
                onClick={() => {
                  if (onCancel) onCancel();
                  else dialog.current?.close();
                }}
              />
            </header>
            <ConnectionNotice />
          </>
        )}
        {children}
      </DialogOpen>
    </dialog>
  );
}

/** The dialog header's close IconButton: the sprite `x` and a name (§6.2). */
export function DialogClose({
  label,
  className = "dialog-close",
  ...props
}: Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label" | "children" | "type"
> & { label: string }) {
  return (
    <button {...props} type="button" className={className} aria-label={label}>
      <Icon name="x" />
    </button>
  );
}
