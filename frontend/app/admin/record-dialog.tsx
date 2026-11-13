import { useCallback, type ReactNode, type RefObject } from "react";
import { useSearchParams } from "../portal-router";
import { WorkspaceDialog } from "../ui/detail-dialog";

/**
 * A record kept in the list's URL (`?file=…`, `?access=…`). Admin lists
 * whose rows have no record page of their own (04 §14.1 A) open the row's
 * record view as a Dialog over the list, so the row is still one link and
 * the record can be shared, reloaded and reached with Back.
 */
export function useRecordParam(name: string) {
  const [params, setParams] = useSearchParams();
  const id = params.get(name) ?? "";
  const href = useCallback(
    (value: string) => {
      const next = new URLSearchParams(params);
      next.set(name, value);
      return `?${next.toString()}`;
    },
    [params, name],
  );
  const close = useCallback(() => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete(name);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }, [setParams, name]);
  return { id, href, close };
}

/**
 * The record view for `useRecordParam`. It shows only while the record is
 * on the loaded page; a record that is not (another page, or gone after a
 * refresh) says so instead of guessing.
 */
export function RecordDialog({
  open,
  found,
  title,
  missing,
  onClose,
  fallbackFocus,
  children,
}: {
  open: boolean;
  /** The record is on this page. */
  found: boolean;
  title: string;
  missing: string;
  onClose: () => void;
  fallbackFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  return (
    <WorkspaceDialog
      open={open}
      title={title}
      onClose={onClose}
      {...(fallbackFocus ? { fallbackFocus } : {})}
    >
      {found ? children : <p role="status">{missing}</p>}
    </WorkspaceDialog>
  );
}
