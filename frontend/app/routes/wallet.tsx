import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import WalletPage from "../wallet/page";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.wallet", {
        defaultValue: "Wallet — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("wallet.wallet", { defaultValue: "Wallet" })}
      capability="account"
    >
      <WalletPage />
    </Identity>
  );
}
