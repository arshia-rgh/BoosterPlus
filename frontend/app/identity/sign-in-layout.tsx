import type { ReactNode } from "react";
import type { Portal } from "./portal";
import { Aperture } from "../ui/primitives/aperture";
import "./sign-in.css";
import "./sign-in-gate.css";

const portalName: Record<Portal, string> = {
  customer: "PLAYORA",
  admin: "PLAYORA Admin",
  booster: "PLAYORA Pro",
};

// A 1 × 1 transparent GIF: below 1024 the gate art is not shown (§7.1), so
// the picture resolves to this instead of downloading the art.
const noArt =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/**
 * Sign-in (DESIGN §7.1, §6.9; 04 §10): still gate art in one aperture
 * (6 cols, ≥ 1024 only) beside a Ledger panel (4 cols) that opens with the
 * portal mark and name. No backdrop, rain, lightning or slogan: art lives
 * only in apertures (§5.5) and nothing loops (D3).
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
    <div className="sign-in-layout" data-layout="gate" data-portal={portal}>
      <Aperture
        className="sign-in-gate"
        size="hero"
        src="/artwork/sign-in-gate-carved-1672.jpg"
        sources={<source media="(max-width: 1023px)" srcSet={noArt} />}
        width={1672}
        height={941}
        priority
      />
      <div className="sign-in-panel" data-register="ledger">
        <p className="sign-in-mark">
          <img src="/brand/playora-symbol.svg" alt="" width="32" height="32" />
          {/* eslint-disable-next-line security/detect-object-injection -- portal is the closed Portal union. */}
          <span>{portalName[portal]}</span>
        </p>
        {children}
      </div>
    </div>
  );
}
