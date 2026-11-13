import Identity from "../identity/identity";
import { SupplierLibrary } from "../suppliers/library";
export function meta() {
  return [{ title: "Suppliers — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Suppliers" capability="admin">
      <SupplierLibrary />
    </Identity>
  );
}
