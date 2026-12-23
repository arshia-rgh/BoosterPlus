import { ConnectionNotice } from "../ui/connection-notice";
import { useI18n } from "../i18n/provider";
import { useId, useRef, useState, type ReactNode } from "react";
import { Dialog } from "../ui/primitives/dialog";
import "./email-recovery-dialog.css";

/**
 * Account recovery from the sign-in card: "Can’t sign in?" in the footer row
 * (SignIn, ProLogin) or the admin board's "Request account recovery" ghost
 * button (AdmLogin).
 */
export function EmailRecoveryDialog({
  children,
  label,
  ghost = false,
}: {
  children: ReactNode;
  label: string;
  ghost?: boolean;
}) {
  const { t } = useI18n("identity");
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={ghost ? "btn" : "email-recovery-trigger"}
        data-variant={ghost ? "text" : undefined}
        data-size={ghost ? "sm" : undefined}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        {label}
      </button>
      <Dialog
        ref={dialog}
        open={open}
        className="email-recovery-dialog"
        aria-labelledby={titleId}
        initialFocus="first-field"
        onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }}
      >
        <header className="email-recovery-heading">
          <h2 id={titleId}>
            {t("emailRecoveryDialog.recoverYourAccount", {
              defaultValue: "Recover your account",
            })}
          </h2>
          <button
            type="button"
            className="email-recovery-close"
            onClick={() => dialog.current?.close()}
            aria-label={t("emailRecoveryDialog.closeAccountRecovery", {
              defaultValue: "Close account recovery",
            })}
          >
            {t("emailRecoveryDialog.close", { defaultValue: "Close" })}{" "}
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <ConnectionNotice />
        {children}
      </Dialog>
    </>
  );
}
