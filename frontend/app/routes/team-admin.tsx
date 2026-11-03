import Identity from "../identity/identity";
import Directory from "../admin/directory";
import { useLocation } from "../portal-router";
export default function Page() {
  const booster = useLocation().pathname.endsWith("/boosters");
  return (
    <Identity title={booster ? "Boosters" : "Staff access"} capability="admin">
      <Directory audience={booster ? "booster" : "admin"} />
    </Identity>
  );
}
