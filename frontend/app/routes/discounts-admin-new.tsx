import Identity from "../identity/identity";
import { NewDiscount } from "../discounts/record";
export function meta() {
  return [{ title: "New discount — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="New discount" capability="admin">
      <NewDiscount />
    </Identity>
  );
}
