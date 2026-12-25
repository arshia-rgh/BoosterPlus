import { useEffect } from "react";
import { useLocation } from "../portal-router";

// The pages of this tab that open without sign-in, by the router's history
// index. In memory: after a new document (Google, another language, a reload)
// the way back is the homepage.
const pages = new Map<number, string>();

const entry = () =>
  (window.history.state as { idx?: number } | null)?.idx ?? null;
// A #fragment entry the browser made itself has no index; the router counts
// on from it as 0.
const index = () => entry() ?? 0;

/**
 * Remembers each open page; a page behind sign-in would only lead back here.
 * Never its #fragment, which can hold an unsubscribe token.
 */
export function WayBackRecord({ open }: { open: boolean }) {
  const { pathname, search, key } = useLocation();
  useEffect(() => {
    if (open) pages.set(index(), pathname + search);
    else pages.delete(index());
  }, [open, pathname, search, key]);
  return null;
}

/** The nearest open page before this one: its address and history index. */
export function wayBack() {
  if (typeof window === "undefined") return null;
  for (let at = index() - 1; at >= 0; at--) {
    const to = pages.get(at);
    if (to) return { to, at };
  }
  return null;
}

/** Steps from here to that entry; null where the browser made this one. */
export function stepsTo(at: number) {
  const here = entry();
  return here === null ? null : at - here;
}
