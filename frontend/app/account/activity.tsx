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
  return value?.portal === (booster ? "booster" : "customer") &&
    value.user &&
    !value.mfa_required &&
    value.capabilities.includes(booster ? "booster" : "account") ? (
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
  return (
    <VerifiedActivity
      session={session.error ? null : session.data}
      workspace={false}
    />
  );
}

export default function CustomerActivity({
  session,
  workspace = false,
}: {
  session?: ActivityIdentity | null;
  /** Inside the customer workspace, whose rail carries the primary items. */
  workspace?: boolean;
}) {
  const { pathname, key } = useLocation();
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
  if (
    portalFromPath(pathname) !== "customer" ||
    pathname === "/login" ||
    blocked === key
  )
    return null;
  return session === undefined ? (
    <ActivitySession key={key} />
  ) : (
    <VerifiedActivity session={session} workspace={workspace} />
  );
}
