import Identity from "../identity/identity";
import BackgroundJobs from "../operations/jobs";
export function meta() {
  return [{ title: "Jobs — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Jobs" capability="admin">
      <BackgroundJobs />
    </Identity>
  );
}
