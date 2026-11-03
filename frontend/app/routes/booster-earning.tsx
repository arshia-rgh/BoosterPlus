import Identity from "../identity/identity";
import { EarningsDetail } from "../earnings/page";
export function meta() {
  return [{ title: "Pay agreement — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Pay agreement" capability="booster">
      <EarningsDetail />
    </Identity>
  );
}
