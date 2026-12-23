import { ConnectionNotice } from "./connection-notice";
import { useI18n } from "../i18n/provider";
import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import "./detail-dialog.css";
import { useRecordNavigationBlocked } from "./record-drafts";
import { Dialog } from "./primitives/dialog";
import { moneyText } from "./money-text";

/** A focused workspace detail. Closing retains its mounted draft and data. */
export function WorkspaceDialog({
  open,
  title,
  onClose,
  children,
  busy = false,
  returnFocus,
  fallbackFocus,
  description,
  money,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
  returnFocus?: RefObject<HTMLElement | null>;
  fallbackFocus?: RefObject<HTMLElement | null>;
  description?: ReactNode;
  money?: boolean;
}) {
  const { t } = useI18n("ui");
  const navigationBlocked = useRecordNavigationBlocked();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const label = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!open || !busy || navigationBlocked || !element?.open) return;
    const focused = document.activeElement;
    // Disabling the submitted action can leave native dialog focus on body.
    // Keep keyboard scrolling available without moving a valid focus target.
    if (
      focused === document.body ||
      focused === element ||
      (focused instanceof HTMLElement &&
        element.contains(focused) &&
        focused.matches(":disabled"))
    )
      body.current?.focus({ preventScroll: true });
  }, [open, busy, navigationBlocked]);
  return (
    <Dialog
      money={money}
      ref={dialog}
      open={open}
      // A leave prompt behind the top layer must stay reachable.
      suspended={navigationBlocked}
      className="workspace-detail-dialog"
      aria-labelledby={label}
      initialFocus={heading}
      returnFocus={returnFocus ?? true}
      fallbackFocus={fallbackFocus}
      onCancel={() => {
        if (!busy) onClose();
      }}
    >
      <header className="workspace-detail-header">
        <h2 ref={heading} id={label} tabIndex={-1}>
          {/* R23 (D1): an amount in a title takes the money style. */}
          {moneyText(title)}
        </h2>
        <button
          type="button"
          className="button secondary"
          disabled={busy}
          onClick={onClose}
          aria-label={t("ui:detailDialog.closeTitle", {
            defaultValue: "Close {{title}}",
            title,
          })}
        >
          {t("detailDialog.close", { defaultValue: "Close" })}
        </button>
      </header>
      <ConnectionNotice />
      <div
        ref={body}
        className="workspace-detail-body"
        role="region"
        aria-labelledby={label}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keep the named dialog content keyboard-scrollable while its actions are disabled.
        tabIndex={busy ? 0 : -1}
      >
        {description}
        {children}
      </div>
    </Dialog>
  );
}
