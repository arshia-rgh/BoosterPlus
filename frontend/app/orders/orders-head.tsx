import { useRef, type ReactNode } from "react";
import { OwnedHeaderNote, useOwnPageHeading } from "../ui/page-header";
import "../ui/primitives/surfaces.css";
import "./order-page.css";

/**
 * The header of the Orders and order boards (card #566): the h1 and a muted
 * lead under it. It takes over the route's h1 in the same place and type,
 * so the swap moves nothing.
 */
export function OrdersHead({
  title,
  lead,
  action,
}: {
  title: string;
  lead: ReactNode;
  /** The page's one action, at the end of the header row. */
  action?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useOwnPageHeading(true, heading);
  return (
    <>
      <header className="page-heading op-head">
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          <p className="op-lead">{lead}</p>
        </div>
        {action && <div className="page-heading-actions">{action}</div>}
      </header>
      <OwnedHeaderNote />
    </>
  );
}
