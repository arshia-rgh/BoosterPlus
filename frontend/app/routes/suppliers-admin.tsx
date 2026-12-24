import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { SupplierLibrary, SuppliersLead } from "../suppliers/library";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.suppliersAdmin", {
        defaultValue: "Suppliers — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("suppliersAdmin.suppliers", { defaultValue: "Suppliers" })}
      capability="admin"
      afterSlot
      lead={<SuppliersLead />}
    >
      <SupplierLibrary />
    </Identity>
  );
}
