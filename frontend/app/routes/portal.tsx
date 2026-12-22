import { useI18n } from "../i18n/provider";
import { portalFromPath } from "../identity/portal";
import { useLocation } from "../portal-router";
import Identity from "../identity/identity";
import { SettingsCrumbs, settingsTab } from "../identity/settings-tab";
export default function Portal() {
  const { t } = useI18n("metadata");
  const { pathname } = useLocation();
  const view = pathname.endsWith("/settings")
    ? "profile"
    : pathname.endsWith("/security")
      ? "security"
      : pathname.endsWith("/sessions")
        ? "sessions"
        : pathname.endsWith("/recovery")
          ? "recovery"
          : pathname.endsWith("/preferences")
            ? "preferences"
            : "overview";
  const title =
    pathname === "/booster"
      ? t("portal.booster", { defaultValue: "Booster portal" })
      : view === "profile"
        ? portalFromPath(pathname) === "customer"
          ? // 04 §12.7: the customer's nav says Settings, so does the h1.
            t("portal.settings", { defaultValue: "Settings" })
          : t("portal.profile", { defaultValue: "Your profile" })
        : view === "security"
          ? t("portal.security", { defaultValue: "Account security" })
          : view === "sessions"
            ? t("portal.sessions", { defaultValue: "Your sessions" })
            : view === "recovery"
              ? t("portal.recovery", { defaultValue: "Recovery codes" })
              : view === "preferences"
                ? t("portal.preferences", { defaultValue: "Your preferences" })
                : t("portal.account", { defaultValue: "Your account" });
  return (
    <Identity
      title={title}
      view={view}
      {...(view !== "overview" && portalFromPath(pathname) !== "customer"
        ? {
            // Pro and Admin: "Account settings / <tab>" (ProProfile, AdmProfile).
            before: (
              <SettingsCrumbs
                parent={{
                  label: t("identity:identity.accountSettings", {
                    defaultValue: "Account settings",
                  }),
                  href: `/${portalFromPath(pathname)}/account/settings`,
                }}
                current={settingsTab(pathname, t)}
              />
            ),
          }
        : {})}
      capability={
        pathname === "/booster"
          ? "booster"
          : portalFromPath(pathname) === "customer"
            ? "account"
            : portalFromPath(pathname) === "admin"
              ? "admin"
              : "booster"
      }
    />
  );
}
