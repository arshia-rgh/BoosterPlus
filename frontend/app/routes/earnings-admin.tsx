import Identity from "../identity/identity";
import { EarningsDetail } from "../earnings/page";
export default function Page() {
  return (
    <Identity title="Booster pay agreement" capability="admin">
      <EarningsDetail admin />
    </Identity>
  );
}
