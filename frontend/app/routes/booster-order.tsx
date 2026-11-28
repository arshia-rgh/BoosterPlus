import Identity from "../identity/identity";
import { BoosterOrder } from "../fulfillment/panel";
export function meta() {
  return [{ title: "Assigned order — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity record title="Assigned order" capability="booster">
      <BoosterOrder />
    </Identity>
  );
}
