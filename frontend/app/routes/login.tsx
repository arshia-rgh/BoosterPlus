import { useI18n } from "../i18n/provider";
import { useLocation } from "../portal-router";
import Identity from "../identity/identity";
// Preloads the sign-in forms that Identity loads on this page only.
import "../identity/sign-in-forms";
import { portalFromPath } from "../identity/portal";
export default function Login() {
  const { t } = useI18n("metadata");
  const portal = portalFromPath(useLocation().pathname);
  return (
    <Identity
      title={t("login.signIn", { defaultValue: "Sign in" })}
      view="overview"
      capability={portal === "customer" ? "account" : portal}
    />
  );
}
