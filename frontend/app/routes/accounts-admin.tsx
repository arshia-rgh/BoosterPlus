import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import { AccountInventory, AddPlayoraAccountLink } from "../resale/inventory";
import Identity from "../identity/identity";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.accountsAdmin", {
        defaultValue: "Accounts inventory — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("accountsAdmin.accountsInventory", {
        defaultValue: "Accounts inventory",
      })}
      capability="admin"
      action={<AddPlayoraAccountLink />}
    >
      <AccountInventory />
    </Identity>
  );
}
