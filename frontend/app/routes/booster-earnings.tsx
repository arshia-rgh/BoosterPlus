import Identity from "../identity/identity";
import { EarningsList } from "../earnings/page";
export function meta() {
  return [{ title: "Your earnings — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Your earnings" capability="booster">
      <EarningsList />
    </Identity>
  );
}
