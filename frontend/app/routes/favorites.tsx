import Identity from "../identity/identity";
import Favorites from "../orders/favorites";
export function meta() {
  return [{ title: "Saved items — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Saved items" capability="account">
      <Favorites />
    </Identity>
  );
}
