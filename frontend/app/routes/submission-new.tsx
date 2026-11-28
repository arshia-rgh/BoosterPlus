import Identity from "../identity/identity";
import { Link } from "../portal-router";
import { NewSubmission } from "../submissions/pages";
export function meta() {
  return [{ title: "Submit an account — PLAYORA" }];
}
export default function Page() {
  return (
    <Identity
      title="Submit an account"
      capability="account"
      // Round 8 (F4, uxpro N-7): the back link sits above the h1.
      before={
        <Link className="context-back" to="/sell">
          ← Selling
        </Link>
      }
    >
      <NewSubmission />
    </Identity>
  );
}
