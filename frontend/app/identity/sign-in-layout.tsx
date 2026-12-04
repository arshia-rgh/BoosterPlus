import type { ReactNode } from "react";
import type { Portal } from "./portal";
import "./sign-in.css";
import "./sign-in-gate.css";

/**
 * Sign-in (register R-010): one card of about 400 px on the ground colour,
 * horizontally centred and top-aligned, with no art on any portal. The
 * order is wordmark, h1, the staff portal label, email, the terms checkbox
 * above the primary, the primary, then "Lost access to your email?". Top
 * alignment lets an error line grow downward without moving anything above.
 */
export function SignInLayout({
  enabled,
  portal,
  children,
}: {
  enabled: boolean;
  portal: Portal;
  children: ReactNode;
}) {
  if (!enabled) return children;
  return (
    <div className="sign-in-layout" data-layout="card" data-portal={portal}>
      <div className="sign-in-panel" data-register="ledger">
        <p className="sign-in-mark">
          <img src="/brand/playora-symbol.svg" alt="" width="32" height="32" />
          <span>PLAYORA</span>
        </p>
        {children}
      </div>
    </div>
  );
}
