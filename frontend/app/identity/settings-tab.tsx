import type { Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import "./account-settings.css";

/** The account settings tab a path shows, named as in its tab row. */
export function settingsTab(pathname: string, t: Translator) {
  const tab = pathname.replace(/\/+$/, "").split("/").at(-1);
  return tab === "security"
    ? t("identity:identity.security", { defaultValue: "Security" })
    : tab === "sessions"
      ? t("identity:identity.sessions", { defaultValue: "Sessions" })
      : tab === "recovery"
        ? t("identity:identity.recoveryCodes", {
            defaultValue: "Recovery codes",
          })
        : tab === "preferences"
          ? t("identity:identity.preferences", { defaultValue: "Preferences" })
          : t("identity:identity.profile", { defaultValue: "Profile" });
}

/**
 * The plain trail above the h1 on the Pro and Admin settings boards
 * ("Account settings / Profile") and AdmPrivacy ("Admin / Privacy").
 */
export function SettingsCrumbs({
  parent,
  current,
}: {
  parent: { label: string; href: string };
  current: string;
}) {
  const { t } = useI18n("identity");
  return (
    <nav
      className="settings-crumbs"
      aria-label={t("identity.breadcrumb", { defaultValue: "Breadcrumb" })}
    >
      <Link to={parent.href}>{parent.label}</Link>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{current}</span>
    </nav>
  );
}
