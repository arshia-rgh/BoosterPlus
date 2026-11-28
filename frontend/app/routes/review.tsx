import Identity from "../identity/identity";
import { ReviewDetail } from "../reviews/pages";
export function meta() {
  return [{ title: "Purchase review history — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity record title="Purchase review history" capability="account">
      <ReviewDetail />
    </Identity>
  );
}
