import { useI18n } from "../i18n/provider";
import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation } from "../portal-router";
import { APIError, sessionSchema } from "../identity/api";
import { portalFromPath, sessionEventMatches } from "../identity/portal";
import { useResource } from "../orders/resource";
import { otherWorkspaces } from "./nav-items";
const ActivityWork = lazy(() => import("./activity-panel"));
type ActivityIdentity = {
  portal: "customer" | "admin" | "booster";
  user: { id: string; display_name?: string | undefined } | null;
  mfa_required: boolean;
  capabilities: string[];
};
/**
 * Header actions for a verified workspace identity: wallet chip, bell and
 * avatar menu (DESIGN §7.1). Customers and boosters each use their own.
 */
/** The header chips render for this identity (WorkspaceHeaderActions). */
function verifiedFor(value: ActivityIdentity | null, booster: boolean) {
  return (
    value?.portal === (booster ? "booster" : "customer") &&
    !!value.user &&
    !value.mfa_required &&
    value.capabilities.includes(booster ? "booster" : "account")
  );
}

/**
 * Public pages hold the chips' place while a session cookie is checked
 * (root loader, `data-session-hint`). Once the session answers without a
 * signed-in customer, the hint ends and "Sign in" returns to the header.
 */
function useSessionHintSettled(settled: boolean, signedIn: boolean) {
  useEffect(() => {
    if (!settled || signedIn) return;
    const root = document.documentElement;
    if (root.dataset.sessionHint === "checking")
      root.dataset.sessionHint = "none";
  }, [settled, signedIn]);
}

export function WorkspaceHeaderActions({
  session: value,
  booster = false,
  workspace = false,
}: {
  session: ActivityIdentity | null;
  booster?: boolean;
  workspace?: boolean;
}) {
  const { t } = useI18n("account");
  return verifiedFor(value, booster) && value?.user ? (
    <Suspense fallback={null}>
      <ActivityWork
        key={value.user.id}
        booster={booster}
        workspace={workspace}
        identity={{
          id: value.user.id,
          name: value.user.display_name ?? "",
          extra: otherWorkspaces(value, booster, t),
        }}
      />
    </Suspense>
  ) : null;
}
function VerifiedActivity({
  session: value,
  workspace,
}: {
  session: ActivityIdentity | null;
  workspace: boolean;
}) {
  return <WorkspaceHeaderActions session={value} workspace={workspace} />;
}
function ActivitySession() {
  const session = useResource("/auth/session", sessionSchema),
    reload = session.reload;
  useEffect(() => {
    const check = () => {
      if (
        !document.hidden &&
        !session.loading &&
        !(
          session.error instanceof APIError &&
          (session.error.retryAt ?? 0) > Date.now()
        )
      )
        reload();
    };
    const timer = setInterval(check, 60000);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
    };
  }, [reload, session.loading, session.error]);
  const value = session.error ? null : session.data;
  useSessionHintSettled(
    !session.loading && (!!session.data || !!session.error),
    verifiedFor(value, false),
  );
  return <VerifiedActivity session={value} workspace={false} />;
}

export default function CustomerActivity({
  session,
  workspace = false,
}: {
  session?: ActivityIdentity | null;
  /** Inside the customer workspace, whose side list carries the primary items. */
  workspace?: boolean;
}) {
  const { pathname, search, key } = useLocation();
  const [blocked, setBlocked] = useState<string | null>(null);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) setBlocked(key);
    };
    const focused = () => {
      setBlocked(null);
    };
    window.addEventListener("boosterplus:session-changed", changed);
    window.addEventListener("focus", focused);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
      window.removeEventListener("focus", focused);
    };
  }, [key]);
  const inactive =
    portalFromPath(pathname) !== "customer" ||
    pathname === "/login" ||
    blocked === key;
  // No session read on this page: the header shows "Sign in" as before.
  useSessionHintSettled(inactive, false);
  if (inactive) return null;
  return session === undefined ? (
    // Re-read per page, never per same-page hash change (R-026).
    <ActivitySession key={pathname + search} />
  ) : (
    <VerifiedActivity session={session} workspace={workspace} />
  );
}
