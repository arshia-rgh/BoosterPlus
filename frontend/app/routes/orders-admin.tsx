import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import AdminOrderList from "../orders/admin-list";
import { useSearchParams } from "../portal-router";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.ordersAdmin", {
        defaultValue: "Orders — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  const [params] = useSearchParams();
  // Staff get the admin queue template (04 §14.1 A), never the customer list
  // module, so the customer build does not ship it (#344).
  return (
    <Identity
      title={t("ordersAdmin.orders", { defaultValue: "Orders" })}
      capability="admin"
    >
      <AdminOrderList key={"admin:" + params.toString()} />
    </Identity>
  );
}
