import { useRef, type ReactNode, type Ref } from "react";
import { OwnedHeaderNote, useOwnPageHeading } from "../ui/page-header";
import { TableRegion } from "../ui/primitives";
import type { ListTone } from "../ui/list-rows";
import "../ui/primitives/surfaces.css";
import "../ui/data-table.css";
import "./wallet-page.css";

/**
 * The parts the Wallet and ProWallet boards share (card #569): the page
 * header, a titled card, and a label/value table that stacks below 1280.
 */
export function WalletHead({
  title,
  lead,
  crumbs,
  actions,
}: {
  title: string;
  lead?: ReactNode;
  crumbs?: ReactNode;
  actions?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useOwnPageHeading(true, heading);
  return (
    <>
      <header className="page-heading wl-head">
        <div>
          {crumbs}
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          {lead && <p className="wl-lead">{lead}</p>}
        </div>
        {actions && <div className="page-heading-actions">{actions}</div>}
      </header>
      <OwnedHeaderNote />
    </>
  );
}

export function LedgerCard({
  title,
  description,
  action,
  children,
  bodyRef,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  /** The region a retry restores focus within (useListRetry). */
  bodyRef?: Ref<HTMLElement>;
}) {
  return (
    <section
      // Unnamed: the table inside is the named region (no duplicate names).
      className="ui-card"
      ref={bodyRef}
      // A closed receipt or a retry can return focus to the card itself.
      tabIndex={bodyRef ? -1 : undefined}
    >
      <div className="wl-card-head">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function LedgerTable({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="data-table wl-table" data-density="comfortable">
      <TableRegion label={label} className="data-table-region">
        <table>{children}</table>
      </TableRegion>
    </div>
  );
}

/** Whose move a top-up is (board pills): amber to pay, jade credited. */
export function topupTone(state: string): ListTone {
  if (["awaiting_payment", "review"].includes(state)) return "action";
  if (["settled", "credited"].includes(state)) return "done";
  if (state === "failed") return "problem";
  if (["expired", "taken_back"].includes(state)) return "closed";
  return "working";
}

/** Requested is neutral, our team working is info, sent is jade. */
export function withdrawalTone(state: string): ListTone {
  if (["completed", "sent"].includes(state)) return "done";
  if (state === "failed") return "problem";
  if (state === "requested") return "closed";
  return "working";
}
