import Identity from "../identity/identity";
import { ReviewList } from "../reviews/pages";
export function meta() {
  return [{ title: "Reviews — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Reviews" capability="admin">
      <ReviewList admin />
    </Identity>
  );
}
