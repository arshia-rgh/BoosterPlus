import { useEffect, useState } from "react";
import { useNavigation } from "../portal-router";

/**
 * A thin bar while the next page's data loads, so a click that has to wait
 * is not a dead click (DESIGN §15.13). Decorative: the heading focus on
 * arrival is the announcement.
 */
export function NavigationProgress() {
  const pending = useNavigation().state !== "idle";
  const [styled, setStyled] = useState(false);
  useEffect(() => {
    // Nothing can be pending before hydration, so the sheet loads after it.
    import("./navigation-progress.css").then(
      () => {
        setStyled(true);
      },
      () => undefined,
    );
  }, []);
  return styled ? (
    <div
      className="navigation-progress"
      data-pending={pending ? "" : undefined}
      aria-hidden="true"
    />
  ) : null;
}
