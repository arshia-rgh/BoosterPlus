import Identity from "../identity/identity";
import Privacy from "../privacy/pages";
export default function Page() {
  return (
    <Identity title="Privacy" capability="owner">
      <Privacy admin />
    </Identity>
  );
}
