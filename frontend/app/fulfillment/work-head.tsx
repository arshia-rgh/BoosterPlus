import { useRef, type ReactNode } from "react";
import { OwnedHeaderNote, useOwnPageHeading } from "../ui/page-header";
import "./pro-work.css";

/**
 * The page header of the Pro work and calendar boards (card #567): an
 * optional breadcrumb, the h1, a muted lead under it and the actions at the
 * end. It takes over the route's h1 (useOwnPageHeading) in the same place
 * and type, so the swap moves nothing.
 */
export function WorkHead({
  title,
  lead,
  crumbs,
  actions,
  pending = false,
}: {
  title: string;
  /** Hidden behind its caller's recovery state: the route's h1 stays. */
  pending?: boolean;
  lead?: ReactNode;
  crumbs?: ReactNode;
  actions?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useOwnPageHeading(!pending, heading);
  return (
    <>
      <header className="page-heading work-head">
        <div>
          {crumbs}
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          {lead && <p className="work-lead">{lead}</p>}
        </div>
        {actions && <div className="page-heading-actions">{actions}</div>}
      </header>
      <OwnedHeaderNote />
    </>
  );
}
