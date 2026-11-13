import { type ReactNode } from "react";

/**
 * Page surface wrapper. Direction C has no ambient glow or decorative
 * entrance (DESIGN §5.5, §10.2); the wrapper only scopes legacy layout.
 */
export default function Surface({
  children,
  kind,
}: {
  children: ReactNode;
  kind: "browse" | "workspace";
}) {
  return <div className={`experience ${kind}-experience`}>{children}</div>;
}
