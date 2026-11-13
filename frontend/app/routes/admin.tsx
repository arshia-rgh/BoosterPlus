import Identity from "../identity/identity";
import Administration from "../admin/administration";
export default function Admin() {
  return (
    <Identity title="Overview" capability="admin">
      <Administration />
    </Identity>
  );
}
