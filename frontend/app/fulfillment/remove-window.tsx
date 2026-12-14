import { useRef, useState } from "react";
import { useI18n } from "../i18n/provider";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";

/**
 * Card #567 (board ProCalendar): a ghost icon button named for its window
 * asks first in a dialog. "Keep", Escape or Close returns focus to the
 * button; only "Remove" removes (the same API call).
 */
export function RemoveWindow({
  label,
  disabled,
  remove,
}: {
  /** The window it removes, for the button's name ("Remove window 3 Dec…"). */
  label: string;
  disabled: boolean;
  remove: () => void;
}) {
  const { t } = useI18n("fulfillment");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="btn work-icon-button"
        data-variant="text"
        aria-label={t("calendar.removeWindowNamed", {
          defaultValue: "Remove window {{window}}",
          window: label,
        })}
        disabled={disabled}
        onClick={() => {
          setOpen(true);
        }}
      >
        <Icon name="x" />
      </button>
      <WorkspaceDialog
        open={open}
        title={t("removeWindow.title", { defaultValue: "Remove this window?" })}
        returnFocus={trigger}
        onClose={() => {
          setOpen(false);
        }}
      >
        <p>
          {t("removeWindow.confirm", {
            defaultValue:
              "Remove this window? Sessions already confirmed stay.",
          })}
        </p>
        <Note tone="info">
          {t("calendar.aWindowWithAFutureConfirmedSession", {
            defaultValue:
              "A window with a future confirmed session cannot be removed until that session is explicitly cancelled.",
          })}
        </Note>
        <div className="catalog-actions">
          <button
            type="button"
            className="btn"
            data-variant="text"
            onClick={() => {
              setOpen(false);
            }}
          >
            {t("removeWindow.keep", { defaultValue: "Keep" })}
          </button>
          <button
            type="button"
            className="btn"
            data-variant="destructive"
            onClick={() => {
              setOpen(false);
              remove();
            }}
          >
            {t("removeWindow.remove", { defaultValue: "Remove" })}
          </button>
        </div>
      </WorkspaceDialog>
    </>
  );
}
