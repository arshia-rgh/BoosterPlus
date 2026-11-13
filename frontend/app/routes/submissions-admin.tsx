import Identity from "../identity/identity";
import { SubmissionList } from "../submissions/pages";
export function meta() {
  return [{ title: "Submissions — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Submissions" capability="admin">
      <SubmissionList admin />
    </Identity>
  );
}
