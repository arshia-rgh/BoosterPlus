import { Link, useSearchParams } from "../portal-router";
import { useContext } from "react";
import { AuthorizedIdentity } from "../identity/frame";
import OperationsOverview from "../operations/overview";
import Directory from "./directory";
import Governance from "./governance";
export default function AdministrationEntry() {
  const identity = useContext(AuthorizedIdentity);
  const [params] = useSearchParams();
  if (!identity) return null;
  const owner = identity.session.capabilities.includes("owner");
  const audit = owner && params.get("view") === "audit";
  // Customers and Team live only in the sidebar (03 §2.5); the overview
  // keeps its own views: operations, and the owner's audit review.
  return (
    <>
      {owner && (
        <nav className="admin-view-nav" aria-label="Overview views">
          <Link to="/admin" aria-current={audit ? undefined : "page"}>
            Operations overview
          </Link>
          <Link
            to="/admin?view=audit"
            aria-current={audit ? "page" : undefined}
          >
            Audit & recovery review
          </Link>
        </nav>
      )}
      {audit ? <Governance /> : <OperationsOverview />}
    </>
  );
}
export function Customers() {
  return <Directory />;
}
