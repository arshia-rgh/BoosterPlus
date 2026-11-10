import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  useRecordDraft,
  useRecordNavigationBlocked,
} from "../../ui/record-drafts";
const Guard = createContext<
  | ((state: { dirty: boolean; busy: boolean; uncertain: boolean }) => void)
  | null
>(null);
export function useFormGuard(dirty: boolean, busy: boolean, uncertain = false) {
  const guard = useContext(Guard);
  useRecordDraft(dirty, busy || uncertain);
  useEffect(() => {
    if (!dirty && !busy && !uncertain) return;
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", leave);
    return () => {
      window.removeEventListener("beforeunload", leave);
    };
  }, [dirty, busy, uncertain]);
  useEffect(() => {
    guard?.({ dirty, busy, uncertain });
    return () => guard?.({ dirty: false, busy: false, uncertain: false });
  }, [guard, dirty, busy, uncertain]);
}

/** Close-confirmation copy for one guard reason. */
export type DialogConfirmCopy = {
  title: string;
  body: string;
  /** Primary action that returns to the form. */
  stay: string;
  /** Secondary action that closes the dialog. */
  leave: string;
};
type Reason = "dirty" | "uncertain" | "busy";
const defaults: Record<"dirty" | "uncertain", DialogConfirmCopy> = {
  dirty: {
    title: "Discard this draft?",
    body: "Your unsent entries will be cleared.",
    stay: "Return to form",
    leave: "Discard draft",
  },
  uncertain: {
    title: "Delivery is still uncertain",
    body: "The form may already have been saved. Return to retry the same request safely; closing does not cancel a saved form.",
    stay: "Return to form",
    leave: "Close and check conversation",
  },
};

/**
 * Native modal form dialog. Optional props keep existing chat-form behavior
 * unchanged when omitted:
 * - `className` adds a size/variant class.
 * - `confirm` overrides the close prompt per reason; supplying `busy` lets a
 *   running action ask before closing instead of disabling Close.
 * - `header`/`footer` keep the header and footer visible around a scrolling
 *   body on roomy viewports. Narrow or short viewports scroll the whole dialog.
 * - `focusTitle` moves focus to the title after `showModal`; child effects run
 *   too early to do this themselves.
 * - `suspended` closes the native modal while keeping its contents mounted, so
 *   a page prompt behind the top layer can be reached. Clearing it reopens.
 */
export function FormDialog({
  title,
  close,
  children,
  className,
  confirm: copy,
  header,
  footer,
  focusTitle = false,
  suspended = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  className?: string | undefined;
  confirm?: Partial<Record<Reason, DialogConfirmCopy>> | undefined;
  header?: ReactNode;
  footer?: ReactNode;
  focusTitle?: boolean | undefined;
  suspended?: boolean | undefined;
}) {
  const navigationBlocked = useRecordNavigationBlocked();
  const resumeFocus = useRef<HTMLElement | null>(null);
  const originFocus = useRef<Element | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    titleElement = useRef<HTMLHeadingElement>(null),
    label = useId();
  const [guard, setGuard] = useState({
      dirty: false,
      busy: false,
      uncertain: false,
    }),
    [confirm, setConfirm] = useState<Reason | null>(null);
  const confirmHeading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null),
    returnFocus = useRef<HTMLElement | null>(null);
  const sticky = header !== undefined || footer !== undefined;
  const busyPrompts = !!copy?.busy;
  useEffect(() => {
    if (confirm) confirmHeading.current?.focus();
  }, [confirm]);
  const update = useCallback((value: typeof guard) => {
    setGuard(value);
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (!element || navigationBlocked || suspended) return;
    originFocus.current ??= document.activeElement;
    const previous = originFocus.current;
    element.showModal();
    const resume = resumeFocus.current;
    if (resume?.isConnected && element.contains(resume)) resume.focus();
    else if (focusTitle) titleElement.current?.focus({ preventScroll: true });
    return () => {
      const focused = document.activeElement;
      resumeFocus.current =
        focused instanceof HTMLElement && element.contains(focused)
          ? focused
          : null;
      if (element.open) element.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, [navigationBlocked, suspended, focusTitle]);
  const requestClose = () => {
    if (confirm) return;
    if (guard.busy && !busyPrompts) return;
    const reason: Reason | null =
      guard.busy && busyPrompts
        ? "busy"
        : guard.uncertain
          ? "uncertain"
          : guard.dirty
            ? "dirty"
            : null;
    if (!reason) {
      close();
      return;
    }
    const active = document.activeElement;
    returnFocus.current =
      active instanceof HTMLElement && content.current?.contains(active)
        ? active
        : (content.current?.querySelector<HTMLElement>(
            "input:not([type=hidden]),textarea,select,button,h3[tabindex]",
          ) ?? null);
    setConfirm(reason);
  };
  const override =
    confirm === "busy"
      ? copy?.busy
      : confirm === "uncertain"
        ? copy?.uncertain
        : copy?.dirty;
  const text = confirm
    ? {
        ...(confirm === "uncertain" ? defaults.uncertain : defaults.dirty),
        ...override,
      }
    : null;
  const prompt = text ? (
    <section role="alert" className="form-dialog-confirm">
      <h3 ref={confirmHeading} tabIndex={-1}>
        {text.title}
      </h3>
      <p>{text.body}</p>
      <div className="form-actions">
        <button
          type="button"
          className="button"
          onClick={() => {
            setConfirm(null);
            requestAnimationFrame(() => returnFocus.current?.focus());
          }}
        >
          {text.stay}
        </button>
        <button type="button" className="chat-text-button" onClick={close}>
          {text.leave}
        </button>
      </div>
    </section>
  ) : null;
  const closeButton = (
    <button
      type="button"
      className="chat-text-button"
      onClick={requestClose}
      disabled={guard.busy && !busyPrompts}
      aria-label="Close form"
    >
      Close ×
    </button>
  );
  return createPortal(
    <Guard value={update}>
      <dialog
        ref={dialog}
        className={[
          "chat-form-dialog",
          sticky ? "form-dialog-sticky" : "",
          className ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-labelledby={label}
        onCancel={(event) => {
          event.preventDefault();
          requestClose();
        }}
      >
        {sticky ? (
          <>
            <header className="form-dialog-head">
              <div className="form-dialog-title">
                <h2
                  id={label}
                  ref={titleElement}
                  tabIndex={focusTitle ? -1 : undefined}
                >
                  {title}
                </h2>
                {closeButton}
              </div>
              {header !== undefined && (
                <div hidden={!!confirm} inert={!!confirm}>
                  {header}
                </div>
              )}
            </header>
            <div className="form-dialog-body">
              {prompt}
              <div ref={content} hidden={!!confirm} inert={!!confirm}>
                {children}
              </div>
            </div>
            {footer !== undefined && (
              <footer
                className="form-dialog-foot"
                hidden={!!confirm}
                inert={!!confirm}
              >
                {footer}
              </footer>
            )}
          </>
        ) : (
          <>
            <header>
              <h2
                id={label}
                ref={titleElement}
                tabIndex={focusTitle ? -1 : undefined}
              >
                {title}
              </h2>
              {closeButton}
            </header>
            {prompt}
            <div ref={content} hidden={!!confirm} inert={!!confirm}>
              {children}
            </div>
          </>
        )}
      </dialog>
    </Guard>,
    document.body,
  );
}
