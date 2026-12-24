import { useLayoutEffect, useRef, type ReactNode } from "react";
import { pageClearedEvent } from "../identity/portal";
import { OwnConnectionNotice } from "./connection-notice";
import { retryConnection } from "./connection-notice-store";
import { RegionError } from "./feedback";
import { focusValidationTarget } from "./form-validation";
import "./hidden-details.css";

/**
 * A record that could not be refreshed hides its details (#919): the page keeps
 * its title, and this is all that stands under it. The wrapper's class lets the
 * page around it drop what else belongs to the record.
 */
export function HiddenDetails({
  error,
  reload,
  busy,
  children,
}: {
  error: unknown;
  reload: () => void;
  busy: boolean;
  /** What is hidden, and what happens to unsent drafts. */
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  // Focus never drops to the page (#753): the notice takes it from what was
  // hidden or switched off by the refresh, and the page's title takes it when
  // the details are back. A page that closed focuses its own reason.
  useLayoutEffect(() => {
    const box = root.current;
    const focused = document.activeElement;
    const alert = box?.querySelector<HTMLElement>('[role="alert"]');
    if (
      alert &&
      (!focused ||
        focused === document.body ||
        focused.matches(":disabled") ||
        focused.closest("[hidden]"))
    ) {
      alert.tabIndex = -1;
      focusValidationTarget(alert);
    }
    let closed = false;
    const close = () => {
      closed = true;
    };
    window.addEventListener(pageClearedEvent, close);
    return () => {
      window.removeEventListener(pageClearedEvent, close);
      if (closed || !box?.contains(document.activeElement)) return;
      queueMicrotask(() => {
        const active = document.activeElement;
        if (active && active !== document.body) return;
        const title = document.querySelector<HTMLElement>("#main h1");
        if (!title) return;
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
      });
    };
  }, []);
  return (
    <div className="hidden-details" ref={root}>
      <RegionError
        error={error}
        message={<OwnConnectionNotice>{children}</OwnConnectionNotice>}
        retry={() => {
          retryConnection();
          reload();
        }}
        busy={busy}
      />
    </div>
  );
}
