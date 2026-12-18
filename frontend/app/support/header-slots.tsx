import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePageHeaderActions, usePageHeaderAfter } from "../ui/page-header";
import "./header-slots.css";

/** Beside the h1, in the route's reserved slot (route `afterSlot`). */
export function HeaderActions({ children }: { children: ReactNode }) {
  const slot = usePageHeaderActions();
  return slot
    ? createPortal(<span className="support-actions">{children}</span>, slot)
    : null;
}

/** Under the h1, in the route's reserved slot (route `afterSlot`). */
export function HeaderLead({ children }: { children: ReactNode }) {
  const slot = usePageHeaderAfter();
  return slot
    ? createPortal(<p className="support-lead">{children}</p>, slot)
    : null;
}
