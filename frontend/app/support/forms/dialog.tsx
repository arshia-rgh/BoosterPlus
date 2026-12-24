import { ConnectionNotice } from "../../ui/connection-notice";
import type { Translator } from "../../i18n/runtime";
import { useI18n } from "../../i18n/provider";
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
import { ignoreHeldEnter } from "../../ui/primitives";
import { Dialog, DialogClose } from "../../ui/primitives/dialog";
import { usePageTitle } from "../../ui/page-header";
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

/** Focus returns to the opener whenever it is still in the page. */
function restoreOpener(opener: Element | null) {
  if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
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
function defaultCopy(
  t: Translator,
): Record<"dirty" | "uncertain", DialogConfirmCopy> {
  return {
    dirty: {
      title: t("support:copy.discardThisDraft", {
        defaultValue: "Discard this draft?",
      }),
      body: t("support:copy.yourUnsentEntriesWillBeCleared", {
        defaultValue: "Your unsent entries will be cleared.",
      }),
      stay: t("support:copy.returnToForm", { defaultValue: "Return to form" }),
      leave: t("support:copy.discardDraft", { defaultValue: "Discard draft" }),
    },
    uncertain: {
      title: t("support:copy.deliveryIsStillUncertain", {
        defaultValue: "Delivery is still uncertain",
      }),
      body: t(
        "support:copy.theFormMayAlreadyHaveBeenSavedReturnToRetryTheSameRequestSafelyClosingDoesNotCancelASavedForm",
        {
          defaultValue:
            "The form may already be saved. Go back to retry it safely. Closing doesn’t cancel a saved form.",
        },
      ),
      stay: t("support:copy.returnToForm", { defaultValue: "Return to form" }),
      leave: t("support:copy.closeAndCheckConversation", {
        defaultValue: "Close and check conversation",
      }),
    },
  };
}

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
/** Gives a footer function the guarded close as a prop, never during render. */
function Footer({
  footer,
  cancel,
}: {
  footer: ReactNode | ((cancel: () => void) => ReactNode);
  cancel: () => void;
}) {
  return typeof footer === "function" ? footer(cancel) : footer;
}

export function FormDialog({
  title,
  close,
  children,
  className,
  confirm: copy,
  header,
  footer,
  focusTitle = false,
  money,
  suspended = false,
  page = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  className?: string | undefined;
  confirm?: Partial<Record<Reason, DialogConfirmCopy>> | undefined;
  header?: ReactNode;
  /** A function gets the guarded close, for a footer Cancel (board `.dlg`). */
  footer?: ReactNode | ((cancel: () => void) => ReactNode);
  focusTitle?: boolean | undefined;
  money?: boolean;
  suspended?: boolean | undefined;
  /**
   * R-081: render the same form as the page itself instead of a modal. The
   * title becomes the page's h1 and there is no close button: the page's
   * own back link and the record's leave guard (RecordDraftBoundary) ask
   * before unsaved work or an upload is left behind.
   */
  page?: boolean;
}) {
  const { t } = useI18n("support");
  const defaults = defaultCopy(t);
  usePageTitle(page ? title : null);
  const navigationBlocked = useRecordNavigationBlocked();
  const titleElement = useRef<HTMLHeadingElement>(null),
    label = useId();
  const [guard, setGuard] = useState({
      dirty: false,
      busy: false,
      uncertain: false,
    }),
    [confirm, setConfirm] = useState<Reason | null>(null);
  const confirmHeading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null),
    foot = useRef<HTMLElement>(null),
    returnFocus = useRef<HTMLElement | null>(null);
  const sticky = header !== undefined || footer !== undefined;
  const busyPrompts = !!copy?.busy;
  useEffect(() => {
    if (confirm) confirmHeading.current?.focus();
  }, [confirm]);
  const update = useCallback((value: typeof guard) => {
    setGuard(value);
  }, []);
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
    const parts = [content.current, foot.current];
    returnFocus.current =
      active instanceof HTMLElement &&
      parts.some((part) => part?.contains(active))
        ? active
        : (parts
            .map((part) =>
              part?.querySelector<HTMLElement>(
                ":is(input:not([type=hidden]),textarea,select,button):enabled,h3[tabindex]",
              ),
            )
            .find(Boolean) ?? null);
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
  // The one close IconButton in every dialog header (§6.4).
  const closeButton = (
    <DialogClose
      label={t("dialog.closeForm", { defaultValue: "Close form" })}
      onClick={requestClose}
      disabled={guard.busy && !busyPrompts}
    />
  );
  if (page)
    return (
      <Guard value={update}>
        <section
          className={["form-page", className ?? ""].filter(Boolean).join(" ")}
          aria-label={title}
        >
          <p
            className="ui-visually-hidden"
            aria-live="polite"
            data-announcer=""
          />
          {header !== undefined && (
            <header
              className="form-page-head"
              hidden={!!confirm}
              inert={!!confirm}
            >
              {header}
            </header>
          )}
          {prompt}
          <div ref={content} hidden={!!confirm} inert={!!confirm}>
            {children}
          </div>
          {footer !== undefined && (
            <footer
              ref={foot}
              className="form-page-foot"
              hidden={!!confirm}
              inert={!!confirm}
            >
              <Footer footer={footer} cancel={requestClose} />
            </footer>
          )}
        </section>
      </Guard>
    );
  return createPortal(
    <Guard value={update}>
      <Dialog
        money={money}
        suspended={navigationBlocked || suspended}
        initialFocus={focusTitle ? titleElement : undefined}
        returnFocus={restoreOpener}
        className={[
          "chat-form-dialog",
          sticky ? "form-dialog-sticky" : "",
          className ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-labelledby={label}
        onCancel={requestClose}
        onKeyDown={(event) => {
          // The way back from the warning may focus a bottom button: an Enter
          // still held must not press it.
          if (
            event.target instanceof Node &&
            foot.current?.contains(event.target)
          )
            ignoreHeldEnter(event);
        }}
      >
        {/* Polite announcements while this modal makes the page inert. */}
        <p
          className="ui-visually-hidden"
          aria-live="polite"
          data-announcer=""
        />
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
            <ConnectionNotice />
            <div className="form-dialog-body">
              {prompt}
              <div ref={content} hidden={!!confirm} inert={!!confirm}>
                {children}
              </div>
            </div>
            {footer !== undefined && (
              <footer
                ref={foot}
                className="form-dialog-foot"
                hidden={!!confirm}
                inert={!!confirm}
              >
                <Footer footer={footer} cancel={requestClose} />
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
            <ConnectionNotice />
            {prompt}
            <div ref={content} hidden={!!confirm} inert={!!confirm}>
              {children}
            </div>
          </>
        )}
      </Dialog>
    </Guard>,
    document.body,
  );
}
