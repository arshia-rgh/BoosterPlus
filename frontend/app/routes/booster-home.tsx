import Identity from "../identity/identity";
import BoosterHome from "../fulfillment/booster-home";
export function meta() {
  return [{ title: "Today — PLAYORA" }];
}
/** Booster home (04 §13.1): h1 "Today". */
export default function Page() {
  return (
    <Identity title="Today" capability="booster">
      <BoosterHome />
    </Identity>
  );
}
