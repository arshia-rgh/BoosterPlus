import { useEffect, useId, useRef, useState } from "react";
import { useI18n } from "../i18n/provider";
import { useDismiss } from "../ui/data-table";

/**
 * R-095: "Remove window" is a 40 px secondary with rose text, and asks
 * first in a small popover. Escape, "Keep" or a click outside closes it and
 * returns focus to the button; only "Remove" removes (the same API call).
 */
export function RemoveWindow({
  disabled,
  remove,
}: {
  disabled: boolean;
  remove: () => void;
}) {
  const { t } = useI18n("fulfillment");
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  // Focus moves into the popover, to the safe choice.
  useEffect(() => {
    if (open) keep.current?.focus();
  }, [open]);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  // Escape (with focus back on the button), a click outside or Tab away.
  useDismiss(
    open,
    () => {
      setOpen(false);
    },
    root,
    trigger,
  );
  return (
    <div className="remove-window" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="button compact secondary remove-window-trigger"
        aria-expanded={open}
        aria-controls={id}
        disabled={disabled}
        onClick={() => {
          setOpen(!open);
        }}
      >
        {t("calendar.removeWindow", { defaultValue: "Remove window" })}
      </button>
      {open && (
        <div
          id={id}
          role="alertdialog"
          aria-labelledby={`${id}-text`}
          className="remove-window-popover"
        >
          <p id={`${id}-text`}>
            {t("removeWindow.confirm", {
              defaultValue:
                "Remove this window? Sessions already confirmed stay.",
            })}
          </p>
          <div className="remove-window-actions">
            <button
              type="button"
              className="button compact secondary"
              ref={keep}
              onClick={close}
            >
              {t("removeWindow.keep", { defaultValue: "Keep" })}
            </button>
            <button
              type="button"
              className="button compact secondary remove-window-confirm"
              onClick={() => {
                setOpen(false);
                remove();
              }}
            >
              {t("removeWindow.remove", { defaultValue: "Remove" })}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
