import Identity from "../identity/identity";
import { DiscountsList } from "../discounts/admin-list";
export function meta() {
  return [{ title: "Discounts — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Discounts" capability="admin">
      <DiscountsList />
    </Identity>
  );
}
