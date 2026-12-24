import { useId, type ReactNode } from "react";
import "../ui/primitives/surfaces.css";
import "./seller-record.css";

/** A card of the page; `?section=<name>` brings it into view. */
export function SaleCard({
  section,
  title,
  note,
  pill,
  money = false,
  children,
}: {
  section?: string | undefined;
  title: string;
  note?: ReactNode;
  pill?: ReactNode;
  /** Nothing moves beside money (DESIGN §10.2). */
  money?: boolean;
  children?: ReactNode;
}) {
  const heading = useId();
  return (
    <section
      className="ui-card sale-card"
      data-section={section}
      data-money-card={money || undefined}
      aria-labelledby={heading}
      tabIndex={section ? -1 : undefined}
    >
      <div className="sale-head">
        <h2 id={heading}>{title}</h2>
        {pill}
      </div>
      {note && <p className="sale-muted sale-note">{note}</p>}
      {children}
    </section>
  );
}
