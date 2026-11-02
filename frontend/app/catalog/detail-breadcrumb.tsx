import type { ReactNode } from "react";
import { Link } from "../portal-router";

export function DetailBreadcrumb({
  game,
  slug,
  children,
}: {
  game: string;
  slug: string;
  children: ReactNode;
}) {
  return (
    <nav className="detail-breadcrumb" aria-label="Breadcrumb">
      <Link to={`/games/${encodeURIComponent(slug)}`}>{game}</Link>
      <span aria-hidden="true">/</span>
      {children}
    </nav>
  );
}
