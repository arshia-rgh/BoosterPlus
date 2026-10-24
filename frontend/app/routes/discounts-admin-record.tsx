import Identity from "../identity/identity";
import { DiscountRecord } from "../discounts/record";
export function meta() {
  return [{ title: "Discount — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Discount" capability="admin">
      <DiscountRecord />
    </Identity>
  );
}
