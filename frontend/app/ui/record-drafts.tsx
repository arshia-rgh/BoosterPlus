import { useI18n } from "../i18n/provider";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useBlocker } from "../portal-router";
import { Action } from "../catalog/controls";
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
  record: suppliedRecord,
  description: suppliedDescription,
  pendingDescription: suppliedPendingDescription,
  queryKeys = [],
  scope,
}: {
  children: ReactNode;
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
  const record =
    suppliedRecord ?? t("ui:recordDrafts.order", { defaultValue: "order" });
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
        "An action is still pending. Stay here to wait for its result or follow its recovery instructions before leaving.",
    });
  const [drafts, setDrafts] = useState<
    Record<string, { dirty: boolean; busy: boolean }>
  >({});
  const [update] = useState(
    () => (key: string, value: { dirty: boolean; busy: boolean } | null) => {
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
      dirty &&
      ((currentLocation.pathname !== nextLocation.pathname &&
        !(scope?.(currentLocation.pathname) && scope(nextLocation.pathname))) ||
        queryKeys.some(
          (key) =>
            new URLSearchParams(currentLocation.search).get(key) !==
            new URLSearchParams(nextLocation.search).get(key),
        )),
  );
  const prompt = useRef<HTMLElement>(null);
  useEffect(() => {
    if (blocker.state === "blocked") prompt.current?.focus();
  }, [blocker.state]);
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
        {blocker.state === "blocked" && (
          <section
            role="alert"
            ref={prompt}
            tabIndex={-1}
            className="catalog-section"
          >
            <h2>
              {t("ui:recordDrafts.keepDrafts", {
                defaultValue: "Keep your {{record}} drafts?",
                record,
              })}
            </h2>
            <p>{description}</p>
            {busy && <p>{pendingDescription}</p>}
            <div className="catalog-actions">
              <Action
                onClick={() => {
                  blocker.reset();
                }}
              >
                {t("ui:recordDrafts.stay", {
                  defaultValue: "Stay on {{record}}",
                  record,
                })}
              </Action>
              <Action
                disabled={busy}
                onClick={() => {
                  blocker.proceed();
                }}
              >
                {t("recordDrafts.discardDraftsAndLeave", {
                  defaultValue: "Discard drafts and leave",
                })}
              </Action>
            </div>
          </section>
        )}
        {children}
      </Drafts.Provider>
    </NavigationBlocked.Provider>
  );
}
export function useRecordDraft(dirty: boolean, busy = false) {
  const update = useContext(Drafts),
    key = useId();
  useEffect(() => {
    update?.(key, { dirty, busy });
    return () => {
      update?.(key, null);
    };
  }, [update, key, dirty, busy]);
}
