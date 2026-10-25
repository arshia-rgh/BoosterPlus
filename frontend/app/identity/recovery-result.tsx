import { useRef, useState } from "react";
import { MFADialog } from "./mfa-dialog";
import { PrivateCopy } from "./private-copy";
import { Button } from "../ui/primitives";

/** Codes can be reopened only in this mounted page; acknowledgement erases them. */
export function RecoveryResult({
  codes,
  acknowledge,
}: {
  codes: string[];
  acknowledge: () => void;
}) {
  const [open, setOpen] = useState(true);
  const trigger = useRef<HTMLButtonElement>(null);
  const dismiss = () => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  return (
    <>
      <section
        className="mfa-recovery-reminder"
        aria-label="Recovery codes ready"
      >
        <p>
          Your recovery codes are available only on this page. Save them before
          leaving.
        </p>
        <button
          ref={trigger}
          type="button"
          className="ui-button"
          aria-haspopup="dialog"
          onClick={() => {
            setOpen(true);
          }}
        >
          Save recovery codes
        </button>
      </section>
      {open && (
        <MFADialog
          title="Save your recovery codes"
          closeLabel="Close for now"
          dismiss={dismiss}
        >
          <p>
            Save these before leaving this page. Each code works once, after
            email or Google verification. Keep them private.
          </p>
          <ul className="mfa-recovery-codes">
            {codes.map((code) => (
              <li key={code}>
                <code>{code}</code>
              </li>
            ))}
          </ul>
          <PrivateCopy
            value={codes.join("\n")}
            label="Copy codes"
            subject="codes"
          />
          <div className="mfa-dialog-actions">
            <Button
              onClick={() => {
                const pageHeading = trigger.current
                  ?.closest("main")
                  ?.querySelector<HTMLHeadingElement>("h1");
                acknowledge();
                requestAnimationFrame(() => {
                  if (pageHeading?.isConnected) pageHeading.focus();
                });
              }}
            >
              I saved my recovery codes
            </Button>
          </div>
        </MFADialog>
      )}
    </>
  );
}
