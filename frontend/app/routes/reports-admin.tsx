import Identity from "../identity/identity";
import Reports from "../reports/pages";
export function meta() {
  return [{ title: "Reports — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Reports" capability="admin">
      <Reports />
    </Identity>
  );
}
