import Identity from "../identity/identity";
import { DiscountsList, NewDiscountLink } from "../discounts/admin-list";
export function meta() {
  return [{ title: "Discounts — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Discounts" capability="admin" action={<NewDiscountLink />}>
      <DiscountsList />
    </Identity>
  );
}
