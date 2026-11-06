import Identity from "../identity/identity";
import Notifications from "../support/notifications";
export function meta() {
  return [{ title: "Activity — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Activity" capability="booster">
      <Notifications />
    </Identity>
  );
}
