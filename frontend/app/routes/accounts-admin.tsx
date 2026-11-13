import { AccountInventory, AddPlayoraAccountLink } from "../resale/inventory";
import Identity from "../identity/identity";
export function meta() {
  return [{ title: "Accounts inventory — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity
      title="Accounts inventory"
      capability="admin"
      action={<AddPlayoraAccountLink />}
    >
      <AccountInventory />
    </Identity>
  );
}
