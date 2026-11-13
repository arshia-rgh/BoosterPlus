import Identity from "../identity/identity";
import OrderList from "../orders/list";
export function meta() {
  return [{ title: "Orders — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Orders" capability="admin">
      <OrderList admin />
    </Identity>
  );
}
