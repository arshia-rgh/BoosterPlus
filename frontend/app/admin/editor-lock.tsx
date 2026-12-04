import { createContext, useContext, type ReactNode } from "react";
import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";

/**
 * True on an editor page below 768 (DESIGN §7.4, 04 §14.1 C): the admin is
 * for reading there. Set by the admin shell; false everywhere else.
 */
export const EditorLockContext = createContext(false);

export function useEditorLock() {
  return useContext(EditorLockContext);
}

/**
 * Wraps an editor's form region. While the editor is locked (below 768) the
 * region is not shown at all (R-088): `data-editor-region` is hidden by the
 * admin shell, as are the editor's tabs, so a phone shows the record's
 * summary and the notice card, never a disabled form. Search, filters,
 * reload, Try again and navigation stay outside it. Other editors mark their
 * form regions with the same attribute.
 */
export function EditorLock({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const locked = useEditorLock();
  return (
    <fieldset
      data-editor-region
      className={
        className ? `admin-editor-lock ${className}` : "admin-editor-lock"
      }
      disabled={locked}
    >
      {children}
    </fieldset>
  );
}

/**
 * Round 11 (J2): the notice card for a decision form on a page that stays
 * readable on a phone. It shows only below 768 (`data-phone-only`), where
 * the form itself is hidden (`data-edit-entry`).
 */
export function PhoneEditNote() {
  const { t } = useI18n("ui");
  return (
    <div className="admin-small-screen" role="note" data-phone-only>
      <Icon name="warning-circle" />
      <p>
        <strong>
          {t("editorLock.title", {
            defaultValue: "Editing needs a larger screen.",
          })}
        </strong>{" "}
        {t("editorLock.body", {
          defaultValue: "Open this page on a computer to make changes.",
        })}
      </p>
    </div>
  );
}
