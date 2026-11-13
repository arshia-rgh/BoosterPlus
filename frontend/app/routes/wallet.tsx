import Identity from "../identity/identity";
import WalletPage from "../wallet/page";
export function meta() {
  return [{ title: "Wallet — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Wallet" capability="account">
      <WalletPage />
    </Identity>
  );
}
