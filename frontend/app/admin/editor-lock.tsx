import { createContext, useContext, type ReactNode } from "react";

/**
 * True on an editor page below 768 (DESIGN §7.4, 04 §14.1 C): the admin is
 * for reading there. Set by the admin shell; false everywhere else.
 */
export const EditorLockContext = createContext(false);

export function useEditorLock() {
  return useContext(EditorLockContext);
}

/**
 * Wraps an editor's form region. While the editor is locked the fields keep
 * their saved values and stay readable, but cannot be changed or saved.
 * Search, filters, reload, Try again and navigation stay outside it.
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
      className={
        className ? `admin-editor-lock ${className}` : "admin-editor-lock"
      }
      disabled={locked}
    >
      {children}
    </fieldset>
  );
}
