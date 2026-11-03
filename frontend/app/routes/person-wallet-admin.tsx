import Identity from "../identity/identity";
import PersonWallet from "../wallet/person";
export default function Page() {
  return (
    <Identity title="Wallet detail" capability="admin">
      <PersonWallet />
    </Identity>
  );
}
