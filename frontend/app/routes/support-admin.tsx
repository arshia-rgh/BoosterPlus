import Identity from "../identity/identity";
import Inbox from "../support/inbox";
export function meta() {
  return [{ title: "Messages — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Messages" capability="admin">
      <Inbox admin />
    </Identity>
  );
}
