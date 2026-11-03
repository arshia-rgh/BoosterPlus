import Identity from "../identity/identity";
import WalletPage from "../wallet/page";
export function meta() {
  return [{ title: "Your wallet — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Your wallet" capability="account">
      <WalletPage />
    </Identity>
  );
}
