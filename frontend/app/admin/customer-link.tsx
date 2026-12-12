import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import "./customer-link.css";

/** A staff record's customer, linked to their profile (card #527). */
export function CustomerLink({
  id,
  name,
}: {
  id: string;
  name?: string | undefined;
}) {
  const { t } = useI18n("admin");
  return (
    <span className="customer-link">
      {t("customerProfile.customerLabel", { defaultValue: "Customer:" })}{" "}
      <Link to={`/admin/customers/${encodeURIComponent(id)}`}>
        <bdi>
          {name?.trim() ||
            t("customerProfile.openProfile", {
              defaultValue: "Open profile",
            })}
        </bdi>
      </Link>
    </span>
  );
}
