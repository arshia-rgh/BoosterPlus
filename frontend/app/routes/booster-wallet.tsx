import Identity from "../identity/identity";
import BoosterWallet from "../wallet/booster";
export function meta() {
  return [{ title: "Your earnings wallet — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Your earnings wallet" capability="booster">
      <BoosterWallet />
    </Identity>
  );
}
