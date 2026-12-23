import { ConnectionNotice } from "./connection-notice";
import { useI18n } from "../i18n/provider";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useBlocker } from "../portal-router";
import { Dialog } from "./primitives/dialog";
import "./leave-prompt.css";
const Drafts = createContext<
  | ((key: string, value: { dirty: boolean; busy: boolean } | null) => void)
  | null
>(null);
const NavigationBlocked = createContext(false);
/** Lets an embedded editor register with its surrounding guard without a second router blocker. */
export function useHasRecordDraftBoundary() {
  return useContext(Drafts) !== null;
}
/** Focused reviews suspend their native modal while the record's leave guard is active. */
export function useRecordNavigationBlocked() {
  return useContext(NavigationBlocked);
}
/** One leave guard owns all kept-mounted local sections of a record. */
export function RecordDraftBoundary({
  children,
  description: suppliedDescription,
  pendingDescription: suppliedPendingDescription,
  queryKeys = [],
  scope,
}: {
  children: ReactNode;
  /** The record's name. The prompt's words no longer name it (round 8). */
  record?: string;
  description?: string;
  pendingDescription?: string;
  queryKeys?: string[];
  /**
   * Paths that are all this record (its sub-routes, such as Finance views):
   * moving between two of them keeps the record mounted, so it is not
   * leaving. Without it, any path change is leaving.
   */
  scope?: (pathname: string) => boolean;
}) {
  const { t } = useI18n("ui");
  const description =
    suppliedDescription ??
    t("ui:recordDrafts.description", {
      defaultValue:
        "Order sections keep unsent messages and delivery updates. Leaving this order discards them.",
    });
  const pendingDescription =
    suppliedPendingDescription ??
    t("ui:recordDrafts.pending", {
      defaultValue:
        "An action is still running. Stay here until it finishes, or follow its recovery steps before you leave.",
    });
  const [drafts, setDrafts] = useState<
    Record<string, { dirty: boolean; busy: boolean }>
  >({});
  // D4: the router asks the blocker on Back as soon as it happens. State
  // reaches it only after two effect passes, so a Back just after typing
  // left before the guard knew. The blocker reads this, kept current in the
  // drafts' layout effects, in the same task as the edit.
  const live = useRef<Record<string, { dirty: boolean; busy: boolean }>>({});
  const [update] = useState(
    () => (key: string, value: { dirty: boolean; busy: boolean } | null) => {
      if (value) live.current = { ...live.current, [key]: value };
      else
        live.current = Object.fromEntries(
          Object.entries(live.current).filter(([name]) => name !== key),
        );
      setDrafts((old) => {
        const next = { ...old };
        if (value) Object.assign(next, { [key]: value });
        else
          return Object.fromEntries(
            Object.entries(next).filter(([name]) => name !== key),
          );
        return next;
      });
    },
  );
  const dirty = Object.values(drafts).some((v) => v.dirty || v.busy),
    busy = Object.values(drafts).some((v) => v.busy);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      Object.values(live.current).some((v) => v.dirty || v.busy) &&
      ((currentLocation.pathname !== nextLocation.pathname &&
        !(scope?.(currentLocation.pathname) && scope(nextLocation.pathname))) ||
        queryKeys.some(
          (key) =>
            new URLSearchParams(currentLocation.search).get(key) !==
            new URLSearchParams(nextLocation.search).get(key),
        )),
  );
  const id = useId();
  useEffect(() => {
    if (!dirty) return;
    const prevent = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [dirty]);
  return (
    <NavigationBlocked.Provider value={blocker.state === "blocked"}>
      <Drafts.Provider value={update}>
        {/* Round 8 (F6): the leave prompt is a modal alert dialog (focus
            moves in and stays; Escape stays on the page). "Stay" is the one
            primary; leaving is secondary with danger text. */}
        {blocker.state === "blocked" && (
          <Dialog
            role="alertdialog"
            className="leave-prompt"
            size="sm"
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-body`}
            initialFocus="heading"
            returnFocus
            onCancel={() => {
              blocker.reset();
            }}
          >
            <h2 id={`${id}-title`} tabIndex={-1}>
              {t("ui:recordDrafts.leaveTitle", {
                defaultValue: "Leave without saving these changes?",
              })}
            </h2>
            <ConnectionNotice />
            <div id={`${id}-body`}>
              <p>{description}</p>
              {busy && <p>{pendingDescription}</p>}
            </div>
            <div className="leave-prompt-actions">
              <button
                type="button"
                className="btn"
                data-variant="primary"
                onClick={() => {
                  blocker.reset();
                }}
              >
                {t("ui:recordDrafts.stayButton", { defaultValue: "Stay" })}
              </button>
              <button
                type="button"
                className="btn leave-prompt-leave"
                data-variant="secondary"
                disabled={busy}
                onClick={() => {
                  blocker.proceed();
                }}
              >
                {t("ui:recordDrafts.leaveWithoutSaving", {
                  defaultValue: "Leave without saving",
                })}
              </button>
            </div>
          </Dialog>
        )}
        {children}
      </Drafts.Provider>
    </NavigationBlocked.Provider>
  );
}
export function useRecordDraft(dirty: boolean, busy = false) {
  const update = useContext(Drafts),
    key = useId();
  // D4: a layout effect, so the boundary's guard knows before any Back.
  useLayoutEffect(() => {
    update?.(key, { dirty, busy });
    return () => {
      update?.(key, null);
    };
  }, [update, key, dirty, busy]);
}
