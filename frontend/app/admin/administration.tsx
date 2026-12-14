import { useI18n } from "../i18n/provider";
import { useSearchParams } from "../portal-router";
import { useContext } from "react";
import { AuthorizedIdentity } from "../identity/frame";
import OperationsOverview from "../operations/overview";
import Directory from "./directory";
import Governance from "./governance";
import { Pill, ViewTabs } from "./staff-page";
export default function AdministrationEntry() {
  const { t } = useI18n("admin");
  const identity = useContext(AuthorizedIdentity);
  const [params] = useSearchParams();
  if (!identity) return null;
  const owner = identity.session.capabilities.includes("owner");
  const audit = owner && params.get("view") === "audit";
  // Customers and Team live only in the sidebar (03 §2.5); the overview
  // keeps its own views: operations, and the owner's audit review.
  return (
    <>
      {owner && (
        <ViewTabs
          label={t("administration.overviewViews", {
            defaultValue: "Overview views",
          })}
          items={[
            {
              to: "/admin",
              current: !audit,
              label: t("administration.operationsOverview", {
                defaultValue: "Operations overview",
              }),
            },
            {
              to: "/admin?view=audit",
              current: audit,
              label: t("administration.auditRecoveryReview", {
                defaultValue: "Audit & recovery review",
              }),
              extra: (
                <Pill tone="closed">
                  {t("administration.owner", { defaultValue: "Owner" })}
                </Pill>
              ),
            },
          ]}
        />
      )}
      {audit ? <Governance /> : <OperationsOverview />}
    </>
  );
}
export function Customers() {
  return <Directory />;
}
