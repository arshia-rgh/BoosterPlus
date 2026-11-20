import { useI18n } from "../i18n/provider";
import { useId, useRef, useState } from "react";
import { MFADialog } from "./mfa-dialog";
import { PrivateCopy } from "./private-copy";
import { Button } from "../ui/primitives";
import { Icon } from "../ui/icon";

/**
 * Recovery codes (DESIGN §6.9): a separate modal with mono codes, Copy,
 * Download .txt and an acknowledgement checkbox before "Done". Codes can be
 * reopened only in this mounted page; acknowledgement erases them.
 */
export function RecoveryResult({
  codes,
  acknowledge,
}: {
  codes: string[];
  acknowledge: () => void;
}) {
  const { t } = useI18n("identity");
  const id = useId();
  const [open, setOpen] = useState(true);
  const [saved, setSaved] = useState(false);
  const [missing, setMissing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const checkbox = useRef<HTMLInputElement>(null);
  const dismiss = () => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  const download = () => {
    // Only on the owner's explicit click; nothing is stored by PLAYORA.
    const url = URL.createObjectURL(
      new Blob([`${codes.join("\n")}\n`], { type: "text/plain" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "playora-recovery-codes.txt";
    link.click();
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 0);
  };
  return (
    <>
      <section
        className="mfa-recovery-reminder"
        aria-label={t("recoveryResult.recoveryCodesReady", {
          defaultValue: "Recovery codes ready",
        })}
      >
        <p>
          {t("recoveryResult.yourRecoveryCodesAreAvailableOnlyOn", {
            defaultValue:
              "Your recovery codes are available only on this page. Save them before leaving.",
          })}
        </p>
        <button
          ref={trigger}
          type="button"
          className="btn"
          data-variant="secondary"
          aria-haspopup="dialog"
          onClick={() => {
            setOpen(true);
          }}
        >
          {t("recoveryResult.saveRecoveryCodes", {
            defaultValue: "Save recovery codes",
          })}
        </button>
      </section>
      {open && (
        <MFADialog
          title={t("recoveryResult.saveYourRecoveryCodes", {
            defaultValue: "Save your recovery codes",
          })}
          closeLabel={t("recoveryResult.closeRecoveryCodesForNow", {
            defaultValue: "Close recovery codes for now",
          })}
          dismiss={dismiss}
        >
          <p>
            {t("recoveryResult.eachCodeWorksOnceAfterEmailOr", {
              defaultValue:
                "Each code works once, after email or Google verification. Keep them private and save them before leaving this page.",
            })}
          </p>
          <ul className="mfa-recovery-codes">
            {codes.map((code) => (
              <li key={code}>
                <code dir="ltr">{code}</code>
              </li>
            ))}
          </ul>
          <div className="mfa-recovery-tools">
            <PrivateCopy
              value={codes.join("\n")}
              label={t("recoveryResult.copyCodes", {
                defaultValue: "Copy codes",
              })}
              subject="codes"
            />
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              onClick={download}
            >
              <Icon name="tray-arrow-down" />
              {t("recoveryResult.downloadTxt", {
                defaultValue: "Download .txt",
              })}
            </button>
          </div>
          <div className="mfa-recovery-ack">
            <label htmlFor={`${id}-saved`}>
              <input
                ref={checkbox}
                id={`${id}-saved`}
                type="checkbox"
                name="recovery_codes_saved"
                checked={saved}
                aria-invalid={missing || undefined}
                aria-describedby={missing ? `${id}-saved-error` : undefined}
                onChange={(event) => {
                  setSaved(event.target.checked);
                  if (event.target.checked) setMissing(false);
                }}
              />
              {t("recoveryResult.savedCodes", {
                defaultValue: "I saved my recovery codes",
              })}
            </label>
            {missing && (
              <p id={`${id}-saved-error`} className="mfa-recovery-error">
                <Icon name="warning-circle" size="sm" />
                {t("recoveryResult.tickTheBoxOnceYourCodesAre", {
                  defaultValue:
                    "Tick the box once your codes are saved somewhere safe.",
                })}
              </p>
            )}
          </div>
          <div className="mfa-dialog-actions">
            {/* Stays enabled; pressing it early explains what is missing
                (§8.1). */}
            <Button
              onClick={() => {
                if (!saved) {
                  setMissing(true);
                  checkbox.current?.focus();
                  return;
                }
                const pageHeading = trigger.current
                  ?.closest("main")
                  ?.querySelector<HTMLHeadingElement>("h1");
                acknowledge();
                requestAnimationFrame(() => {
                  if (pageHeading?.isConnected) pageHeading.focus();
                });
              }}
            >
              {t("recoveryResult.done", { defaultValue: "Done" })}
            </Button>
          </div>
        </MFADialog>
      )}
    </>
  );
}
