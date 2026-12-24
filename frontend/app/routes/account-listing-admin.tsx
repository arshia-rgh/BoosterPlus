import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import { InventoryDetail } from "../resale/inventory";
import Identity from "../identity/identity";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.accountListingAdmin", {
        defaultValue: "Account listing — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      afterSlot
      title={t("accountListingAdmin.accountListing", {
        defaultValue: "Account listing",
      })}
      capability="admin"
    >
      <InventoryDetail />
    </Identity>
  );
}
