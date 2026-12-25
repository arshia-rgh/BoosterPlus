import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Check, ErrorNotice, Text } from "../catalog/controls";
import { APIError } from "../identity/api";
import { useI18n } from "../i18n/provider";
import { localizedText } from "../i18n/message";
import { useActionValidation } from "../ui/action-validation";
import { FieldValidation, type FieldIssue } from "../ui/form-validation";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { canReceiveFocus, Dialog } from "../ui/primitives/dialog";

export type Decision = { request_key: string; reason: string; checked: true };

/** One money decision about a top-up payment: a reason, a tick, one request. */
export function DecisionDialog({
  title,
  about,
  reasonLabel,
  checkLabel,
  confirm,
  confirming,
  refusals,
  send,
  reload,
  section,
  close,
}: {
  title: string;
  about: string;
  reasonLabel: string;
  checkLabel: string;
  confirm: string;
  confirming: string;
  /** Answers after which this window can only be closed, in its own words. */
  refusals: Map<string, string>;
  send: (decision: Decision) => Promise<void>;
  reload: () => void;
  /** Takes the focus once the button that opened this window is gone. */
  section: RefObject<HTMLElement | null>;
  close: () => void;
}) {
  const { t } = useI18n("wallet");
  // One key for this window: a repeat after a lost answer is the same decision.
  const [key] = useState(() => crypto.randomUUID());
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  // Once decided, the button that opened this window goes away.
  const decided = useRef(false);
  const back = useRef<HTMLButtonElement>(null);
  const form = useActionValidation();
  const note = useId();
  const refusal =
    error instanceof APIError ? refusals.get(error.code) : undefined;
  const ended = !!refusal;
  useEffect(() => {
    // The confirm button is gone; keep the focus inside the window.
    if (ended) back.current?.focus();
  }, [ended]);
  async function decide() {
    if (lock.current) return;
    const issues: FieldIssue[] = [];
    if (reason.trim().length < 10)
      issues.push({
        path: "reason",
        message: localizedText("wallet:paymentReview.shortReason", {
          defaultValue: "Write at least 10 characters.",
        }),
      });
    if (!checked)
      issues.push({
        path: "checked",
        message: localizedText("ui:consentCheckbox.tickThisBoxToContinue", {
          defaultValue: "Tick this box to continue.",
        }),
      });
    if (!form.check(issues)) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await send({ request_key: key, reason: reason.trim(), checked: true });
      decided.current = true;
      close();
      reload();
    } catch (cause) {
      setError(cause);
      // Read what changed before the decision is offered again.
      if (cause instanceof APIError && refusals.has(cause.code)) {
        decided.current = true;
        reload();
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog
      size="md"
      money
      className="staff-dialog"
      title={title}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus="heading"
      returnFocus={(opener) => {
        if (!decided.current && canReceiveFocus(opener)) opener.focus();
        else {
          section.current?.focus({ preventScroll: true });
          // The result may have pushed it off a small screen.
          if (typeof section.current?.scrollIntoView === "function")
            section.current.scrollIntoView({ block: "nearest" });
        }
      }}
      onCancel={() => {
        if (!busy) close();
      }}
    >
      <p className="staff-muted" id={note}>
        {about}
      </p>
      <FieldValidation value={form.validation}>
        <fieldset
          className="finance-form"
          disabled={busy || ended}
          aria-describedby={note}
        >
          <Text
            name="reason"
            label={reasonLabel}
            multiline
            value={reason}
            change={setReason}
            maxLength={2000}
            help={t("paymentReview.reasonHelp", {
              defaultValue: "Only staff see this. At least 10 characters.",
            })}
          />
          <Check
            name="checked"
            label={checkLabel}
            value={checked}
            change={setChecked}
          />
        </fieldset>
      </FieldValidation>
      {refusal ? (
        <Note tone="danger">{refusal}</Note>
      ) : (
        <ErrorNotice error={error} />
      )}
      <div className="staff-dialog-foot">
        <button
          ref={back}
          type="button"
          className="btn"
          data-variant="quiet"
          disabled={busy}
          onClick={close}
        >
          {ended
            ? t("ui:detailDialog.close", { defaultValue: "Close" })
            : t("paymentReview.back", { defaultValue: "Back" })}
        </button>
        {!ended && (
          <Button
            className="btn"
            onClick={() => void decide()}
            busy={busy}
            busyLabel={confirming}
          >
            {confirm}
          </Button>
        )}
      </div>
    </Dialog>
  );
}
