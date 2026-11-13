import Identity from "../identity/identity";
import { SubmissionList } from "../submissions/pages";
export function meta() {
  return [{ title: "Selling — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity title="Selling" capability="account">
      <SubmissionList />
    </Identity>
  );
}
