import { createContext, useContext, type ReactNode } from "react";

/**
 * A note the surrounding shell shows directly under the page header, e.g.
 * the admin's "Use a larger screen for editing." below 768.
 */
export const PageHeaderNote = createContext<ReactNode>(null);

export function PageHeader({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow?: string;
  children?: ReactNode;
}) {
  const note = useContext(PageHeaderNote);
  return (
    <>
      <header className="page-heading">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 tabIndex={-1}>{title}</h1>
        </div>
        {children && <div className="page-heading-actions">{children}</div>}
      </header>
      {note}
    </>
  );
}
