import { useLayoutEffect, useRef } from "react";
import { focusValidationTarget } from "./form-validation";

/** After an explicit retry, return focus to the first result or the empty state. */
export function useListRetry<T extends HTMLElement = HTMLElement>(
  query: string,
  resource: { loading: boolean; error: unknown; reload: () => void },
) {
  const region = useRef<T>(null);
  const requested = useRef<string | null>(null);
  const { error, loading } = resource;
  // A layout effect: focus moves in the commit that shows the result, not
  // after paint, so nothing (a test's wait included) sees it unfocused (#598).
  useLayoutEffect(() => {
    if (requested.current === null) return;
    if (requested.current !== query) {
      requested.current = null;
      return;
    }
    if (loading) return;
    requested.current = null;
    const element = region.current;
    const button = element?.querySelector<HTMLButtonElement>(
      ".ui-region-error button, [data-list-retry] button",
    );
    // Someone who moved on during the read keeps their chosen focus.
    if (
      document.activeElement !== document.body &&
      document.activeElement !== button
    )
      return;
    const target = error
      ? button
      : element?.querySelector<HTMLElement>("[data-list-result]");
    focusValidationTarget(target ?? null);
  }, [query, loading, error]);
  return {
    region,
    retry: () => {
      requested.current = query;
      resource.reload();
    },
  };
}
