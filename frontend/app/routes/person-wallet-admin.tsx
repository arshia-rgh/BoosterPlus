import { useI18n } from "../i18n/provider";
import Identity from "../identity/identity";
import PersonWallet from "../wallet/person";
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("personWalletAdmin.walletDetail", {
        defaultValue: "Wallet detail",
      })}
      capability="admin"
    >
      <PersonWallet />
    </Identity>
  );
}
