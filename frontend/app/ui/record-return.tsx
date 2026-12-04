import { createContext, useContext } from "react";
import { Link, type LinkProps } from "../portal-router";

/** The contextual parent already reachable in this record's breadcrumb. */
export const BreadcrumbReturn = createContext<string | undefined>(undefined);

export function RecordReturn({ to, ...props }: LinkProps & { to: string }) {
  const parent = useContext(BreadcrumbReturn);
  // An empty list query is the same destination as a bare list URL.
  const target = to.replace(/\?$/, "");
  if (parent && (target === parent || target === parent.split("?")[0]))
    return null;
  return <Link to={to} {...props} />;
}
