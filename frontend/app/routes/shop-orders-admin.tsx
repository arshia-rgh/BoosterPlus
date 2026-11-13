import Identity from "../identity/identity";
import ShopQueue from "../shop/queue";
export function meta() {
  return [{ title: "Shop deliveries — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Shop deliveries" capability="admin">
      <ShopQueue />
    </Identity>
  );
}
