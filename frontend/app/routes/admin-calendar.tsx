import Identity from "../identity/identity";
import { AdminCalendar } from "../fulfillment/calendar";
export function meta() {
  return [{ title: "Calendar — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Calendar" capability="admin">
      <AdminCalendar />
    </Identity>
  );
}
