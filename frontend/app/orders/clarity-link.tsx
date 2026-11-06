import type { Location } from "react-router";
import { Link, useLocation } from "../portal-router";
import type { ClarityAction } from "./order-clarity";

function bringIntoView(id: string) {
  // Section changes hide and show content, so wait for that frame to settle.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (typeof target?.scrollIntoView === "function")
        target.scrollIntoView({ block: "start" });
      target?.focus({ preventScroll: true });
    });
  });
}

/** Goes to a section of this record, or to another page. */
export function ClarityLink({
  action,
  className,
}: {
  action: ClarityAction;
  className?: string;
}) {
  const location: Location<unknown> = useLocation();
  if (action.href)
    return (
      <Link className={className} to={action.href}>
        {action.label}
      </Link>
    );
  const query = new URLSearchParams(location.search);
  query.delete("channel");
  query.delete("form");
  query.set("section", action.section ?? "overview");
  for (const [key, value] of Object.entries(action.params ?? {}))
    query.set(key, value);
  return (
    <Link
      className={className}
      state={location.state}
      preventScrollReset
      to={{ pathname: location.pathname, search: "?" + query.toString() }}
      onClick={() => {
        if (action.focus) bringIntoView(action.focus);
      }}
    >
      {action.label}
    </Link>
  );
}
