import { useI18n } from "../i18n/provider";
import "./product-notices.css";

/** Server-derived product restrictions; never infer a supplier from a title. */
export function ProductNotices({
  notices,
}: {
  notices?: string[] | undefined;
}) {
  const { t } = useI18n("shop");
  if (!notices?.length) return null;
  return (
    <div
      className="shop-product-notices"
      role="note"
      aria-label={t("productNotices.accountRestrictions", {
        defaultValue: "Account restrictions",
      })}
    >
      <strong>
        {t("productNotices.accountRestrictions", {
          defaultValue: "Account restrictions",
        })}
      </strong>
      {notices.map((notice) => (
        <p key={notice}>{notice}</p>
      ))}
    </div>
  );
}
