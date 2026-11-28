import Identity from "../identity/identity";
import { ReviewDetail } from "../reviews/pages";
export function meta() {
  return [{ title: "Moderate purchase review — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity record title="Moderate purchase review" capability="admin">
      <ReviewDetail admin />
    </Identity>
  );
}
