import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { WantedAccountsAdmin } from "../resale/wanted-admin";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.wantedAccountsAdmin", {
        defaultValue: "Wanted accounts — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("wantedAccountsAdmin.wantedAccounts", {
        defaultValue: "Wanted accounts",
      })}
      capability="admin"
    >
      <WantedAccountsAdmin />
    </Identity>
  );
}
