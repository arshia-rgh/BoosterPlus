import type { Location } from "../portal-router";
import { Link, useLocation } from "../portal-router";
import { Icon, type IconName } from "../ui/icon";
import type { ClarityAction } from "./order-clarity";
import { sectionLocation } from "../ui/record-section";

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
  icon,
  "data-variant": variant,
}: {
  action: ClarityAction;
  className?: string;
  /** A decorative icon before the label. */
  icon?: IconName;
  "data-variant"?: string;
}) {
  const location: Location<unknown> = useLocation();
  if (action.href)
    return (
      <Link className={className} data-variant={variant} to={action.href}>
        {icon && <Icon name={icon} />}
        {action.label}
      </Link>
    );
  const query = new URLSearchParams(location.search);
  query.delete("channel");
  query.delete("form");
  // Section first, then the action's own parameters (stable link order for
  // query-form records); customer orders move the section into the path.
  query.set("section", action.section ?? "overview");
  for (const [key, value] of Object.entries(action.params ?? {}))
    query.set(key, value);
  const target = sectionLocation(
    location.pathname,
    "?" + query.toString(),
    action.section ?? "overview",
  );
  return (
    <Link
      className={className}
      data-variant={variant}
      state={location.state}
      preventScrollReset
      to={target}
      onClick={() => {
        if (action.focus) bringIntoView(action.focus);
      }}
    >
      {icon && <Icon name={icon} />}
      {action.label}
    </Link>
  );
}
